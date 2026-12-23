import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { embed } from "@/lib/embed";

const ok = () => Response.json({ embeddings: [[1, 2]] });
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

beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", "http://embed.test");
  vi.stubEnv("EMBED_KEY", "x".repeat(24));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it.each([500, 503, 546])("sends the same texts again when the worker stops with %i", async (status) => {
  const fetch = replies(fails(status), ok);
  expect(await embed(["one"])).toEqual(["[1,2]"]);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[1]).toEqual(fetch.mock.calls[0]);
});
it("gives up after three failures in a row and says why", async () => {
  const fetch = replies(fails(503));
  await expect(embed(["one"])).rejects.toThrow("Embedding failed with status 503");
  expect(fetch).toHaveBeenCalledTimes(3);
});
it.each([400, 401, 404, 429, 504])("doesn't retry status %i", async (status) => {
  const fetch = replies(fails(status), ok);
  await expect(embed(["one"])).rejects.toThrow(`Embedding failed with status ${status}`);
  expect(fetch).toHaveBeenCalledTimes(1);
});
it("doesn't wait past the time limit to retry", async () => {
  const fetch = replies(fails(503), ok);
  await expect(embed(["one"], 50)).rejects.toThrow(/abort/i);
  expect(fetch).toHaveBeenCalledTimes(1);
});
