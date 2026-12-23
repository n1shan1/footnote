import { createClient } from "@supabase/supabase-js";
import { embed } from "@/lib/embed";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

const KEEP_MS = 30_000; // A flood of checks can't become a flood of work.
let last: { at: number; result: Promise<{ documents: boolean; meaning: boolean }> } | undefined;

async function check() {
  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_PUBLISHABLE_KEY"), { auth: { persistSession: false } });
  const [documents, meaning] = await Promise.all([
    db.from("passage").select("id").limit(1).abortSignal(AbortSignal.timeout(8000)).then(({ data }) => !!data?.length),
    embed(["ready"], 8000).then(() => true, () => false),
  ]);
  return { documents, meaning };
}

/** For an uptime monitor. Without documents the app is down. Without meaning, search still works by keyword. */
export async function GET() {
  if (!last || Date.now() - last.at > KEEP_MS) last = { at: Date.now(), result: check() };
  const result = await last.result;
  return Response.json(result, { status: result.documents ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
