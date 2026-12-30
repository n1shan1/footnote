"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { deleteDocument, retryDocument } from "@/lib/actions";
import type { DocumentSummary } from "@/lib/store";
import { KIND_NAMES, pages } from "@/lib/words";

export function MyDocuments({ documents, manager }: { documents: DocumentSummary[]; manager: boolean }) {
  const router = useRouter();
  const waiting = documents.some((d) => d.status === "processing");
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => router.refresh(), 1500);
    return () => clearInterval(timer);
  }, [waiting, router]);

  return (
    <section aria-labelledby="mine" className="mt-9 sm:mr-28">
      <h2 id="mine" className="text-xl font-bold">Your documents</h2>
      {documents.length ? <ul aria-live="polite" className="page mt-3 divide-y divide-rule">{documents.map((d) => <Item key={d.id} document={d} manager={manager} />)}</ul>
        : <p className="page mt-3 p-5 sm:px-6">{manager ? "None yet. Upload a handbook, a price list or a policy." : "Your manager hasn’t added any yet."}</p>}
    </section>
  );
}

function Item({ document: d, manager }: { document: DocumentSummary; manager: boolean }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const run = (action: (id: string) => Promise<void>) => start(async () => {
    setError("");
    await action(d.id).catch(() => setError("That didn't work. Check your connection and try again."));
  });
  const problem = d.status === "failed" ? d.error : d.status === "stalled" ? "Reading this file stopped part way." : null;
  return (
    <li className="px-4 py-3 sm:px-6">
      {d.status === "ready" ? <Link href={`/documents/${d.id}`} className="link font-semibold break-words">{d.title}</Link> : <p className="font-semibold break-words">{d.filename}</p>}
      <p className={`text-sm break-words ${problem ? "font-semibold text-alarm" : "text-muted"}`}>
        {problem ?? (d.status === "processing" ? "Reading the text…" : `Ready. ${d.managersOnly ? "Managers only. " : ""}${KIND_NAMES[d.kind]}${d.pageCount ? `, ${pages(d.pageCount)}` : ""}`)}
      </p>
      {error && <p role="alert" className="text-sm font-semibold text-alarm">{error}</p>}
      {manager && <div className="flex flex-wrap gap-x-5 text-sm">
        {problem && <button type="button" className="link min-h-11" disabled={pending} onClick={() => run(retryDocument)}>Try again</button>}
        {asking ? (
          <>
            <button type="button" className="min-h-11 font-semibold text-alarm underline underline-offset-4" disabled={pending} onClick={() => run(deleteDocument)}>Delete for good</button>
            <button type="button" className="link min-h-11" onClick={() => setAsking(false)}>Keep it</button>
          </>
        ) : <button type="button" className="link min-h-11" aria-label={`Delete ${d.filename}`} onClick={() => setAsking(true)}>Delete</button>}
      </div>}
    </li>
  );
}
