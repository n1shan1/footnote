import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DoorForm } from "@/components/form";
import { signOut, startCompany } from "@/lib/auth-actions";
import { whoIsHere } from "@/lib/session";

export const metadata: Metadata = { title: "Your company", robots: { index: false } };

export default async function WelcomePage() {
  const me = await whoIsHere();
  if (!me) redirect("/sign-in");
  if (me.company) redirect("/library");
  return (
    <>
      <h1 className="text-3xl font-bold">What&rsquo;s your company called?</h1>
      <p className="mt-2 text-muted">Your staff see this name at the top. If someone sent you an invite link, open that link instead.</p>
      <DoorForm action={startCompany} button="Open my library" fields={[{ name: "name", label: "Company name", autoComplete: "organization", maxLength: 80 }]} />
      <form action={signOut} className="mt-5 text-sm text-muted"><span className="break-words">Signed in as {me.email}.</span> <button className="link min-h-11">Sign out</button></form>
    </>
  );
}
