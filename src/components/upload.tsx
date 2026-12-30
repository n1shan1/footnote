"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { MAX_FILE_BYTES } from "@/lib/extract/types.ts";

export function Upload({ full, toNvidia }: { full: boolean; toNvidia: boolean }) {
  const [managersOnly, setManagersOnly] = useState(false);
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [sending, setSending] = useState("");
  const [over, setOver] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);

  async function send(files: File[]) {
    if (sending || full || !files.length) return;
    setProblems([]);
    const failed: string[] = [];
    for (const file of files) {
      setSending(file.name);
      const error = await sendOne(file, managersOnly);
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
        <button type="button" className="button" disabled={!!sending || full} onClick={() => input.current?.click()}>{sending ? "Uploading…" : "Upload a document"}</button>
        <input ref={input} type="file" multiple hidden aria-label="Files to upload" accept=".pdf,.docx,.md,.markdown,.txt" onChange={(e) => send([...(e.target.files ?? [])])} />
        <p className="mt-3 text-sm text-muted">{full ? "Your plan has no room for another document. Delete one, or get a bigger plan." : "Or drop files here. PDF, Word (.docx) or Markdown, up to 4 MB each. Only people in your company can see them."}{toNvidia && " Their text is sent to NVIDIA, so don’t upload anything confidential."}</p>
      </div>
      <label className="mt-2 flex min-h-11 items-center gap-3">
        <input type="checkbox" checked={managersOnly} onChange={(e) => setManagersOnly(e.target.checked)} className="size-5 accent-spine" />For managers only
      </label>
      <div role="status" className="text-sm">{sending && <p className="mt-2 break-words">Uploading {sending}</p>}</div>
      {problems.length > 0 && <ul role="alert" className="mt-3 space-y-1 font-semibold text-alarm">{problems.map((p) => <li key={p} className="break-words">{p}</li>)}</ul>}
    </div>
  );
}

/** Returns what went wrong, or nothing. */
async function sendOne(file: File, managersOnly: boolean): Promise<string | undefined> {
  if (file.size > MAX_FILE_BYTES) return "This file is over 4 MB. Upload a smaller one.";
  const body = new FormData();
  body.set("file", file);
  if (managersOnly) body.set("audience", "manager");
  try {
    const response = await fetch("/api/documents", { method: "POST", body });
    if (response.ok) return;
    const { error } = (await response.json()) as { error?: string };
    return error ?? "The upload didn't work. Try again.";
  } catch {
    return "The upload didn't work. Check your connection and try again.";
  }
}
