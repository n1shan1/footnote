import { AiError } from "../src/lib/ai-error.ts";
import { RazorpayError } from "../src/lib/razorpay.ts";

/** A problem with the AI service or Razorpay needs one clear line in the terminal. Anything else keeps its details. Import this first. */
process.on("uncaughtException", (error) => {
  console.error(error instanceof AiError || error instanceof RazorpayError ? error.message : error);
  process.exit(1);
});
