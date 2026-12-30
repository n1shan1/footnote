"use client";

import { useState, useTransition } from "react";
import { showSamples } from "@/lib/actions";

export function SamplesSwitch({ shown }: { shown: boolean }) {
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    <button type="button" disabled={pending} className="link min-h-11" onClick={() => start(() => showSamples(!shown).then(() => setFailed(false), () => setFailed(true)))}>
      {pending ? "One moment…" : failed ? "That didn’t work. Try again" : shown ? "Hide the samples" : "Show the sample documents"}
    </button>
  );
}
