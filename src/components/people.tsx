"use client";

import { useState, useTransition } from "react";
import { cancelInvite, createInvite, deleteMe, removePerson } from "@/lib/actions";
import type { Role } from "@/lib/session";

const FAILED = "That didn't work. Try again.";
const danger = "min-h-11 font-semibold text-alarm underline underline-offset-4";

/** Asks once more before something that can't be taken back. */
function Confirm({ first, label, sure, action, note }: { first: string; label?: string; sure: string; action: () => Promise<unknown>; note?: string }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="text-sm">
      {asking ? (
        <>
          {note && <p className="mb-1 text-base">{note}</p>}
          <span className="flex flex-wrap gap-x-5">
            <button type="button" className={danger} disabled={pending} onClick={() => start(async () => { const problem = await action().catch(() => FAILED); setError(typeof problem === "string" ? problem : ""); })}>{pending ? "One moment…" : sure}</button>
            <button type="button" className="link min-h-11" onClick={() => setAsking(false)}>Keep</button>
          </span>
        </>
      ) : <button type="button" className="link min-h-11" aria-label={label} onClick={() => setAsking(true)}>{first}</button>}
      {error && <p role="alert" className="font-semibold text-alarm">{error}</p>}
    </div>
  );
}

export const RemovePerson = ({ id, email }: { id: string; email: string }) => <Confirm first="Remove" label={`Remove ${email}`} sure="Yes, remove" action={() => removePerson(id)} />;
export const CancelInvite = ({ id, role }: { id: string; role: string }) => <Confirm first="Cancel invite" label={`Cancel the invite for ${role}`} sure="Yes, cancel it" action={() => cancelInvite(id)} />;
export const DeleteMe = ({ note }: { note: string }) => <Confirm first="Delete my account" sure="Delete for good" note={note} action={deleteMe} />;

export function Invite({ full }: { full: boolean }) {
  const [role, setRole] = useState<Role>("staff");
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const make = () => start(async () => {
    setCopied(false);
    const made = await createInvite(role).catch(() => ({ error: FAILED, token: undefined }));
    setError(made.error ?? "");
    setLink(made.token ? `${location.origin}/join/${made.token}` : "");
  });
  return (
    <div className="mt-4">
      <fieldset disabled={pending || full}>
        <legend className="font-semibold">Invite someone</legend>
        <div className="mt-1 flex flex-wrap items-center gap-x-6 gap-y-2">
          {(["staff", "manager"] as const).map((r) => (
            <label key={r} className="flex min-h-11 items-center gap-2"><input type="radio" name="role" checked={role === r} onChange={() => setRole(r)} className="size-5 accent-spine" />As {r}</label>
          ))}
          <button type="button" className="button" onClick={make}>{pending ? "Making a link…" : "Make a link"}</button>
        </div>
      </fieldset>
      {full && !link && <p className="mt-2 text-sm text-muted">Your plan has no free place.</p>}
      {error && <p role="alert" className="mt-2 font-semibold text-alarm">{error}</p>}
      {link && (
        <div className="mt-4 border-l-4 border-spine pl-4">
          <label htmlFor="invite" className="font-semibold">Send this link to one person</label>
          <p className="text-sm text-muted">It works once, for 7 days. You can&rsquo;t see it again after you leave this page.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <input id="invite" readOnly value={link} onFocus={(e) => e.target.select()} className="min-h-11 min-w-0 flex-1 basis-60 rounded border border-field bg-board px-3 text-sm" />
            <button type="button" className="button" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true), () => setCopied(false))}>{copied ? "Copied" : "Copy"}</button>
          </div>
        </div>
      )}
    </div>
  );
}
