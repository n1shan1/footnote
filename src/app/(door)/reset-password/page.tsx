import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DoorForm } from "@/components/form";
import { setPassword } from "@/lib/auth-actions";
import { whoIsHere } from "@/lib/session";

export const metadata: Metadata = { title: "New password", robots: { index: false } };

export default async function ResetPage() {
  if (!(await whoIsHere())) redirect("/sign-in");
  return (
    <>
      <h1 className="text-3xl font-bold">Choose a new password</h1>
      <DoorForm action={setPassword} button="Save the password" fields={[{ name: "password", label: "New password", type: "password", autoComplete: "new-password", hint: "At least 8 characters.", minLength: 8, maxLength: 72 }]} />
    </>
  );
}
