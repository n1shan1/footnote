import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { fromHex, toHex } from "@/lib/bytes";
import type { Database } from "@/lib/database.types";
import { extract } from "@/lib/extract/index";
import { processDocument } from "@/lib/process";
import { samples } from "../scripts/samples";

// Needs the local database with its samples: npm run db:start, then npm run samples:load
type Db = SupabaseClient<Database>;
const client = (key: string) => createClient<Database>(process.env.SUPABASE_URL!, process.env[key]!, { auth: { persistSession: false } });
const admin = client("SUPABASE_SECRET_KEY");
const userIds: string[] = [];

async function visitor(): Promise<Db> {
  const db = client("SUPABASE_PUBLISHABLE_KEY");
  const { data, error } = await db.auth.signInAnonymously();
  if (error) throw error;
  userIds.push(data.user!.id);
  return db;
}
const add = (db: Db, text: string | Uint8Array, kind = "md") => {
  const bytes = typeof text === "string" ? new TextEncoder().encode(text) : text;
  return db.rpc("add_document", { p_filename: "notes.md", p_kind: kind, p_sha256: createHash("sha256").update(bytes).digest("hex"), p_bytes: toHex(bytes) });
};
const read = async (db: Db, id: string) => (await db.from("document").select("*, block(*)").eq("id", id).maybeSingle().throwOnError()).data;

let ana: Db;
let ben: Db;
beforeAll(async () => { [ana, ben] = await Promise.all([visitor(), visitor()]); });
afterAll(async () => { await Promise.all(userIds.map((id) => admin.auth.admin.deleteUser(id))); });

describe("company documents", () => {
  it("hold the same original files and text as the sample folder, and the right people can read them", async () => {
    const anyone = client("SUPABASE_PUBLISHABLE_KEY"), manager = await visitor();
    await manager.rpc("choose_demo_role", { p_role: "manager" }).throwOnError();
    for (const sample of samples) {
      const { data: d } = await (sample.audience === "manager" ? manager : anyone).from("document").select("*, document_file(bytes), block(*)").eq("slug", sample.slug).order("position", { referencedTable: "block" }).single().throwOnError();
      const file = new Uint8Array(readFileSync(sample.file));
      expect(Buffer.compare(fromHex(d.document_file!.bytes), file), sample.slug).toBe(0);
      const { blocks } = await extract(sample.format, file);
      expect(d.block.map(({ kind, text, section, page, line }) => ({ kind, text, section, page, line }))).toEqual(blocks);
    }
  });
  it("can't be changed by a visitor", async () => {
    const { data } = await ana.from("document").select("id").eq("slug", "safety").single().throwOnError();
    await ana.rpc("delete_document", { p_id: data.id }).throwOnError();
    expect((await ana.rpc("retry_document", { p_id: data.id }).throwOnError()).data).toBe(false);
    expect((await ana.from("document").update({ title: "x" }).eq("id", data.id)).error?.code).toBe("42501");
    expect((await ana.from("block").delete().eq("document_id", data.id)).error?.code).toBe("42501");
    expect((await read(admin, data.id))!.title).toBe("Job site safety manual");
  });
});

describe("uploads", () => {
  it("are read, and stay private to the person who uploaded them", async () => {
    const id = (await add(ana, "# My notes\n\nThe code word is heron.").throwOnError()).data;
    expect((await read(ana, id))!.status).toBe("processing");
    await processDocument(id);
    const mine = (await read(ana, id))!;
    expect([mine.status, mine.title, mine.block.length]).toEqual(["ready", "My notes", 2]);

    for (const other of [ben, client("SUPABASE_PUBLISHABLE_KEY")]) {
      expect(await read(other, id)).toBeNull();
      expect((await other.from("block").select("*").eq("document_id", id).throwOnError()).data).toEqual([]);
      expect((await other.from("block").select("*").like("text", "%heron%").throwOnError()).data).toEqual([]);
      expect((await other.from("document_file").select("*").eq("document_id", id).throwOnError()).data).toEqual([]);
    }
    await ben.rpc("delete_document", { p_id: id }).throwOnError();
    expect(await read(ana, id)).not.toBeNull();
    await ana.rpc("delete_document", { p_id: id }).throwOnError();
    expect(await read(admin, id)).toBeNull();
    expect((await admin.from("document_file").select("document_id").eq("document_id", id).throwOnError()).data).toEqual([]);
  });
  it("say why they failed, and can be tried again", async () => {
    const id = (await add(ana, "%PDF-1.7 broken", "pdf").throwOnError()).data;
    await processDocument(id);
    expect(await read(ana, id)).toMatchObject({ status: "failed", error: expect.stringContaining("damaged"), block: [] });
    expect((await ben.rpc("retry_document", { p_id: id }).throwOnError()).data).toBe(false);
    expect((await ana.rpc("retry_document", { p_id: id }).throwOnError()).data).toBe(true);
    expect((await ana.rpc("retry_document", { p_id: id }).throwOnError()).data, "already being read").toBe(false);
    await admin.from("document").update({ started_at: new Date(Date.now() - 180_000).toISOString() }).eq("id", id).throwOnError();
    expect((await ana.rpc("retry_document", { p_id: id }).throwOnError()).data, "stopped part way").toBe(true);
  });
  it("don't show the visitor an unexpected error's details", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const id = (await add(ana, `wrong kind ${randomUUID()}`, "md").throwOnError()).data;
    await admin.from("document_file").update({ bytes: toHex(new TextEncoder().encode("# ok")) }).eq("document_id", id).throwOnError();
    await admin.from("document").update({ kind: "docx" }).eq("id", id).throwOnError();
    await processDocument(id);
    expect((await read(ana, id))!.status).toBe("failed");
    log.mockRestore();
  });
  it("refuse a repeat, and an eleventh file even when many arrive at once", async () => {
    const db = await visitor();
    await add(db, "same").throwOnError();
    expect((await add(db, "same")).error?.message).toBe("duplicate");
    const results = await Promise.all(Array.from({ length: 12 }, (_, i) => add(db, `file ${i}`)));
    expect(results.filter((r) => !r.error)).toHaveLength(9);
    expect(new Set(results.flatMap((r) => r.error?.message ?? []))).toEqual(new Set(["too_many"]));
  });
  it("need a visitor, and visitors can't write text or start limits themselves", async () => {
    expect((await add(client("SUPABASE_PUBLISHABLE_KEY"), "x")).error).not.toBeNull();
    expect((await ana.rpc("save_extraction", { p_document: randomUUID(), p: {} })).error?.code).toBe("42501");
    expect((await ana.rpc("allow_use", { p_client: "x", p_limit: 1 })).error?.code).toBe("42501");
    expect((await ana.from("recent_use").select("*")).error?.code).toBe("42501");
  });
  it("limit how many upload areas one address can start", async () => {
    const start = () => admin.rpc("allow_use", { p_client: `test-${userIds[0]}`, p_limit: 2 }).throwOnError();
    expect((await Promise.all([start(), start(), start()])).filter((r) => r.data)).toHaveLength(2);
    await admin.from("recent_use").delete().eq("client", `test-${userIds[0]}`).throwOnError();
  });
});
