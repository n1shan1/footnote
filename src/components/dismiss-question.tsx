"use client";

import { useState, useTransition } from "react";
import { dismissQuestion } from "@/lib/actions";

export function DismissQuestion({ id, question }: { id: number; question: string }) {
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    <button type="button" disabled={pending} aria-label={`Remove: ${question}`} className="link min-h-11 text-sm"
      onClick={() => start(() => dismissQuestion(id).catch(() => setFailed(true)))}>
      {pending ? "Removing…" : failed ? "Didn’t work. Try again" : "Remove"}
    </button>
  );
}
