import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AiError } from "@/lib/ai-error";
import { embed, embedModel, SIZE } from "@/lib/embed";

const numbers = Array(SIZE).fill(0.5);
const ok = () => Response.json({ embeddings: [numbers] });
const fails = (status: number) => () => new Response("", { status });
/** Gives these replies in order, then keeps giving the last one. */
function replies(...list: (() => Response)[]) {
  const fetch = vi.fn(async (_url: string, init: RequestInit) => {
    init.signal?.throwIfAborted();
    return (list.length > 1 ? list.shift()! : list[0])();
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const builtIn = { as: "passage", provider: "supabase" } as const;
const nvidia = { as: "passage", provider: "nim" } as const;

beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", "http://embed.test");
  vi.stubEnv("EMBED_KEY", "x".repeat(24));
  vi.stubEnv("NVIDIA_API_KEY", "nvapi-test");
  vi.stubEnv("NVIDIA_BASE_URL", "");
  vi.stubEnv("NVIDIA_EMBED_MODEL", "");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it.each([500, 503, 546])("sends the same texts again when the worker stops with %i", async (status) => {
  const fetch = replies(fails(status), ok);
  expect(await embed(["one"], builtIn)).toEqual([JSON.stringify(numbers)]);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[1]).toEqual(fetch.mock.calls[0]);
});
it("sends the same texts again when the reply breaks off", async () => {
  const breaksOff = () => new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('{"embeddings":[[0.5')); c.error(new TypeError("terminated")); } }));
  const fetch = replies(breaksOff, ok);
  expect(await embed(["one"], builtIn)).toEqual([JSON.stringify(numbers)]);
  expect(fetch).toHaveBeenCalledTimes(2);
  replies(breaksOff);
  await expect(embed(["one"], builtIn)).rejects.toMatchObject({ trouble: "down", message: "Embedding failed: terminated" });
});
it("gives up after three failures in a row and says why", async () => {
  const fetch = replies(fails(503));
  await expect(embed(["one"], builtIn)).rejects.toThrow("Embedding failed with status 503");
  expect(fetch).toHaveBeenCalledTimes(3);
});
it.each([400, 401, 404, 429, 504])("doesn't retry status %i", async (status) => {
  const fetch = replies(fails(status), ok);
  await expect(embed(["one"], builtIn)).rejects.toThrow(`Embedding failed with status ${status}`);
  expect(fetch).toHaveBeenCalledTimes(1);
});
it("doesn't wait past the time limit to retry", async () => {
  const fetch = replies(fails(503), ok);
  await expect(embed(["one"], { ...builtIn, timeoutMs: 50 })).rejects.toThrow(/abort/i);
  expect(fetch).toHaveBeenCalledTimes(1);
});

describe("NVIDIA", () => {
  const body = (call: [string, RequestInit]) => JSON.parse(call[1].body as string);
  /** Replies like the real service, but in the wrong order. */
  const reversed = () => vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
    const { input } = JSON.parse(init.body as string) as { input: string[] };
    return Response.json({ data: input.map((text, index) => ({ index, embedding: [Number(text), ...numbers.slice(1)] })).reverse() });
  }));

  it("gets 32 texts at a time and keeps their order", async () => {
    reversed();
    const texts = Array.from({ length: 70 }, (_, i) => String(i));
    expect((await embed(texts, nvidia)).map((e) => String(JSON.parse(e)[0]))).toEqual(texts);
    const calls = vi.mocked(fetch).mock.calls as [string, RequestInit][];
    expect(calls.map((c) => body(c).input.length)).toEqual([32, 32, 6]);
    expect(calls[0][0]).toBe("https://integrate.api.nvidia.com/v1/embeddings");
    expect(calls[0][1].headers).toMatchObject({ Authorization: "Bearer nvapi-test" });
    expect(body(calls[0])).toMatchObject({ model: "nvidia/nemotron-3.5-embed-8b", input_type: "passage", dimensions: SIZE });
  });
  it("is told whether a text is a question", async () => {
    reversed();
    await embed(["1"], { ...nvidia, as: "query" });
    expect(body(vi.mocked(fetch).mock.calls[0] as [string, RequestInit]).input_type).toBe("query");
  });
  it("refuses numbers that don't fit the database", async () => {
    replies(() => Response.json({ data: [{ index: 0, embedding: [1, 2] }] }));
    await expect(embed(["one"], nvidia)).rejects.toMatchObject({ trouble: "model", message: expect.stringContaining("2 numbers") });
  });
  it("needs a key, and sends nothing without one", async () => {
    vi.stubEnv("NVIDIA_API_KEY", "");
    const fetch = replies(ok);
    await expect(embed(["one"], nvidia)).rejects.toBeInstanceOf(AiError);
    await expect(embed(["one"], nvidia)).rejects.toMatchObject({ trouble: "key" });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("has its own name in the database, so its numbers are never compared with another model's", () => {
    expect(embedModel("nim")).not.toBe(embedModel("supabase"));
    vi.stubEnv("NVIDIA_EMBED_MODEL", "nvidia/other");
    expect(embedModel("nim")).toBe("nvidia/other");
  });
});
