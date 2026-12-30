import "server-only";
import { admin } from "./admin";
import { AiError, UPLOAD_TROUBLE } from "./ai-error.ts";
import { fromHex } from "./bytes";
import type { Json } from "./database.types";
import { ExtractError, type FileKind } from "./extract/types.ts";
import { readDocument } from "./read.ts";

/** Reads a stored document and saves its text. Always leaves it ready or failed, unless the server stops. */
export async function processDocument(id: string) {
  const db = admin();
  try {
    const { data } = await db.from("document").select("kind, filename, document_file(bytes)").eq("id", id).maybeSingle().throwOnError();
    if (!data?.document_file) return;
    const result = await readDocument(data.kind as FileKind, fromHex(data.document_file.bytes), data.filename);
    await db.rpc("save_extraction", { p_document: id, p: result as unknown as Json }).throwOnError();
  } catch (error) {
    if (!(error instanceof ExtractError)) console.error("Extraction failed", id, error instanceof AiError ? error.message : error);
    const message = error instanceof ExtractError ? error.message : error instanceof AiError ? UPLOAD_TROUBLE[error.trouble] : "Something went wrong while reading this file. Try again.";
    await db.from("document").update({ status: "failed", error: message }).eq("id", id);
  }
}
