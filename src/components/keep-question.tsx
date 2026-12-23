"use client";

import { useEffect, useRef } from "react";

/** Saves a question that got no answer. If this fails, the visitor has lost nothing they asked for. */
export function KeepQuestion({ question }: { question: string }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    fetch("/api/unanswered", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question }), keepalive: true }).catch(() => {});
  }, [question]);
  return null;
}
