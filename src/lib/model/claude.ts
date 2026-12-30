import Anthropic from "@anthropic-ai/sdk";
import type { Trouble } from "../ai-error.ts";
import { ModelError, type ModelProvider } from "./types.ts";

// US dollars per million tokens, input then output. An unlisted model is counted at the highest rate.
const PRICES: Record<string, [number, number]> = {
  "claude-opus-5-6": [4, 20],
  "claude-sonnet-5-6": [2, 10],
};
const HIGHEST: [number, number] = [10, 50];

export function claudeProvider(options: { model?: string; client?: Anthropic } = {}): ModelProvider {
  const model = options.model ?? (process.env.CLAUDE_MODEL || "claude-opus-5-6");
  // Finds credentials itself: ANTHROPIC_API_KEY or an `ant auth login` profile.
  const client = options.client ?? new Anthropic({ maxRetries: 1 });

  return {
    async answer({ instructions, input, schema }) {
      let response;
      try {
        response = await client.beta.messages.create({
          model,
          max_tokens: 4000,
          output_config: { effort: "medium", format: { type: "json_schema", schema } },
          // If a safety filter declines a harmless question, the API retries on a fallback model.
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          system: instructions,
          messages: [{ role: "user", content: input }],
        }, { timeout: 30_000, signal: AbortSignal.timeout(45_000) });
      } catch (error) {
        const [reason, trouble]: [string, Trouble] = error instanceof Anthropic.AuthenticationError ? ["Claude rejected the credentials. Check ANTHROPIC_API_KEY.", "key"]
          : error instanceof Anthropic.RateLimitError ? ["Claude rate limit or spending cap reached.", "busy"]
          : error instanceof Anthropic.NotFoundError ? [`Claude has no model ${model}.`, "model"]
          : [`Claude request failed: ${error instanceof Error ? error.message : error}`, error instanceof Anthropic.APIConnectionTimeoutError || error instanceof Anthropic.APIUserAbortError ? "slow" : "down"];
        // A request turned away with a 4xx status isn't billed. After a timeout or a dropped connection the cost is unknown.
        const refused = error instanceof Anthropic.APIError && error.status >= 400 && error.status < 500;
        throw new ModelError(reason, trouble, refused ? 0 : null, { cause: error });
      }
      const [inputPrice, outputPrice] = PRICES[response.model] ?? HIGHEST;
      const costMicros = Math.ceil(response.usage.input_tokens * inputPrice + response.usage.output_tokens * outputPrice);
      // Any other stop reason can leave the answer cut short or off the schema, so none of it is used.
      if (response.stop_reason !== "end_turn") throw new ModelError(`Claude stopped early: ${response.stop_reason}`, "down", costMicros);
      const text = response.content.findLast((block) => block.type === "text")?.text ?? "";
      try {
        return { output: JSON.parse(text), costMicros };
      } catch {
        throw new ModelError("Claude's answer was not valid JSON.", "down", costMicros);
      }
    },
  };
}
