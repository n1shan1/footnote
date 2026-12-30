import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { toHex } from "@/lib/bytes";
import type { Database } from "@/lib/database.types";
import { embed, embedModel } from "@/lib/embed";
import { processDocument } from "@/lib/process";
import { questions } from "./questions";

// Needs the local database with its samples: npm run db:start, then npm run samples:load
type Db = SupabaseClient<Database>;
const client = (key: string) => createClient<Database>(process.env.SUPABASE_URL!, process.env[key]!, { auth: { persistSession: false } });
const admin = client("SUPABASE_SECRET_KEY");
const anyone = client("SUPABASE_PUBLISHABLE_KEY");
const userIds: string[] = [];
const find = async (db: Db, query: string, embedding?: string, limit = 5) =>
  (await db.rpc("search_passages", { p_query: query, p_embedding: embedding, p_limit: limit, p_model: embedModel() }).throwOnError()).data;

async function visitor(text: string): Promise<{ db: Db; id: string }> {
  const db = client("SUPABASE_PUBLISHABLE_KEY");
  const { data, error } = await db.auth.signInAnonymously();
  if (error) throw error;
  userIds.push(data.user!.id);
  const { data: id } = await db.rpc("add_document", { p_filename: "own.md", p_kind: "md", p_sha256: randomUUID(), p_bytes: toHex(new TextEncoder().encode(text)) }).throwOnError();
  await processDocument(id);
  return { db, id };
}

let vectors: string[];
let slugs: Map<string, string>;
beforeAll(async () => {
  vectors = await embed(questions.map((q) => q.ask), { as: "query" });
  slugs = new Map((await anyone.from("document").select("id, slug").throwOnError()).data.map((d) => [d.id, d.slug!]));
}, 60_000);
afterAll(async () => { await Promise.all(userIds.map((id) => admin.auth.admin.deleteUser(id))); });

/** The place of the right passage for each question, or 0 if it isn't in the top five. */
const places = (mode: "words" | "meaning" | "both") => Promise.all(questions.map(async ({ ask, slug, text }, i) => {
  const found = await find(anyone, mode === "meaning" ? "" : ask, mode === "words" ? undefined : vectors[i]);
  return found.findIndex((p) => slugs.get(p.document_id) === slug && p.body.includes(text)) + 1;
}));

// Step 2's "Done when": the right passage is in the top five for at least 90% of 40 answerable questions.
it("finds the right passage in the top five for at least 36 of 40 questions", async () => {
  expect(questions).toHaveLength(40);
  const [words, meaning, both] = [await places("words"), await places("meaning"), await places("both")];
  const count = (list: number[], top: number) => list.filter((place) => place > 0 && place <= top).length;
  for (const [name, list] of Object.entries({ words, meaning, both })) console.log(`${name}: first ${count(list, 1)}, top three ${count(list, 3)}, top five ${count(list, 5)} of 40`);
  console.log("Missed:", questions.filter((_, i) => !both[i]).map((q) => q.ask));
  expect(count(both, 5)).toBeGreaterThanOrEqual(36);
}, 30_000);

describe("search", () => {
  it("puts the current policy first, and still finds the old one when asked for it", async () => {
    const asks = ["What happens to the deposit if a customer cancels?", "What was the cancellation fee in the 2024 refund policy?"];
    const [now, then] = await Promise.all((await embed(asks, { as: "query" })).map((vector, i) => find(anyone, asks[i], vector)));
    expect([slugs.get(now[0].document_id), now[0].out_of_date]).toEqual(["refunds-2026", false]);
    expect(then.find((p) => p.body.includes("cancellation fee of 15%"))).toMatchObject({ out_of_date: true });
  });
  it("gives every passage a source that holds the same words", async () => {
    const { data } = await anyone.from("passage").select("*").throwOnError();
    expect(data.length).toBeGreaterThan(60);
    for (const p of data) {
      const { data: blocks } = await anyone.from("block").select("*").eq("document_id", p.document_id).gte("position", p.first_block).lte("position", p.last_block).order("position").throwOnError();
      expect(blocks.map((b) => b.text).join("\n")).toBe(p.body);
      for (const b of blocks) expect([b.page, b.section]).toEqual([p.page, p.section]);
    }
  });
  it("never finds another visitor's upload, by keyword or by meaning", async () => {
    const ana = await visitor("# Pets\n\nThe parrot at the depot is named Marmalade.");
    const ben = await visitor("# Lunch\n\nSandwiches are in the fridge.");
    const [vector] = await embed(["The parrot at the depot is named Marmalade."], { as: "query" });
    expect((await find(ana.db, "Marmalade", vector))[0].document_id).toBe(ana.id);
    for (const db of [ben.db, anyone]) {
      const all = [...await find(db, "Marmalade", vector, 20), ...await find(db, "Marmalade parrot")];
      expect(all.map((p) => p.document_id)).not.toContain(ana.id);
      expect((await db.from("passage").select("id").eq("document_id", ana.id).throwOnError()).data).toEqual([]);
    }
  });
  it("never compares numbers from two models", async () => {
    const ask = "How windy is too windy to be on a roof?", [vector] = await embed([ask], { as: "query" });
    const other = (await anyone.rpc("search_passages", { p_query: ask, p_embedding: vector, p_model: "another/model" }).throwOnError()).data;
    expect(other).toEqual(await find(anyone, ask)); // Only the words count.
    expect(other.every((p) => p.similarity === null)).toBe(true);
    expect((await find(anyone, ask, vector)).every((p) => p.similarity !== null)).toBe(true);
  });
  it("copes with odd input", async () => {
    for (const odd of ["", "the of and", "' | & ! :* <-> \\", "a".repeat(5000)]) expect(await find(anyone, odd)).toEqual([]);
    expect(await find(anyone, "'ladder' | !roof")).not.toEqual([]);
  });
});
