// Asks the function in supabase/functions/embed for the meaning of each text, as 384 numbers.
const BATCH = 4; // Supabase allows a function 2 seconds of processor time.

export async function embed(texts: string[], timeoutMs = 40_000): Promise<string[]> {
  const { SUPABASE_URL, EMBED_KEY } = process.env;
  if (!SUPABASE_URL || !EMBED_KEY) throw new Error("Set SUPABASE_URL and EMBED_KEY. See .env.example.");
  const all: string[] = [];
  for (let i = 0; i < texts.length; i += BATCH) {
    const batch = texts.slice(i, i + BATCH);
    const response = await fetch(`${SUPABASE_URL}/functions/v1/embed`, {
      method: "POST", headers: { "x-embed-key": EMBED_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ texts: batch }), signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`Embedding failed with status ${response.status}`);
    const { embeddings } = (await response.json()) as { embeddings: number[][] };
    if (embeddings.length !== batch.length) throw new Error("Embedding returned the wrong number of results");
    all.push(...embeddings.map((e) => JSON.stringify(e)));
  }
  return all;
}
