import "server-only";
import { notFound } from "next/navigation";
import type { Block, FileKind } from "./extract/types.ts";
import { session } from "./session";

const STALLED_MS = 2 * 60_000;

export async function listDocuments() {
  const { data } = await (await session()).from("document")
    .select("id, account_id, filename, title, topic, kind, status, error, audience, page_count, effective_on, replaced_by, started_at, created_at")
    .order("topic").order("effective_on", { ascending: false }).order("created_at", { ascending: false }).throwOnError();
  const now = Date.now();
  return data.map((d) => ({
    id: d.id, mine: !!d.account_id, filename: d.filename, title: d.title, topic: d.topic, kind: d.kind as FileKind, error: d.error, managersOnly: d.audience === "manager",
    pageCount: d.page_count, effectiveOn: d.effective_on, replaced: !!d.replaced_by,
    status: d.status === "processing" && now - Date.parse(d.started_at) > STALLED_MS ? "stalled" as const : d.status as "processing" | "ready" | "failed",
  }));
}
export type DocumentSummary = Awaited<ReturnType<typeof listDocuments>>[number];

export async function getDocument(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await session();
  const { data: d } = await db.from("document").select("*").eq("id", id).maybeSingle().throwOnError();
  if (!d || d.status !== "ready") notFound();
  const [{ data: newer }, blocks] = await Promise.all([
    db.from("document").select("id, title").eq("id", d.replaced_by ?? d.id).maybeSingle().throwOnError(),
    allBlocks(id),
  ]);
  return {
    id: d.id, title: d.title, filename: d.filename, kind: d.kind as FileKind, pageCount: d.page_count, emptyPages: d.empty_pages,
    effectiveOn: d.effective_on, managersOnly: d.audience === "manager", replacedBy: d.replaced_by ? newer : null, blocks,
  };
}

/** The database API returns 1,000 rows at a time. */
async function allBlocks(id: string) {
  const db = await session();
  const all: (Block & { position: number })[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await db.from("block").select("position, kind, text, section, page, line").eq("document_id", id).order("position").range(from, from + 999).throwOnError();
    all.push(...(data as typeof all));
    if (data.length < 1000) return all;
  }
}

/** Empty unless the person is a manager. */
export async function listUnanswered() {
  const { data } = await (await session()).from("unanswered").select("id, question, times, asked_at").order("times", { ascending: false }).order("asked_at", { ascending: false }).throwOnError();
  return data;
}
