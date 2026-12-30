import type { Metadata } from "next";
import Link from "next/link";
import { DoorForm } from "@/components/form";
import { joinCompany, signOut } from "@/lib/auth-actions";
import { session, whoIsHere } from "@/lib/session";

export const metadata: Metadata = { title: "Join your company", robots: { index: false }, referrer: "no-referrer" };

export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [{ data: invite }, me] = await Promise.all([(await session()).rpc("read_invite", { p_token: token }).maybeSingle(), whoIsHere()]);
  if (!invite) {
    return (
      <>
        <h1 className="text-3xl font-bold">This invite doesn&rsquo;t work</h1>
        <p className="mt-3">It has expired or was already used. Ask the person who sent it for a new one.</p>
        <Link href="/library" className="button mt-6">Go to my library</Link>
      </>
    );
  }
  const next = encodeURIComponent(`/join/${token}`);
  return (
    <>
      <h1 className="text-3xl font-bold break-words">Join {invite.name}</h1>
      <p className="mt-2 text-muted">{invite.role === "manager" ? "You’ll join as a manager. You can add documents, invite people and change the plan." : "You’ll join as staff. You can read the documents and ask them questions."}</p>
      {!me ? (
        <div className="mt-6 space-y-3">
          <Link href={`/sign-up?next=${next}`} className="button min-h-12 w-full">Make my login</Link>
          <p>Have a login? <Link href={`/sign-in?next=${next}`} className="link inline-flex min-h-11 items-center font-semibold">Sign in</Link></p>
        </div>
      ) : me.company ? (
        <div className="mt-6">
          <p className="border-l-4 border-alarm pl-4">You&rsquo;re signed in as <strong className="font-semibold break-words">{me.email}</strong>, who already belongs to {me.company.name}. To join with another email, sign out and open this link again.</p>
          <form action={signOut}><button className="button mt-5">Sign out</button></form>
        </div>
      ) : (
        <>
          <DoorForm action={joinCompany} button={`Join ${invite.name}`} hidden={{ token }} />
          <p className="mt-4 text-sm break-words text-muted">Signed in as {me.email}.</p>
        </>
      )}
    </>
  );
}
