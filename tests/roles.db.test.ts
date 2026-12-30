import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { toHex } from "@/lib/bytes";
import type { Database } from "@/lib/database.types";
import { embed, embedModel } from "@/lib/embed";
import { processDocument } from "@/lib/process";

// Step 4's "Done when": staff cannot retrieve manager documents.
type Db = SupabaseClient<Database>;
const client = (key: string) => createClient<Database>(process.env.SUPABASE_URL!, process.env[key]!, { auth: { persistSession: false } });
const admin = client("SUPABASE_SECRET_KEY");
const userIds: string[] = [];

async function visitor(role?: "staff" | "manager"): Promise<Db> {
  const db = client("SUPABASE_PUBLISHABLE_KEY");
  const { data, error } = await db.auth.signInAnonymously();
  if (error) throw error;
  userIds.push(data.user!.id);
  if (role) await db.rpc("choose_demo_role", { p_role: role }).throwOnError();
  return db;
}
const upload = (db: Db, text: string, audience?: string) =>
  db.rpc("add_document", { p_filename: "own.md", p_kind: "md", p_sha256: randomUUID(), p_bytes: toHex(new TextEncoder().encode(text)), p_audience: audience });

/** Everything a visitor can get about a document, by every route the database offers. */
async function reach(db: Db, id: string, words: string, vector: string) {
  const passages = (await admin.from("passage").select("id").eq("document_id", id).throwOnError()).data.map((p) => p.id);
  const rows = await Promise.all([
    db.from("document").select("id").eq("id", id),
    db.from("document").select("id, document_file(bytes), block(text), passage(body)").eq("id", id),
    db.from("document_file").select("bytes").eq("document_id", id),
    db.from("block").select("text").eq("document_id", id),
    db.from("passage").select("body").eq("document_id", id),
    db.from("passage").select("body").textSearch("words", words),
    db.from("passage_meaning").select("embedding").in("passage_id", passages),
  ].map(async (query) => (await query.throwOnError()).data as unknown[]));
  const searches = await Promise.all([[words, undefined], ["", vector], [words, vector]].map(async ([q, v]) =>
    (await db.rpc("search_passages", { p_query: q!, p_embedding: v, p_limit: 20, p_model: embedModel() }).throwOnError()).data.filter((p) => p.document_id === id)));
  return [...rows, ...searches].map((r) => r.length > 0);
}

let guide: string;
let vector: string;
let staff: Db, manager: Db;
beforeAll(async () => {
  guide = (await admin.from("document").select("id").eq("slug", "manager-guide").single().throwOnError()).data.id;
  [vector] = await embed(["What is the starting hourly wage for a technician?"], { as: "query" });
  [staff, manager] = await Promise.all([visitor("staff"), visitor("manager")]);
}, 60_000);
afterAll(async () => { await Promise.all(userIds.map((id) => admin.auth.admin.deleteUser(id))); });

describe("a manager document", () => {
  it("can be reached by a manager through every route", async () => {
    expect(await reach(manager, guide, "wage", vector)).toEqual(Array(10).fill(true));
  });
  it("can't be reached through any route by staff, a visitor with no role, or someone signed out", async () => {
    for (const db of [staff, await visitor(), client("SUPABASE_PUBLISHABLE_KEY")]) expect(await reach(db, guide, "wage", vector)).toEqual(Array(10).fill(false));
  });
  it("is out of reach again as soon as a manager becomes staff", async () => {
    const db = await visitor("manager");
    expect(await reach(db, guide, "wage", vector)).toContain(true);
    await db.rpc("choose_demo_role", { p_role: "staff" }).throwOnError();
    expect(await reach(db, guide, "wage", vector)).not.toContain(true);
  });
});

describe("roles", () => {
  it("can't be given to a real account by that account, or written directly", async () => {
    const email = `${randomUUID()}@example.com`, password = randomUUID();
    const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    userIds.push(data.user!.id);
    const db = client("SUPABASE_PUBLISHABLE_KEY");
    expect((await db.auth.signInWithPassword({ email, password })).error).toBeNull();
    expect((await db.rpc("choose_demo_role", { p_role: "manager" })).error?.message).toBe("not_allowed");
    expect((await db.from("member").insert({ user_id: data.user!.id, role: "manager" })).error?.code).toBe("42501");
    expect((await db.rpc("my_role").throwOnError()).data).toBe("staff");
    await admin.from("member").insert({ user_id: data.user!.id, role: "manager" }).throwOnError();
    expect(await reach(db, guide, "wage", vector)).toContain(true);
  });
  it("apply to a visitor's own uploads", async () => {
    expect((await upload(staff, "# Secret", "manager")).error?.message).toBe("not_allowed");
    const db = await visitor("manager");
    const { data: id } = await upload(db, "# Bonus plan\n\nThe zebra bonus is paid in June.", "manager").throwOnError();
    await processDocument(id);
    const [own] = await embed(["zebra bonus"], { as: "query" });
    expect(await reach(db, id, "zebra", own)).toEqual(Array(10).fill(true));
    await db.rpc("choose_demo_role", { p_role: "staff" }).throwOnError();
    expect(await reach(db, id, "zebra", own)).toEqual(Array(10).fill(false));
    await db.rpc("delete_document", { p_id: id }).throwOnError();
    expect((await admin.from("document").select("id").eq("id", id).throwOnError()).data).toHaveLength(1);
  });
});

describe("unanswered questions", () => {
  it("are counted once each, and seen only by the manager they belong to", async () => {
    const db = await visitor("staff");
    for (const q of ["Do we test for drugs?", "do we TEST for drugs?"]) await db.rpc("log_unanswered", { p_question: q }).throwOnError();
    const list = async (d: Db) => (await d.from("unanswered").select("*").throwOnError()).data;
    expect(await list(db)).toEqual([]);
    await db.rpc("choose_demo_role", { p_role: "manager" }).throwOnError();
    const [row, ...others] = await list(db);
    expect([row.times, others.length]).toEqual([2, 0]);
    expect(await list(manager)).toEqual([]);
    await manager.rpc("dismiss_unanswered", { p_id: row.id }).throwOnError();
    expect(await list(db)).toHaveLength(1);
    await db.rpc("dismiss_unanswered", { p_id: row.id }).throwOnError();
    expect(await list(db)).toEqual([]);
  });
});
