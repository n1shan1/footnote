import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DoorForm } from "@/components/form";
import { signIn } from "@/lib/auth-actions";
import { emailsWork } from "@/lib/env";
import { safePath, whoIsHere } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safePath((await searchParams).next);
  if (await whoIsHere()) redirect(next);
  return (
    <>
      <h1 className="text-3xl font-bold">Sign in</h1>
      <DoorForm action={signIn} button="Sign in" hidden={{ next }} fields={[
        { name: "email", label: "Email", type: "email", autoComplete: "username", maxLength: 254 },
        { name: "password", label: "Password", type: "password", autoComplete: "current-password", maxLength: 72 },
      ]} />
      <p className="mt-5 flex flex-wrap gap-x-6">
        <Link href={`/sign-up${next === "/library" ? "" : `?next=${encodeURIComponent(next)}`}`} className="link inline-flex min-h-11 items-center font-semibold">Create an account</Link>
        {emailsWork() && <Link href="/forgot-password" className="link inline-flex min-h-11 items-center">Forgot your password?</Link>}
      </p>
    </>
  );
}
