// Adds what the model in EMBED_PROVIDER needs for search by meaning, to every document that is already stored.
// Run it after changing EMBED_PROVIDER or NVIDIA_EMBED_MODEL: npm run index
// Search keeps working meanwhile. To delete the numbers of all other models afterwards: npm run index -- --remove-others
import "./explain.ts";
import { createClient } from "@supabase/supabase-js";
import { embedModel, embedProvider } from "../src/lib/embed.ts";
import { indexPassages } from "../src/lib/index-passages.ts";

const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const model = embedModel();
console.log(`${model}: added ${await indexPassages(db, embedProvider())} passages`);
if (process.argv.includes("--remove-others")) {
  const { count } = await db.from("passage_meaning").delete({ count: "exact" }).neq("model", model).throwOnError();
  console.log(`Other models: removed ${count}`);
}
