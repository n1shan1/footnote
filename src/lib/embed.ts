// Turns text into 384 numbers that represent its meaning, with a model on NVIDIA NIM or the one in supabase/functions/embed.
import { setTimeout as wait } from "node:timers/promises";
import { AiError } from "./ai-error.ts";
import { nim } from "./nim.ts";

/** Must match the size of passage_meaning.embedding. */
export const SIZE = 384;

export const EMBED_PROVIDERS = ["nim", "supabase"] as const;
export type EmbedProvider = (typeof EMBED_PROVIDERS)[number];

export function embedProvider(): EmbedProvider {
  const name = (process.env.EMBED_PROVIDER || "supabase") as EmbedProvider;
  if (!EMBED_PROVIDERS.includes(name)) throw new Error(`Unknown EMBED_PROVIDER "${name}". Use one of: ${EMBED_PROVIDERS.join(", ")}.`);
  return name;
}

/** Stored with the numbers. Numbers from two models can't be compared. */
export const embedModel = (provider = embedProvider()) =>
  provider === "nim" ? process.env.NVIDIA_EMBED_MODEL || "nvidia/nemotron-3.5-embed-8b" : "gte-small";

interface Options {
  /** NVIDIA's model reads a question differently from a passage. Mixing them up makes search worse. */
  as: "passage" | "query";
  /** Covers each batch, including its retries. */
  timeoutMs?: number;
  provider?: EmbedProvider;
}

export async function embed(texts: string[], { as, timeoutMs = 40_000, provider = embedProvider() }: Options): Promise<string[]> {
  const [size, send] = provider === "nim" ? [32, withNim] as const : [4, withSupabase] as const; // Supabase allows a function 2 seconds of processor time.
  const all: string[] = [];
  for (let i = 0; i < texts.length; i += size) {
    const batch = texts.slice(i, i + size);
    const embeddings = await send(batch, as, AbortSignal.timeout(timeoutMs));
    if (embeddings?.length !== batch.length) throw new AiError("Embedding returned the wrong number of results.", "down");
    const wrong = embeddings.find((e) => e.length !== SIZE);
    if (wrong) throw new AiError(`${embedModel(provider)} returned ${wrong.length} numbers for a text, not ${SIZE}.`, "model");
    all.push(...embeddings.map((e) => JSON.stringify(e)));
  }
  return all;
}

async function withNim(input: string[], as: Options["as"], signal: AbortSignal): Promise<number[][] | undefined> {
  const reply = await nim("embeddings", { model: embedModel("nim"), input, input_type: as, dimensions: SIZE, encoding_format: "float", truncate: "END" }, signal) as { data?: { index: number; embedding: number[] }[] };
  return reply.data?.toSorted((a, b) => a.index - b.index).map((d) => d.embedding);
}

// Supabase reuses a worker until its 2 seconds are spent, then stops it. The request it was serving gets one of these, or
// a reply that breaks off. A new worker answers the next request. Anything else, or a third failure in a row, is a real problem.
const WORKER_STOPPED = [500, 503, 546];
const RETRY_AFTER_MS = [250, 500];

async function withSupabase(texts: string[], _as: Options["as"], signal: AbortSignal): Promise<number[][] | undefined> {
  const { SUPABASE_URL, EMBED_KEY } = process.env;
  if (!SUPABASE_URL || !EMBED_KEY) throw new Error("Set SUPABASE_URL and EMBED_KEY. See .env.example.");
  for (let attempt = 0; ; attempt++) {
    let problem: AiError;
    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/embed`, {
        method: "POST", headers: { "x-embed-key": EMBED_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ texts }), signal,
      });
      if (response.ok) return ((await response.json()) as { embeddings: number[][] }).embeddings;
      await response.body?.cancel();
      problem = new AiError(`Embedding failed with status ${response.status}`, response.status === 401 ? "key" : "down");
      if (!WORKER_STOPPED.includes(response.status)) throw problem;
    } catch (error) {
      if (error instanceof AiError) throw error;
      problem = new AiError(`Embedding failed: ${error instanceof Error ? error.message : error}`, signal.aborted ? "slow" : "down", { cause: error });
    }
    if (signal.aborted || attempt >= RETRY_AFTER_MS.length) throw problem;
    await wait(RETRY_AFTER_MS[attempt], undefined, { signal }).catch((error) => { throw new AiError(`Embedding failed: ${error.message}`, "slow", { cause: error }); });
  }
}
