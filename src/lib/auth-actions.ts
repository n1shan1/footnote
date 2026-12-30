"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { emailsWork } from "./env";
import { safePath, session } from "./session";
import { mayTry } from "./visitor";

export interface FormState { email: string; error?: string; notice?: string }

const Email = z.email("Enter a full email address, like name@company.com.").max(254);
const NewPassword = z.string().min(8, "Use at least 8 characters for the password.").max(72, "Use at most 72 characters for the password.");
const TOO_MANY = "Too many attempts. Wait an hour, then try again.";
const text = (form: FormData, name: string) => String(form.get(name) ?? "");

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const email = text(form, "email").trim();
  const input = z.object({ email: Email, password: NewPassword }).safeParse({ email, password: text(form, "password") });
  if (!input.success) return { email, error: input.error.issues[0].message };
  if (!(await mayTry("sign-up", email, await headers()))) return { email, error: TOO_MANY };
  const { data, error } = await (await session()).auth.signUp(input.data);
  // Without emails there is nothing to confirm, so the only honest reply is the plain one.
  if (error?.code === "user_already_exists" && !emailsWork()) return { email, error: "There's already an account with this email. Sign in instead." };
  if (error?.code === "weak_password") return { email, error: "This password is easy to guess. Choose another one." };
  if (error && error.code !== "user_already_exists") return { email, error: unexpected("Signing up", error) };
  if (data.session) redirect(safePath(form.get("next"), "/welcome"));
  // The same reply either way, so nobody can find out who has an account.
  return { email, notice: "Check your email for a link to confirm your account. If you already have one, sign in instead." };
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const email = text(form, "email").trim();
  const input = z.object({ email: Email, password: z.string().min(1, "Enter your password.").max(72) }).safeParse({ email, password: text(form, "password") });
  if (!input.success) return { email, error: input.error.issues[0].message };
  if (!(await mayTry("sign-in", email, await headers()))) return { email, error: TOO_MANY };
  const { auth } = await session();
  const { error } = await auth.signInWithPassword(input.data);
  if (error?.code === "invalid_credentials") return { email, error: "The email or password is wrong." };
  if (error?.code === "email_not_confirmed") {
    const { error: resend } = await auth.resend({ type: "signup", email });
    return resend ? { email, error: unexpected("Confirming your email", resend) } : { email, notice: "Confirm your email first. We've sent you a new link." };
  }
  if (error) return { email, error: unexpected("Signing in", error) };
  redirect(safePath(form.get("next")));
}

export async function signOut() {
  await (await session()).auth.signOut({ scope: "local" });
  redirect("/");
}

export async function forgotPassword(_: FormState, form: FormData): Promise<FormState> {
  const email = text(form, "email").trim();
  const input = Email.safeParse(email);
  if (!input.success) return { email, error: input.error.issues[0].message };
  if (!emailsWork()) return { email, error: "This copy of the app can't send emails yet." };
  if (!(await mayTry("forgot", email, await headers()))) return { email, error: TOO_MANY };
  const { error } = await (await session()).auth.resetPasswordForEmail(input.data);
  if (error) return { email, error: unexpected("Sending the link", error) };
  return { email, notice: "If that email has an account, a link to choose a new password is on its way." };
}

/** Uses up the link from an email and signs the person in. A button calls this, because mail scanners open links by themselves. */
export async function confirmLink(_: FormState, form: FormData): Promise<FormState> {
  const input = z.object({ token_hash: z.string().min(1).max(200), type: z.enum(["email", "recovery"]) }).safeParse({ token_hash: text(form, "token_hash"), type: text(form, "type") });
  const { error } = input.success ? await (await session()).auth.verifyOtp(input.data) : { error: true };
  if (error || !input.success) return { email: "", error: "This link has expired or was already used. Ask for a new one." };
  redirect(input.data.type === "recovery" ? "/reset-password" : "/welcome");
}

export async function setPassword(_: FormState, form: FormData): Promise<FormState> {
  const { auth } = await session();
  if (!(await auth.getUser()).data.user) redirect("/sign-in");
  const input = NewPassword.safeParse(text(form, "password"));
  if (!input.success) return { email: "", error: input.error.issues[0].message };
  const { error } = await auth.updateUser({ password: input.data });
  if (error?.code === "same_password") return { email: "", error: "That's the password you have now. Choose a new one." };
  if (error?.code === "weak_password") return { email: "", error: "This password is easy to guess. Choose another one." };
  // Supabase asks for the old password, unless the person has just come from a link.
  if (error?.code?.startsWith("current_password") || error?.code === "reauthentication_needed") return { email: "", error: "Ask for a new link, then choose the password right away." };
  if (error) return { email: "", error: unexpected("Changing the password", error) };
  await auth.signOut({ scope: "others" }); // Anyone else who used the old password is signed out.
  redirect("/library");
}

export async function startCompany(_: FormState, form: FormData): Promise<FormState> {
  const name = text(form, "name").replace(/\s+/g, " ").trim();
  if (!name || name.length > 80) return { email: name, error: "Enter your company's name, up to 80 characters." };
  const { error } = await (await session()).rpc("start_account", { p_name: name });
  if (error) return { email: name, error: unexpected("Starting your account", error) };
  redirect("/library");
}

const INVITE_PROBLEMS: Record<string, string> = {
  not_found: "This invite has expired or was already used. Ask for a new one.",
  too_many: "This company's plan has no free place. Ask a manager to make room.",
  has_account: "You already belong to a company here. Use another email to join this one.",
};
export async function joinCompany(_: FormState, form: FormData): Promise<FormState> {
  const { error } = await (await session()).rpc("accept_invite", { p_token: text(form, "token") });
  if (error) return { email: "", error: INVITE_PROBLEMS[error.message] ?? unexpected("Joining", error) };
  redirect("/library");
}

function unexpected(action: string, error: { status?: number; code?: string; message: string }): string {
  if (error.status === 429) return TOO_MANY;
  console.error(`${action} failed:`, error.code, error.message);
  return `${action} didn't work. Try again in a minute.`;
}
