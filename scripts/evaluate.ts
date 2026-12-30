// Asks the real model the 10 questions the documents don't answer and the 40 they do, and shows how good search is.
// It uses EMBED_PROVIDER and MODEL_PROVIDER, like the app. Run: npm run evaluate -- --yes
import "./explain.ts";
import { setTimeout as wait } from "node:timers/promises";
import { answerInput, answerSchema, checkAnswer, INSTRUCTIONS, type Source } from "../src/lib/answer.ts";
import { embed, embedModel } from "../src/lib/embed.ts";
import { claudeProvider } from "../src/lib/model/claude.ts";
import { nimProvider } from "../src/lib/model/nim.ts";
import { ModelError } from "../src/lib/model/types.ts";
import { join, newManager, removePeople } from "../tests/people.ts";
import { questions, unanswerable } from "../tests/questions.ts";

const MAX_DOLLARS = 2;
const AT_ONCE = 5;
// Time between the starts of two groups. NVIDIA doesn't publish its limit. Users report 40 requests a minute, and this makes 38.
const EVERY_MS = { claude: 0, nim: process.env.NVIDIA_BASE_URL ? 0 : 8000 };
const name = (process.env.MODEL_PROVIDER || "nim") as keyof typeof EVERY_MS;
if (!(name in EVERY_MS)) throw new Error("Set MODEL_PROVIDER to nim or claude.");
if (!process.argv.includes("--yes")) {
  console.log(name === "nim" ? "This sends 50 questions to NVIDIA and uses your key's allowance." : `This sends 50 questions to Claude and stops at about $${MAX_DOLLARS}.`, "To go ahead: npm run evaluate -- --yes");
  process.exit(1);
}
// Asks as staff at a new company, which still sees the sample documents. One of the answers is in a document for managers.
const { db } = await join(await newManager("Evaluation"));
const provider = { nim: nimProvider, claude: claudeProvider }[name]();
const all = [...unanswerable.map((ask) => ({ ask, slug: "", text: null })), ...questions];
const vectors = await embed(all.map((q) => q.ask), { as: "query" });
const { data: documents } = await db.from("document").select("id, slug").throwOnError();
const slugs = new Map(documents.map((d) => [d.id, d.slug]));
const find = async (i: number, words = true, meaning = true) =>
  (await db.rpc("search_passages", { p_query: words ? all[i].ask : "", p_embedding: meaning ? vectors[i] : undefined, p_model: embedModel() }).throwOnError()).data;

console.log(`Search, with ${embedModel()}`);
for (const [label, words, meaning] of [["words", true, false], ["meaning", false, true], ["both", true, true]] as const) {
  const places = await Promise.all(all.map(async ({ slug, text }, i) => text === null ? -1 : (await find(i, words, meaning)).findIndex((p) => slugs.get(p.document_id) === slug && (p.body as string).includes(text)) + 1));
  const count = (top: number) => places.filter((place) => place > 0 && place <= top).length;
  console.log(`  ${label}: first ${count(1)}, top five ${count(5)} of ${questions.length}`);
}

let spent = 0, next = performance.now();
const times: number[] = [];
const count = { invented: 0, right: 0, elsewhere: 0, refused: 0, rejected: 0 };
for (let i = 0; i < all.length; i += AT_ONCE) {
  if (spent > MAX_DOLLARS * 1e6) throw new Error("Stopped at the spending limit.");
  await wait(Math.max(0, next - performance.now()));
  next = performance.now() + EVERY_MS[name];
  await Promise.all(all.slice(i, i + AT_ONCE).map(async ({ ask, text }, n) => {
    const sources: Source[] = (await find(i + n)).map((p) => ({ title: p.title, section: p.section, outOfDate: p.out_of_date, first: p.first_block, last: p.last_block, body: p.body }));
    const start = performance.now();
    let result: string;
    try {
      const { output, costMicros } = await provider.answer({ instructions: INSTRUCTIONS, input: answerInput(ask, sources), schema: answerSchema, question: ask, sources });
      times.push(performance.now() - start);
      spent += costMicros;
      const claims = checkAnswer(output, ask, sources);
      const kind = text === null ? (claims.length ? "invented" : "right") : !claims.length ? "refused" : claims.some((c) => sources[c.source].body.includes(text)) ? "right" : "elsewhere";
      count[kind]++;
      result = `${kind}: ${claims.map((c) => c.text).join(" ") || "(couldn't find that)"}`;
    } catch (error) {
      spent += (error instanceof ModelError && error.costMicros) || 0;
      count.rejected++;
      result = `rejected: ${error instanceof Error ? error.message : error}`;
    }
    console.log(`${ask}\n   ${result}`);
  }));
}
await removePeople();
times.sort((a, b) => a - b);
const seconds = (share: number) => ((times[Math.ceil(times.length * share) - 1] ?? 0) / 1000).toFixed(1);
console.log(count, `$${(spent / 1e6).toFixed(2)}`, `Half of the replies took up to ${seconds(0.5)} s, nine in ten up to ${seconds(0.9)} s.`);
console.log(count.invented ? "FAILED: an unanswerable question got an answer. Read it above." : "Passed: no unanswerable question got an answer.");
