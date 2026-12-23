import "server-only";
import { admin } from "./admin";
import { fromHex } from "./bytes";
import type { Json } from "./database.types";
import { extract } from "./extract/index.ts";
import { ExtractError, type FileKind } from "./extract/types.ts";

/** Reads a stored document and saves its text. Always leaves it ready or failed, unless the server stops. */
export async function processDocument(id: string) {
  const db = admin();
  try {
    const { data } = await db.from("document").select("kind, document_file(bytes)").eq("id", id).maybeSingle().throwOnError();
    if (!data?.document_file) return;
    const result = await extract(data.kind as FileKind, fromHex(data.document_file.bytes));
    await db.rpc("save_extraction", { p_document: id, p: result as unknown as Json }).throwOnError();
  } catch (error) {
    if (!(error instanceof ExtractError)) console.error("Extraction failed", id, error);
    const message = error instanceof ExtractError ? error.message : "Something went wrong while reading this file. Try again.";
    await db.from("document").update({ status: "failed", error: message }).eq("id", id);
  }
}
