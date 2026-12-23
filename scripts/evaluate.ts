// Asks the real model the 10 questions the documents don't answer and the 40 they do. This costs money.
// Run: npm run evaluate -- --yes
import { createClient } from "@supabase/supabase-js";
import { answerInput, answerSchema, checkAnswer, INSTRUCTIONS, type Source } from "../src/lib/answer.ts";
import { embed } from "../src/lib/embed.ts";
import { claudeProvider } from "../src/lib/model/claude.ts";
import { ModelError } from "../src/lib/model/types.ts";
import { questions, unanswerable } from "../tests/questions.ts";

const MAX_DOLLARS = 2;
if (!process.argv.includes("--yes")) {
  console.log(`This sends 50 questions to Claude and stops at about $${MAX_DOLLARS}. To go ahead: npm run evaluate -- --yes`);
  process.exit(1);
}
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
const provider = claudeProvider();
const all = [...unanswerable.map((ask) => ({ ask, text: null })), ...questions];
const vectors = await embed(all.map((q) => q.ask));
let spent = 0;
const count = { invented: 0, right: 0, elsewhere: 0, refused: 0, rejected: 0 };

for (let i = 0; i < all.length; i += 5) {
  if (spent > MAX_DOLLARS * 1e6) throw new Error("Stopped at the spending limit.");
  await Promise.all(all.slice(i, i + 5).map(async ({ ask, text }, n) => {
    const { data } = await db.rpc("search_passages", { p_query: ask, p_embedding: vectors[i + n] }).throwOnError();
    const sources: Source[] = data.map((p: Record<string, never>) => ({ title: p.title, section: p.section, outOfDate: p.out_of_date, first: p.first_block, last: p.last_block, body: p.body }));
    let result: string;
    try {
      const { output, costMicros } = await provider.answer({ instructions: INSTRUCTIONS, input: answerInput(ask, sources), schema: answerSchema, question: ask, sources });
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
console.log(count, `$${(spent / 1e6).toFixed(2)}`);
console.log(count.invented ? "FAILED: an unanswerable question got an answer. Read it above." : "Passed: no unanswerable question got an answer.");
