import { createClient } from "@supabase/supabase-js";
import { indexPassages } from "../src/lib/index-passages.ts";

/** The tests search with the free model inside Supabase. If you loaded the samples with NVIDIA's, this adds the free one's numbers beside them. */
export default async function indexSamples() {
  process.loadEnvFile(".env.local");
  await indexPassages(createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } }), "supabase");
}
