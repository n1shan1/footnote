import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DoorForm } from "@/components/form";
import { signUp } from "@/lib/auth-actions";
import { formatNumber, PLANS } from "@/lib/plans";
import { safePath, whoIsHere } from "@/lib/session";

export const metadata: Metadata = { title: "Start free" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safePath((await searchParams).next, "/welcome");
  if (await whoIsHere()) redirect(next);
  const { documents, questions } = PLANS.free;
  return (
    <>
      <h1 className="text-3xl font-bold">{next.startsWith("/join/") ? "Make your login" : "Start free"}</h1>
      {!next.startsWith("/join/") && <p className="mt-2 text-muted">{formatNumber(documents)} documents and {formatNumber(questions)} questions a month. No card needed.</p>}
      <DoorForm action={signUp} button="Create account" hidden={{ next }} fields={[
        { name: "email", label: "Work email", type: "email", autoComplete: "email", maxLength: 254 },
        { name: "password", label: "Password", type: "password", autoComplete: "new-password", hint: "At least 8 characters.", minLength: 8, maxLength: 72 },
      ]} />
      <p className="mt-5">Have an account? <Link href={`/sign-in?next=${encodeURIComponent(next)}`} className="link inline-flex min-h-11 items-center font-semibold">Sign in</Link></p>
    </>
  );
}
