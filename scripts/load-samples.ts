// Puts the sample documents in the database, using the same extraction as uploads. Safe to run again.
import "./explain.ts";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { toHex } from "../src/lib/bytes.ts";
import { readDocument } from "../src/lib/read.ts";
import { ExtractError } from "../src/lib/extract/types.ts";
import { samples, scan } from "./samples.ts";
import { wakeModel } from "./wake-model.ts";

const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const ids = new Map<string, string>();
await wakeModel();
for (const sample of samples) {
  const bytes = readFileSync(sample.file);
  const result = await readDocument(sample.format, bytes, sample.title);
  const { data } = await db.from("document").upsert({
    slug: sample.slug, filename: `${sample.slug}.${sample.format}`, title: sample.title, topic: sample.topic, kind: sample.format,
    size: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex"), effective_on: sample.effective, audience: sample.audience,
  }, { onConflict: "slug" }).select("id").single().throwOnError();
  ids.set(sample.slug, data.id);
  await db.from("document_file").upsert({ document_id: data.id, bytes: toHex(bytes) }).throwOnError();
  await db.rpc("save_extraction", { p_document: data.id, p: result }).throwOnError();
  console.log(`${sample.slug}: ${result.blocks.length} blocks, ${result.passages.length} passages, ${result.pageCount ?? "no"} pages`);
}
for (const { slug, replacedBy } of samples) {
  if (replacedBy) await db.from("document").update({ replaced_by: ids.get(replacedBy) }).eq("slug", slug).throwOnError();
}

// This one can't be read. Managers see it on the admin page.
const bytes = readFileSync(scan.file);
const error = await readDocument("pdf", bytes, scan.filename).then(() => { throw new Error("The scan was expected to fail."); }, (e) => { if (e instanceof ExtractError) return e.message; throw e; });
const { data: failed } = await db.from("document").upsert({
  slug: scan.slug, filename: scan.filename, title: scan.filename, kind: "pdf", size: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex"), audience: "manager", status: "failed", error,
}, { onConflict: "slug" }).select("id").single().throwOnError();
await db.from("document_file").upsert({ document_id: failed.id, bytes: toHex(bytes) }).throwOnError();
console.log(`${scan.slug}: ${error}`);
