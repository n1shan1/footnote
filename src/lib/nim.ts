// Sends one request to NVIDIA NIM. The key stays on the server: nothing here runs in a browser.
// Reference: https://docs.api.nvidia.com/nim/reference
import { setTimeout as wait } from "node:timers/promises";
import { AiError } from "./ai-error.ts";

const HOSTED = "https://integrate.api.nvidia.com/v1";

// Worth another try: too many requests, or a fault on their side.
const PASSING = [429, 500, 502, 503, 504];
const RETRY_AFTER_MS = [1000, 3000];
const LONGEST_WAIT_MS = 10_000;

/** Gives the reply's JSON, or throws an AiError. `signal` covers every try and the waits between them. */
export async function nim(path: "embeddings" | "chat/completions", body: { model: string } & Record<string, unknown>, signal: AbortSignal): Promise<unknown> {
  const { NVIDIA_API_KEY: key, NVIDIA_BASE_URL: own } = process.env;
  // A NIM you host yourself may not need a key.
  if (!key && !own) throw new AiError("NVIDIA_API_KEY is empty. See .env.example.", "key");
  const send = () => fetch(`${(own || HOSTED).replace(/\/+$/, "")}/${path}`, {
    method: "POST", signal, body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", Accept: "application/json", ...(key && { Authorization: `Bearer ${key}` }) },
  });
  let status = 0;
  try {
    let response = await send();
    for (const delay of RETRY_AFTER_MS) {
      status = response.status;
      if (!PASSING.includes(status)) break;
      const pause = Number(response.headers.get("retry-after")) * 1000 || delay;
      if (pause > LONGEST_WAIT_MS) break;
      await response.body?.cancel();
      await wait(pause, undefined, { signal });
      response = await send();
    }
    status = response.status;
    if (status === 200) return await response.json();
    throw problem(status, body.model, await reason(response));
  } catch (error) {
    if (error instanceof AiError) throw error;
    if (signal.aborted) throw status === 429 ? problem(429, body.model, "") : new AiError("NVIDIA didn't reply in time.", "slow", { cause: error });
    throw new AiError(`NVIDIA couldn't be reached: ${error instanceof Error ? error.message : error}`, "down", { cause: error });
  }
}

function problem(status: number, model: string, detail: string): AiError {
  const end = `(status ${status}${detail && `: ${detail}`})`;
  // The hosted service answers 403 to a wrong key, and 401 or 402 are its other ways to say no.
  if ([401, 402, 403].includes(status)) return new AiError(`NVIDIA refused the key ${end}. Check NVIDIA_API_KEY.`, "key");
  if ([404, 410].includes(status)) return new AiError(`NVIDIA doesn't offer the model ${model} at this address ${end}.`, "model");
  if (status === 429) return new AiError(`NVIDIA's request limit is reached ${end}.`, "busy");
  if (status === 202) return new AiError(`NVIDIA put the request in a queue ${end}.`, "slow");
  return new AiError(`NVIDIA couldn't handle the request ${end}.`, "down");
}

/** The service's own short explanation, without your account's id. A list of faults is left out, because it can repeat the text that was sent. */
async function reason(response: Response): Promise<string> {
  const body = await response.json().catch(() => null) as { detail?: unknown; error?: { message?: unknown } } | null;
  const text = body?.error?.message ?? body?.detail;
  return typeof text === "string" ? text.replace(/account '[^']*'/g, "this account").slice(0, 200) : "";
}
