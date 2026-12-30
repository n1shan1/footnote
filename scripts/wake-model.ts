import { embed } from "../src/lib/embed.ts";

/** A request in the first moment after the database starts can hang for good, while the next one is answered in a second. So ask briefly, and again. */
export async function wakeModel() {
  for (let attempt = 1; ; attempt++) {
    try {
      await embed(["ready"], { as: "query", timeoutMs: 5000 });
      return;
    } catch (error) {
      if (attempt === 8) throw error;
      await new Promise((done) => setTimeout(done, 1000));
    }
  }
}
