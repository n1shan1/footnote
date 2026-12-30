"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { admin } from "./admin";
import { currentSubscription, sync } from "./billing";
import { isBigger, isPaidPlan, PLANS } from "./plans";
import { processDocument } from "./process";
import { billingReady, cancelSubscription, createSubscription, isMissing, isPaymentSigned } from "./razorpay";
import { requireCompany, session, type Role } from "./session";

const FAILED = "That didn't work. Try again in a minute.";

export async function retryDocument(id: string) {
  const { data: allowed } = await (await session()).rpc("retry_document", { p_id: id }).throwOnError();
  if (allowed) after(() => processDocument(id));
  revalidatePath("/", "layout");
}

export async function deleteDocument(id: string) {
  await (await session()).rpc("delete_document", { p_id: id }).throwOnError();
  revalidatePath("/", "layout");
}

export async function showSamples(show: boolean) {
  await (await session()).rpc("show_samples", { p_show: show }).throwOnError();
  revalidatePath("/", "layout");
}

export async function dismissQuestion(id: number) {
  await (await session()).rpc("dismiss_unanswered", { p_id: id }).throwOnError();
  revalidatePath("/admin");
}

/** Returns the secret part of the link, or what went wrong. */
export async function createInvite(role: Role): Promise<{ token?: string; error?: string }> {
  const { data, error } = await (await session()).rpc("create_invite", { p_role: role });
  if (error?.message === "too_many") return { error: "Your plan has no free place. Remove someone, cancel an open invite, or choose a bigger plan." };
  if (error) return { error: FAILED };
  revalidatePath("/account");
  return { token: data };
}

export async function cancelInvite(id: string) {
  await (await session()).rpc("cancel_invite", { p_id: id }).throwOnError();
  revalidatePath("/account");
}

export async function removePerson(id: string) {
  await (await session()).rpc("remove_member", { p_user: id }).throwOnError();
  revalidatePath("/account");
}

export interface Checkout { subscriptionId?: string; keyId?: string; email?: string; error?: string }

/** Prepares a payment. Nothing is charged until the person pays in Razorpay's own window. */
export async function startPlan(plan: string): Promise<Checkout> {
  const me = await requireCompany("/account");
  if (!me.manager || !isPaidPlan(plan) || !isBigger(plan, me.plan)) return { error: FAILED };
  if (!billingReady()) return { error: "Payments aren't switched on yet." };
  try {
    const db = admin();
    const { data: open } = await db.from("subscription").select("id").eq("account_id", me.id).eq("plan", plan).eq("status", "created")
      .gt("created_at", new Date(Date.now() - 12 * 3_600_000).toISOString()).limit(1).throwOnError();
    let id = open[0]?.id;
    if (!id) {
      const { data: row } = await db.from("plan").select("razorpay_plan").eq("id", plan).single().throwOnError();
      if (!row.razorpay_plan) throw new Error("This plan isn't set up at Razorpay. Run: npm run plans");
      id = (await createSubscription(row.razorpay_plan, { account_id: me.id, plan })).id;
      await db.from("subscription").insert({ id, account_id: me.id, plan }).throwOnError();
    }
    return { subscriptionId: id, keyId: process.env.RAZORPAY_KEY_ID, email: me.email };
  } catch (error) {
    console.error("Starting a payment failed:", error instanceof Error ? error.message : error);
    return { error: "The payment page didn't open. Nothing was charged. Try again in a minute." };
  }
}

/** Razorpay's window reports a payment here. The signature proves it, and Razorpay itself says what was paid. */
export async function confirmPayment(subscriptionId: string, paymentId: string, signature: string): Promise<{ notice?: string; error?: string }> {
  const me = await requireCompany("/account");
  const { data: row } = await admin().from("subscription").select("id, plan").eq("id", String(subscriptionId)).eq("account_id", me.id).maybeSingle().throwOnError();
  if (!row || !isPaymentSigned(String(paymentId), row.id, String(signature))) return { error: "This payment couldn't be confirmed. If you were charged, your plan changes by itself within a few minutes." };
  let status: string | null = null;
  try {
    for (let attempt = 0; attempt < 4 && status !== "active"; attempt++) {
      if (attempt) await new Promise((done) => setTimeout(done, 1000)); // The first charge can take a moment after the approval.
      status = await sync(row.id);
    }
  } catch (error) {
    console.error("Checking a payment failed:", error instanceof Error ? error.message : error);
  }
  revalidatePath("/", "layout");
  return { notice: status === "active" ? `You're on ${PLANS[row.plan as keyof typeof PLANS].name} now.` : "Razorpay is still handling your payment. Your plan changes as soon as it's done." };
}

/** Ends the subscription at Razorpay, so nothing more can be charged. The plan stays until the end of the month that is paid for. */
export async function cancelPlan(): Promise<string | undefined> {
  const me = await requireCompany("/account");
  const current = me.manager ? await currentSubscription(me.id) : null;
  if (!current || current.status === "cancelled") return FAILED;
  try {
    // Looks first, because Razorpay may have charged another month, or ended it already.
    if (["active", "pending", "halted"].includes((await sync(current.id)) ?? "")) {
      await cancelSubscription(current.id);
      await admin().from("subscription").update({ status: "cancelled" }).eq("id", current.id).throwOnError();
    }
  } catch (error) {
    console.error("Canceling a plan failed:", error instanceof Error ? error.message : error);
    return "Canceling didn't work, so your plan goes on. Try again in a minute.";
  }
  revalidatePath("/", "layout");
}

/** Deletes the person's login. With the last manager, the company goes too: documents, people, invites and plan. */
export async function deleteMe(): Promise<string | undefined> {
  const me = await requireCompany("/account");
  const db = await session(), all = admin();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/sign-in");
  try {
    if (me.manager) {
      const { data: others } = await all.from("member").select("user_id").eq("account_id", me.id).eq("role", "manager").neq("user_id", user.id).throwOnError();
      if (!others.length) {
        const { data: running } = await all.from("subscription").select("id").eq("account_id", me.id).in("status", ["created", "authenticated", "active", "pending", "halted"]).throwOnError();
        // Checked again at Razorpay first, because nobody could stop a charge once the account is gone.
        for (const { id } of running) {
          const status = await sync(id).catch((error) => { if (isMissing(error)) return null; throw error; });
          if (status && ["active", "pending", "halted", "authenticated"].includes(status)) await cancelSubscription(id);
          // One that was never paid can't always be canceled. It ends by itself within a day.
          else if (status === "created") await cancelSubscription(id).catch((error) => { if (!isMissing(error)) throw error; });
        }
        await all.from("account").delete().eq("id", me.id).throwOnError();
      }
    }
    const { error } = await all.auth.admin.deleteUser(user.id);
    if (error) throw error;
  } catch (error) {
    console.error("Deleting an account failed:", error instanceof Error ? error.message : error);
    return "Deleting didn't work. Try again in a minute.";
  }
  await db.auth.signOut({ scope: "local" });
  redirect("/");
}
