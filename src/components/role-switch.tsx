"use client";

import { useState, useTransition } from "react";
import { chooseRole } from "@/lib/actions";
import type { Role } from "@/lib/session";

/** For the demo only. In a real company, the role belongs to the person's account. */
export function RoleSwitch({ role }: { role: Role }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const other: Role = role === "staff" ? "manager" : "staff";
  return (
    <div className="flex flex-wrap items-center gap-x-3 text-sm">
      <span role="status">Viewing as {role}</span>
      <button type="button" disabled={pending} className="min-h-11 font-semibold underline underline-offset-4 disabled:opacity-70"
        onClick={() => start(async () => setError((await chooseRole(other).catch(() => "That didn't work. Try again.")) ?? ""))}>
        {pending ? "Switching…" : `Switch to ${other}`}
      </button>
      {error && <span role="alert" className="font-semibold">{error}</span>}
    </div>
  );
}
