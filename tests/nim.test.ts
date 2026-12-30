import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { answerSchema } from "@/lib/answer";
import { dataUse } from "@/lib/data-use";
import { nim } from "@/lib/nim";
import { nimProvider } from "@/lib/model/nim";

/** Gives these replies in order, then keeps giving the last one. */
function replies(...list: (() => Response)[]) {
  const fetch = vi.fn(async (_url: string, init: RequestInit) => {
    init.signal?.throwIfAborted();
    return (list.length > 1 ? list.shift()! : list[0])();
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}
const fails = (status: number, body: unknown = {}, headers = {}) => () => Response.json(body, { status, headers });
const send = (ms = 40_000) => nim("embeddings", { model: "some/model", input: ["secret text"] }, AbortSignal.timeout(ms));

beforeEach(() => {
  vi.stubEnv("NVIDIA_API_KEY", "nvapi-test");
  for (const name of ["NVIDIA_BASE_URL", "NVIDIA_CHAT_MODEL"]) vi.stubEnv(name, "");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
vi.mock("node:timers/promises", () => ({ setTimeout: vi.fn(async (_ms: number, _value: unknown, options?: { signal?: AbortSignal }) => { options?.signal?.throwIfAborted(); }) }));

describe("a request to NVIDIA", () => {
  it.each([[401, "key"], [402, "key"], [403, "key"], [404, "model"], [410, "model"], [202, "slow"], [400, "down"], [422, "down"]])("explains status %i as %s without trying again", async (status, trouble) => {
    const fetch = replies(fails(status));
    await expect(send()).rejects.toMatchObject({ trouble });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it.each([[429, "busy"], [500, "down"], [503, "down"]])("tries status %i twice more, then explains it as %s", async (status, trouble) => {
    const fetch = replies(fails(status));
    await expect(send()).rejects.toMatchObject({ trouble });
    expect(fetch).toHaveBeenCalledTimes(3);
  });
  it("recovers when a later try works", async () => {
    replies(fails(429), fails(503), fails(200, { ok: 1 }));
    expect(await send()).toEqual({ ok: 1 });
  });
  it("waits as long as it's asked to, unless that's too long for someone looking at the page", async () => {
    const { setTimeout: wait } = await import("node:timers/promises");
    vi.mocked(wait).mockClear();
    replies(fails(429, {}, { "retry-after": "7" }), fails(200));
    await send();
    expect(vi.mocked(wait).mock.calls[0][0]).toBe(7000);
    const fetch = replies(fails(429, {}, { "retry-after": "60" }));
    await expect(send()).rejects.toMatchObject({ trouble: "busy" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("says when there was no reply in time, or no connection", async () => {
    vi.stubGlobal("fetch", vi.fn((_url: string, { signal }: RequestInit) => new Promise((_, reject) => signal!.addEventListener("abort", () => reject(signal!.reason)))));
    await expect(send(20)).rejects.toMatchObject({ trouble: "slow" });
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fetch failed"); }));
    await expect(send()).rejects.toMatchObject({ trouble: "down" });
  });
  it("keeps the key, the account and the text that was sent out of its messages", async () => {
    for (const body of [{ detail: [{ input: "secret text" }] }, { error: { message: "no such thing" } }, { detail: "Authorization failed" }, { detail: "Function '1': Not found for account 'my-account'" }]) {
      replies(fails(422, body));
      const { message } = await send().then(() => { throw new Error("It worked."); }, (e: Error) => e);
      expect(message).not.toMatch(/nvapi|secret text|my-account/);
    }
  });
  it("can go to a NIM of your own, which may not need a key", async () => {
    vi.stubEnv("NVIDIA_BASE_URL", "http://nim.test:8000/v1/");
    vi.stubEnv("NVIDIA_API_KEY", "");
    const fetch = replies(fails(200));
    await send();
    expect(fetch.mock.calls[0][0]).toBe("http://nim.test:8000/v1/embeddings");
    expect(fetch.mock.calls[0][1].headers).not.toHaveProperty("Authorization");
  });
});

describe("an answer from NVIDIA", () => {
  const request = { instructions: "rules", input: "text", schema: answerSchema, question: "q", sources: [] };
  const says = (content: string | null, finish_reason = "stop") => fails(200, { choices: [{ finish_reason, message: { content } }] });

  it("asks for the schema and costs nothing", async () => {
    const fetch = replies(says(`{"claims":[]}`));
    expect(await nimProvider().answer(request)).toEqual({ output: { claims: [] }, costMicros: 0 });
    const body = JSON.parse(fetch.mock.calls[0][1].body as string);
    expect(body).toMatchObject({ model: "nvidia/nemotron-3.5-lightning-30b-a3b", stream: false, messages: [{ role: "system" }, { role: "user", content: "text" }] });
    expect(body.temperature).toBeGreaterThan(0);
    expect(body.response_format).toMatchObject({ type: "json_schema", json_schema: { schema: answerSchema } });
    expect(body.messages[0].content).toContain(JSON.stringify(answerSchema));
  });
  it("is read from a code block too", async () => {
    replies(says("```json\n{\"claims\":[]}\n```"));
    expect((await nimProvider().answer(request)).output).toEqual({ claims: [] });
  });
  it.each([["cut short", `{"claims":[]}`, "length"], ["not JSON", "Yes, you can.", "stop"], ["empty", null, "stop"]])("isn't used when it's %s", async (_, content, finish) => {
    replies(says(content, finish));
    await expect(nimProvider().answer(request)).rejects.toMatchObject({ trouble: "down", costMicros: 0 });
  });
  it("passes on what went wrong", async () => {
    replies(fails(404));
    await expect(nimProvider().answer(request)).rejects.toMatchObject({ trouble: "model", costMicros: 0 });
  });
});

describe("the note about where text goes", () => {
  it.each([
    ["nim", "nim", "", /uploads and your questions to NVIDIA.*passages to NVIDIA.*improve its products/],
    ["supabase", "nim", "", /^To write an answer.*to NVIDIA\. NVIDIA may/],
    ["supabase", "claude", "", /^To write an answer.*to Anthropic\.$/],
    ["supabase", "scripted", "", /isn’t sent to an AI company/],
    ["nim", "nim", "http://nim.test/v1", /isn’t sent to an AI company/],
  ])("is right for %s and %s %s", (reader, writer, own, note) => {
    vi.stubEnv("EMBED_PROVIDER", reader);
    vi.stubEnv("MODEL_PROVIDER", writer);
    vi.stubEnv("NVIDIA_BASE_URL", own);
    expect(dataUse()).toMatch(note);
  });
});
