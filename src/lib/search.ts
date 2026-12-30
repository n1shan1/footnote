import "server-only";
import { headers } from "next/headers";
import { admin } from "./admin";
import { embed, embedModel } from "./embed";
import { limit } from "./env";
import type { FileKind } from "./extract/types.ts";
import { session } from "./session";
import { clientKey } from "./visitor";

export const MAX_QUESTION = 300;

/** The five best passages the visitor is allowed to read. */
export async function search(question: string) {
  const { data: allowed } = await admin().rpc("allow_use", { p_client: `search ${clientKey(await headers())}`, p_limit: limit("SEARCH_LIMIT", 120) }).throwOnError();
  if (!allowed) return { limited: true as const };
  // Keywords still work if the model is slow or down.
  const embedding = await embed([question], { as: "query", timeoutMs: 6000 }).then(([e]) => e, (error) => {
    console.error("Search is using keywords only:", error instanceof Error ? error.message : error);
    return undefined;
  });
  const { data } = await (await session()).rpc("search_passages", { p_query: question, p_embedding: embedding, p_model: embedModel() }).throwOnError();
  return {
    limited: false as const, wordsOnly: data.every((p) => p.similarity === null), // Also true if this model hasn't read the documents yet.
    passages: data.map((p) => ({
      id: p.passage_id, documentId: p.document_id, title: p.title, kind: p.kind as FileKind, outOfDate: p.out_of_date,
      section: p.section, page: p.page as number | null, line: p.line as number | null, first: p.first_block, last: p.last_block, body: p.body,
    })),
  };
}
export type FoundPassage = Extract<Awaited<ReturnType<typeof search>>, { limited: false }>["passages"][number];
