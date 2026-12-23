import { createHash } from "node:crypto";
import { after } from "next/server";
import { admin } from "@/lib/admin";
import { toHex } from "@/lib/bytes";
import { env, limit } from "@/lib/env";
import { detectKind } from "@/lib/extract/index.ts";
import { ExtractError, MAX_FILE_BYTES } from "@/lib/extract/types.ts";
import { processDocument } from "@/lib/process";
import { session } from "@/lib/session";
import { clientAddress } from "@/lib/visitor";

export const maxDuration = 60; // Seconds, including reading the file after the reply is sent.

const MESSAGES: Record<string, string> = {
  duplicate: "You've already uploaded this file.",
  too_many: "You can upload 10 files. Delete one to add another.",
  full: "The demo is full right now. Try again tomorrow, or explore the company documents.",
};
const refuse = (error: string, status = 400) => Response.json({ error }, { status });
const TOO_BIG = "This file is over 5 MB. Upload a smaller one.";

/** Takes one file. Replies once it is stored, then reads it. */
export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_FILE_BYTES + 10_000) return refuse(TOO_BIG, 413);
  const file = await request.formData().then((form) => form.get("file"), () => null);
  if (!(file instanceof File) || !file.size) return refuse("Choose a file that isn't empty.");
  if (file.size > MAX_FILE_BYTES) return refuse(TOO_BIG, 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  let kind;
  try {
    kind = detectKind(file.name, bytes);
  } catch (error) {
    if (error instanceof ExtractError) return refuse(error.message);
    throw error;
  }

  const db = await session();
  const { data } = await db.auth.getUser();
  if (!data.user) {
    // The first upload gives the visitor a private area, tied to a cookie.
    const client = createHash("sha256").update(env("SUPABASE_SECRET_KEY") + clientAddress(request.headers)).digest("hex");
    const { data: allowed } = await admin().rpc("allow_demo_start", { p_client: client, p_limit: limit("DEMO_START_LIMIT", 10) }).throwOnError();
    if (!allowed) return refuse("You've started several demos in the last hour. Try again later.", 429);
    const { error } = await db.auth.signInAnonymously();
    if (error) return refuse("The upload didn't work. Try again in a minute.", 503);
  }
  const { data: id, error } = await db.rpc("add_document", {
    p_filename: file.name.normalize().replace(/\p{Cc}/gu, "").slice(-200) || "Untitled", p_kind: kind, p_sha256: createHash("sha256").update(bytes).digest("hex"), p_bytes: toHex(bytes),
  });
  if (error) {
    if (!MESSAGES[error.message]) console.error("Upload failed", error.code, error.message);
    return refuse(MESSAGES[error.message] ?? "The upload didn't work. Try again in a minute.", MESSAGES[error.message] ? 409 : 500);
  }
  after(() => processDocument(id));
  return Response.json({ id }, { status: 201 });
}
