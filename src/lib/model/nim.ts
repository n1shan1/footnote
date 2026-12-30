import { AiError } from "../ai-error.ts";
import { nim } from "../nim.ts";
import { ModelError, type ModelProvider } from "./types.ts";

interface Reply { choices?: { finish_reason?: string; message?: { content?: string | null } }[] }

/** A chat model on NVIDIA NIM. The hosted service counts requests, not dollars, so an answer costs 0. */
export function nimProvider(): ModelProvider {
  const model = process.env.NVIDIA_CHAT_MODEL || "nvidia/nemotron-3.5-lightning-30b-a3b";
  return {
    async answer({ instructions, input, schema }) {
      let reply;
      try {
        reply = await nim("chat/completions", {
          model,
          messages: [
            // Not every model on NIM enforces a schema, so the model is also told about it, and the app checks the result.
            { role: "system", content: `${instructions}\n\nReply with one JSON object that follows this JSON Schema, and nothing else:\n${JSON.stringify(schema)}` },
            { role: "user", content: input },
          ],
          response_format: { type: "json_schema", json_schema: { name: "answer", strict: true, schema } },
          // A short think first. Without it, Nemotron 3.5 Lightning answered 2 of 10 questions that the documents don't cover. With it, none.
          chat_template_kwargs: { enable_thinking: true }, reasoning_budget: 600,
          max_tokens: 2600, temperature: 0.1, seed: 42, stream: false, // Some models on NIM refuse a temperature of 0.
        }, AbortSignal.timeout(45_000)) as Reply;
      } catch (error) {
        if (error instanceof AiError) throw new ModelError(error.message, error.trouble, 0, { cause: error });
        throw error;
      }
      const choice = reply.choices?.[0];
      if (choice?.finish_reason !== "stop") throw new ModelError(`${model} stopped early: ${choice?.finish_reason}`, "down", 0);
      const text = choice.message?.content ?? "";
      try {
        // Some models put the object in a code block.
        return { output: JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)), costMicros: 0 };
      } catch {
        throw new ModelError(`${model}'s answer was not valid JSON.`, "down", 0);
      }
    },
  };
}
