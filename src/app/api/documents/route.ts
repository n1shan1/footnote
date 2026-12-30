import { createHash } from "node:crypto";
import { after } from "next/server";
import { toHex } from "@/lib/bytes";
import { detectKind } from "@/lib/extract/index.ts";
import { ExtractError, MAX_FILE_BYTES } from "@/lib/extract/types.ts";
import { processDocument } from "@/lib/process";
import { session, whoIsHere } from "@/lib/session";

export const maxDuration = 60; // Seconds, including reading the file after the reply is sent.

const MESSAGES: Record<string, string> = {
  duplicate: "You've already uploaded this file.",
  too_many: "Your plan has no room for another document. Delete one, or choose a bigger plan.",
  not_allowed: "Only a manager can add documents.",
  full: "The app is out of storage right now. We can't take new documents until we add more.",
};
const refuse = (error: string, status = 400) => Response.json({ error }, { status });
const TOO_BIG = "This file is over 4 MB. Upload a smaller one.";

/** Takes one file. Replies once it is stored, then reads it. */
export async function POST(request: Request) {
  const me = await whoIsHere();
  if (!me) return refuse("You're signed out. Sign in, then upload the file again.", 401);
  if (!me.company?.manager) return refuse(MESSAGES.not_allowed, 403);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_FILE_BYTES + 10_000) return refuse(TOO_BIG, 413);
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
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

  const { data: id, error } = await (await session()).rpc("add_document", {
    p_filename: file.name.normalize().replace(/\p{Cc}/gu, "").slice(-200) || "Untitled", p_kind: kind, p_sha256: createHash("sha256").update(bytes).digest("hex"), p_bytes: toHex(bytes), p_audience: form?.get("audience") === "manager" ? "manager" : "staff",
  });
  if (error) {
    if (!MESSAGES[error.message]) console.error("Upload failed", error.code, error.message);
    return refuse(MESSAGES[error.message] ?? "The upload didn't work. Try again in a minute.", MESSAGES[error.message] ? 409 : 500);
  }
  after(() => processDocument(id));
  return Response.json({ id }, { status: 201 });
}
