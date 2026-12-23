"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { MAX_FILE_BYTES } from "@/lib/extract/types.ts";

export function Upload() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [sending, setSending] = useState("");
  const [over, setOver] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);

  async function send(files: File[]) {
    if (sending || !files.length) return;
    setProblems([]);
    const failed: string[] = [];
    for (const file of files) {
      setSending(file.name);
      const error = await sendOne(file);
      if (error) failed.push(files.length > 1 ? `${file.name}: ${error}` : error);
    }
    setSending("");
    setProblems(failed);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  return (
    <div className="mt-7">
      <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); send([...e.dataTransfer.files]); }}
        className={`rounded border-2 border-dashed p-5 ${over ? "border-spine bg-white" : "border-field"}`}>
        <button type="button" className="button" disabled={!!sending} onClick={() => input.current?.click()}>{sending ? "Uploading…" : "Upload a document"}</button>
        <input ref={input} type="file" multiple hidden aria-label="Files to upload" accept=".pdf,.docx,.md,.markdown,.txt" onChange={(e) => send([...(e.target.files ?? [])])} />
        <p className="mt-3 text-sm text-muted">Or drop files here. PDF, Word (.docx) or Markdown, up to 5 MB each. Only you can see them.</p>
      </div>
      <div role="status" className="text-sm">{sending && <p className="mt-2 break-words">Uploading {sending}</p>}</div>
      {problems.length > 0 && <ul role="alert" className="mt-3 space-y-1 font-semibold text-alarm">{problems.map((p) => <li key={p} className="break-words">{p}</li>)}</ul>}
    </div>
  );
}

/** Returns what went wrong, or nothing. */
async function sendOne(file: File): Promise<string | undefined> {
  if (file.size > MAX_FILE_BYTES) return "This file is over 5 MB. Upload a smaller one.";
  const body = new FormData();
  body.set("file", file);
  try {
    const response = await fetch("/api/documents", { method: "POST", body });
    if (response.ok) return;
    const { error } = (await response.json()) as { error?: string };
    return error ?? "The upload didn't work. Try again.";
  } catch {
    return "The upload didn't work. Check your connection and try again.";
  }
}
