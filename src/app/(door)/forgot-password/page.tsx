import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DoorForm } from "@/components/form";
import { forgotPassword } from "@/lib/auth-actions";
import { emailsWork } from "@/lib/env";

export const metadata: Metadata = { title: "Forgot your password", robots: { index: false } };

export default function ForgotPage() {
  if (!emailsWork()) notFound();
  return (
    <>
      <h1 className="text-3xl font-bold">Choose a new password</h1>
      <p className="mt-2 text-muted">We&rsquo;ll email you a link.</p>
      <DoorForm action={forgotPassword} button="Send the link" fields={[{ name: "email", label: "Email", type: "email", autoComplete: "username", maxLength: 254 }]} />
    </>
  );
}
