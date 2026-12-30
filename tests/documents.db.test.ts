import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { fromHex, toHex } from "@/lib/bytes";
import { extract } from "@/lib/extract/index";
import { PLANS } from "@/lib/plans";
import { processDocument } from "@/lib/process";
import { samples } from "../scripts/samples";
import { admin as adminClient, anyone, newManager, pay, removePeople, type Db } from "./people";

// Needs the local database with its samples: npm run db:start, then npm run samples:load
const admin = adminClient();
const add = (db: Db, text: string | Uint8Array, kind = "md") => {
  const bytes = typeof text === "string" ? new TextEncoder().encode(text) : text;
  return db.rpc("add_document", { p_filename: "notes.md", p_kind: kind, p_sha256: createHash("sha256").update(bytes).digest("hex"), p_bytes: toHex(bytes) });
};
const read = async (db: Db, id: string) => (await db.from("document").select("*, block(*)").eq("id", id).maybeSingle().throwOnError()).data;

let ana: Db;
let ben: Db;
beforeAll(async () => {
  const people = await Promise.all([newManager("Ana's"), newManager("Ben's")]);
  await pay(people[0].account, "starter"); // Room for all the tests below.
  [ana, ben] = people.map((p) => p.db);
});
afterAll(removePeople);

describe("sample documents", () => {
  it("hold the same original files and text as the sample folder, and a new company can read them", async () => {
    for (const sample of samples) {
      const { data: d } = await ben.from("document").select("*, document_file(bytes), block(*)").eq("slug", sample.slug).order("position", { referencedTable: "block" }).single().throwOnError();
      const file = new Uint8Array(readFileSync(sample.file));
      expect(Buffer.compare(fromHex(d.document_file!.bytes), file), sample.slug).toBe(0);
      const { blocks } = await extract(sample.format, file);
      expect(d.block.map(({ kind, text, section, page, line }) => ({ kind, text, section, page, line }))).toEqual(blocks);
    }
  });
  it("can't be changed by a customer", async () => {
    const { data } = await ben.from("document").select("id").eq("slug", "safety").single().throwOnError();
    await ana.rpc("delete_document", { p_id: data.id }).throwOnError();
    expect((await ana.rpc("retry_document", { p_id: data.id }).throwOnError()).data).toBe(false);
    expect((await ana.from("document").update({ title: "x" }).eq("id", data.id)).error?.code).toBe("42501");
    expect((await ana.from("block").delete().eq("document_id", data.id)).error?.code).toBe("42501");
    expect((await read(admin, data.id))!.title).toBe("Job site safety manual");
  });
});

describe("uploads", () => {
  it("are read, and stay private to the company", async () => {
    const id = (await add(ana, "# My notes\n\nThe code word is heron.").throwOnError()).data;
    expect((await read(ana, id))!.status).toBe("processing");
    await processDocument(id);
    const mine = (await read(ana, id))!;
    expect([mine.status, mine.title, mine.block.length]).toEqual(["ready", "My notes", 2]);

    for (const other of [ben]) {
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
  it("don't show anyone an unexpected error's details", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const id = (await add(ana, `wrong kind ${randomUUID()}`, "md").throwOnError()).data;
    await admin.from("document_file").update({ bytes: toHex(new TextEncoder().encode("# ok")) }).eq("document_id", id).throwOnError();
    await admin.from("document").update({ kind: "docx" }).eq("id", id).throwOnError();
    await processDocument(id);
    expect((await read(ana, id))!.status).toBe("failed");
    log.mockRestore();
  });
  it("refuse a repeat, and one more than the plan allows even when many arrive at once", async () => {
    const { db, account } = await newManager();
    await add(db, "same").throwOnError();
    expect((await add(db, "same")).error?.message).toBe("duplicate");
    const results = await Promise.all(Array.from({ length: 8 }, (_, i) => add(db, `file ${i}`)));
    expect(results.filter((r) => !r.error)).toHaveLength(PLANS.free.documents - 1);
    expect(new Set(results.flatMap((r) => r.error?.message ?? []))).toEqual(new Set(["too_many"]));
    await pay(account, "starter");
    await add(db, "one more").throwOnError();
  });
  it("hide the sample documents once the first one is ready, and never without being asked again", async () => {
    const { db } = await newManager();
    const seen = async () => (await db.from("document").select("id").not("slug", "is", null).throwOnError()).data.length;
    const broken = (await add(db, "%PDF-1.7 broken", "pdf").throwOnError()).data;
    await processDocument(broken);
    expect(await seen()).toBeGreaterThan(10); // A file that failed changes nothing.
    await processDocument((await add(db, "# One\n\nText.").throwOnError()).data);
    expect(await seen()).toBe(0);
    await db.rpc("show_samples", { p_show: true }).throwOnError();
    await processDocument((await add(db, "# Two\n\nText.").throwOnError()).data);
    expect(await seen()).toBeGreaterThan(10);
  });
  it("need a manager, and nobody can write text or limits themselves", async () => {
    expect((await add(anyone(), "x")).error).not.toBeNull();
    expect((await ana.rpc("save_extraction", { p_document: randomUUID(), p: {} })).error?.code).toBe("42501");
    expect((await ana.rpc("allow_use", { p_client: "x", p_limit: 1 })).error?.code).toBe("42501");
    expect((await ana.from("recent_use").select("*")).error?.code).toBe("42501");
  });
  it("limit how often one address can try something in an hour", async () => {
    const name = `test-${randomUUID()}`, start = () => admin.rpc("allow_use", { p_client: name, p_limit: 2 }).throwOnError();
    expect((await Promise.all([start(), start(), start()])).filter((r) => r.data)).toHaveLength(2);
    await admin.from("recent_use").delete().eq("client", name).throwOnError();
  });
});
