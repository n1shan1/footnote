import type { SupabaseClient } from "@supabase/supabase-js";
import { embed, embedModel, type EmbedProvider } from "./embed.ts";
import { describe } from "./passages.ts";

/** Gives every passage that this model hasn't read its numbers. Leaves other models' numbers alone. Returns how many it added. */
export async function indexPassages(db: SupabaseClient, provider: EmbedProvider): Promise<number> {
  const model = embedModel(provider);
  for (let added = 0; ;) {
    const { data } = await db.rpc("passages_without", { p_model: model }).throwOnError();
    const passages = data as { id: number; title: string; section: string[]; body: string }[];
    if (!passages.length) return added;
    const embeddings = await embed(passages.map((p) => describe(p.title, p)), { as: "passage", provider });
    // A passage deleted in the meantime would make the whole batch fail, so run this again if that happens.
    await db.from("passage_meaning").upsert(passages.map((p, i) => ({ passage_id: p.id, model, embedding: embeddings[i] }))).throwOnError();
    added += passages.length;
  }
}
