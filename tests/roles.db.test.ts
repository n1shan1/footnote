import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { toHex } from "@/lib/bytes";
import { embed, embedModel } from "@/lib/embed";
import { processDocument } from "@/lib/process";
import { admin as adminClient, anyone, join, newManager, newPerson, removePeople, type Db } from "./people";

// Step 4's "Done when": staff cannot retrieve manager documents. Accounts add: nobody outside the company can retrieve anything.
const admin = adminClient();
const upload = (db: Db, text: string, audience?: string) =>
  db.rpc("add_document", { p_filename: "own.md", p_kind: "md", p_sha256: randomUUID(), p_bytes: toHex(new TextEncoder().encode(text)), p_audience: audience });

/** Everything a person can get about a document, by every route the database offers. */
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
let boss: Awaited<ReturnType<typeof newManager>>, staff: Db, outsider: Db, manager: Db;
beforeAll(async () => {
  guide = (await admin.from("document").select("id").eq("slug", "manager-guide").single().throwOnError()).data.id;
  [vector] = await embed(["What is the starting hourly wage for a technician?"], { as: "query" });
  boss = await newManager();
  manager = boss.db;
  [staff, outsider] = await Promise.all([join(boss).then((p) => p.db), newManager("Someone Else").then((p) => p.db)]);
}, 60_000);
afterAll(removePeople);

const NONE = Array(10).fill(false), ALL = Array(10).fill(true);
/** Signed-out visitors get an error instead of an empty list. */
const reachSignedOut = async (id: string) => {
  const db = anyone();
  const replies = await Promise.all([
    db.from("document").select("id").eq("id", id), db.from("document_file").select("bytes").eq("document_id", id), db.from("block").select("text").eq("document_id", id),
    db.from("passage").select("body").eq("document_id", id), db.from("passage_meaning").select("model").limit(1), db.rpc("search_passages", { p_query: "wage" }),
  ]);
  return replies.map((r) => r.error?.code);
};

describe("a manager document", () => {
  it("can be reached by a manager through every route", async () => {
    expect(await reach(manager, guide, "wage", vector)).toEqual(ALL);
  });
  it("can't be reached through any route by staff, someone without a company, or someone signed out", async () => {
    for (const db of [staff, (await newPerson()).db]) expect(await reach(db, guide, "wage", vector)).toEqual(NONE);
    expect(await reachSignedOut(guide)).toEqual(Array(6).fill("42501"));
  });
  it("is out of reach again as soon as a manager becomes staff", async () => {
    const other = await join(boss, "manager");
    expect(await reach(other.db, guide, "wage", vector)).toEqual(ALL);
    await admin.from("member").update({ role: "staff" }).eq("user_id", other.id).throwOnError();
    expect(await reach(other.db, guide, "wage", vector)).toEqual(NONE);
    await admin.from("member").delete().eq("user_id", other.id).throwOnError();
  });
});

describe("roles", () => {
  it("can't be written by the person they belong to", async () => {
    const person = await newPerson();
    expect((await person.db.from("member").insert({ user_id: person.id, account_id: boss.account, role: "manager" })).error?.code).toBe("42501");
    expect((await staff.from("member").update({ role: "manager" }).eq("account_id", boss.account)).error?.code).toBe("42501");
    expect((await staff.rpc("my_role").throwOnError()).data).toBe("staff");
  });
  it("apply to the company's own documents, and nobody outside reaches any of them", async () => {
    expect((await upload(staff, "# Secret")).error?.message).toBe("not_allowed");
    const [open, secret] = await Promise.all([
      upload(manager, "# Yard\n\nThe heron lives by the gate.").throwOnError().then((r) => r.data),
      upload(manager, "# Bonus plan\n\nThe zebra bonus is paid in June.", "manager").throwOnError().then((r) => r.data),
    ]);
    await processDocument(open);
    await processDocument(secret);
    const [own, other] = await embed(["zebra bonus", "heron"], { as: "query" });
    expect(await reach(manager, secret, "zebra", own)).toEqual(ALL);
    expect(await reach(staff, secret, "zebra", own)).toEqual(NONE);
    expect(await reach(staff, open, "heron", other)).toEqual(ALL);
    for (const [id, word, vector] of [[open, "heron", other], [secret, "zebra", own]]) {
      expect(await reach(outsider, id, word, vector)).toEqual(NONE);
      expect(await reachSignedOut(id)).toEqual(Array(6).fill("42501"));
      await outsider.rpc("delete_document", { p_id: id }).throwOnError();
      await staff.rpc("delete_document", { p_id: id }).throwOnError();
    }
    expect((await admin.from("document").select("id").in("id", [open, secret]).throwOnError()).data).toHaveLength(2);
  });
});

describe("unanswered questions", () => {
  it("come from anyone in the company, are counted once each, and only its managers see them", async () => {
    for (const [db, q] of [[staff, "Do we test for drugs?"], [manager, "do we TEST for drugs?"]] as const) await db.rpc("log_unanswered", { p_question: q }).throwOnError();
    const list = async (d: Db) => (await d.from("unanswered").select("*").throwOnError()).data;
    expect(await list(staff)).toEqual([]);
    expect(await list(outsider)).toEqual([]);
    const [row, ...others] = await list(manager);
    expect([row.times, others.length]).toEqual([2, 0]);
    for (const db of [staff, outsider]) await db.rpc("dismiss_unanswered", { p_id: row.id }).throwOnError();
    expect(await list(manager)).toHaveLength(1);
    await manager.rpc("dismiss_unanswered", { p_id: row.id }).throwOnError();
    expect(await list(manager)).toEqual([]);
  });
});
