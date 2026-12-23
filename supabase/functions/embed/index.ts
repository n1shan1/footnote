// Turns text into numbers that represent its meaning, using the small model built into Supabase.
// Only the app's server may call it.
declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (request: Request) => Promise<Response>): void };
declare const Supabase: { ai: { Session: new (model: string) => { run(text: string, options: { mean_pool: boolean; normalize: boolean }): Promise<number[]> } } };

const model = new Supabase.ai.Session("gte-small");

Deno.serve(async (request) => {
  const key = Deno.env.get("EMBED_KEY");
  if (!key || request.headers.get("x-embed-key") !== key) return new Response("Not allowed", { status: 401 });
  const { texts } = (await request.json()) as { texts: unknown };
  if (!Array.isArray(texts) || texts.length > 16 || !texts.every((t) => typeof t === "string" && t.length <= 2000)) return new Response("Bad request", { status: 400 });
  const embeddings: number[][] = [];
  for (const text of texts) embeddings.push(await model.run(text, { mean_pool: true, normalize: true }));
  return Response.json({ embeddings });
});
