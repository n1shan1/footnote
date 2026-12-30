import { AiError } from "../src/lib/ai-error.ts";

/** A problem with the AI service needs one clear line in the terminal. Anything else keeps its details. Import this first. */
process.on("uncaughtException", (error) => {
  console.error(error instanceof AiError ? error.message : error);
  process.exit(1);
});
