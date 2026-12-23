// Asks the function in supabase/functions/embed for the meaning of each text, as 384 numbers.
import { setTimeout as wait } from "node:timers/promises";

const BATCH = 4; // Supabase allows a function 2 seconds of processor time.

// Supabase reuses a worker until those 2 seconds are spent, then stops it, and the request it was serving gets one of
// these. A new worker answers the next request. Anything else, or a third failure in a row, is a real problem.
const WORKER_STOPPED = [500, 503, 546];
const RETRY_AFTER_MS = [250, 500];

async function send(url: string, init: RequestInit & { signal: AbortSignal }) {
  for (const delay of RETRY_AFTER_MS) {
    const response = await fetch(url, init);
    if (!WORKER_STOPPED.includes(response.status)) return response;
    await response.body?.cancel();
    await wait(delay, undefined, { signal: init.signal });
  }
  return fetch(url, init);
}

/** `timeoutMs` covers each batch, including its retries. */
export async function embed(texts: string[], timeoutMs = 40_000): Promise<string[]> {
  const { SUPABASE_URL, EMBED_KEY } = process.env;
  if (!SUPABASE_URL || !EMBED_KEY) throw new Error("Set SUPABASE_URL and EMBED_KEY. See .env.example.");
  const all: string[] = [];
  for (let i = 0; i < texts.length; i += BATCH) {
    const batch = texts.slice(i, i + BATCH);
    const response = await send(`${SUPABASE_URL}/functions/v1/embed`, {
      method: "POST", headers: { "x-embed-key": EMBED_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ texts: batch }), signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`Embedding failed with status ${response.status}`);
    const { embeddings } = (await response.json()) as { embeddings: number[][] };
    if (embeddings.length !== batch.length) throw new Error("Embedding returned the wrong number of results");
    all.push(...embeddings.map((e) => JSON.stringify(e)));
  }
  return all;
}
