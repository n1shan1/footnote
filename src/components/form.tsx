"use client";

import { useActionState, type ReactNode } from "react";
import type { FormState } from "@/lib/auth-actions";

export interface Field { name: string; label: string; type?: string; autoComplete?: string; hint?: string; minLength?: number; maxLength?: number }

/** One form for every step before the library. It keeps what was typed, and says what to fix. */
export function DoorForm({ action, fields = [], hidden = {}, button, children }: {
  action: (state: FormState, form: FormData) => Promise<FormState>; fields?: Field[]; hidden?: Record<string, string>; button: string; children?: ReactNode;
}) {
  const [state, send, pending] = useActionState(action, { email: "" });
  if (state.notice) return <p role="status" className="mt-6 border-l-4 border-spine pl-4 text-lg">{state.notice}</p>;
  return (
    <form action={send} className="mt-6 space-y-4">
      {Object.entries(hidden).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      {fields.map(({ name, label, hint, type = "text", ...rest }) => (
        <div key={name}>
          <label htmlFor={name} className="block font-semibold">{label}</label>
          {hint && <p id={`${name}-hint`} className="text-sm text-muted">{hint}</p>}
          <input id={name} name={name} type={type} required aria-describedby={hint && `${name}-hint`} {...rest}
            defaultValue={type === "password" ? undefined : state.email} key={type === "password" ? undefined : state.email}
            className="mt-1.5 min-h-12 w-full rounded border border-field bg-white px-3" />
        </div>
      ))}
      {state.error && <p role="alert" className="font-semibold text-alarm">{state.error}</p>}
      <button className="button min-h-12 w-full" disabled={pending}>{pending ? "One moment…" : button}</button>
      {children}
    </form>
  );
}
