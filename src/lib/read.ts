import { embed, embedModel } from "./embed.ts";
import { extract } from "./extract/index.ts";
import type { FileKind } from "./extract/types.ts";
import { describe, toPassages } from "./passages.ts";

/** Everything save_extraction needs. Used for uploads and for the sample documents. */
export async function readDocument(kind: FileKind, bytes: Uint8Array, name: string) {
  const result = await extract(kind, bytes);
  const title = result.title ?? name;
  const passages = toPassages(result.blocks);
  const embeddings = await embed(passages.map((p) => describe(title, p)), { as: "passage" });
  return { ...result, title, model: embedModel(), passages: passages.map((p, i) => ({ ...p, embedding: embeddings[i] })) };
}
