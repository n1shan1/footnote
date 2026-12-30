import type { Metadata } from "next";
import { DoorForm } from "@/components/form";
import { confirmLink } from "@/lib/auth-actions";

export const metadata: Metadata = { title: "Confirm", robots: { index: false }, referrer: "no-referrer" };

/** Links in emails lead here. */
export default async function ConfirmPage({ searchParams }: { searchParams: Promise<{ token_hash?: string; type?: string }> }) {
  const { token_hash = "", type = "" } = await searchParams;
  const reset = type === "recovery";
  return (
    <>
      <h1 className="text-3xl font-bold">{reset ? "Choose a new password" : "Confirm your email"}</h1>
      <p className="mt-2 text-muted">{reset ? "Press the button, then choose the password." : "Press the button to finish."}</p>
      <DoorForm action={confirmLink} button={reset ? "Go on" : "Confirm my email"} hidden={{ token_hash: String(token_hash), type: String(type) }} />
    </>
  );
}
