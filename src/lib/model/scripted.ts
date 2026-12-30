import type { ModelProvider } from "./types.ts";

// A free, predictable stand-in for tests and for running the app without an AI key.
// It repeats the sentence that shares the most words with the question. It does not understand language.

const IGNORED = new Set("a an and are at be been by can company could did do does for from get got had has have how i if in is it its last long many me much my new of on or our should so some take than that the their them then there they this to up us was we what when where which who whose why will with work would you your".split(" "));
const words = (text: string) =>
  new Set(text.toLowerCase().replace(/['’]/g, "").split(/[^a-z0-9$]+/).filter((w) => w && !IGNORED.has(w)).map((w) => w.length > 4 ? w.replace(/(ing|ed|es|s)$/, "") : w));

export const scriptedProvider: ModelProvider = {
  async answer({ question, sources }) {
    const wanted = words(question);
    const scored = sources.flatMap((s, i) => s.body.split("\n").flatMap((line) => line.match(/.+?[.!?](?=\s|$)|.+$/g) ?? []).map((sentence) => {
      const inSentence = words(sentence);
      return { passage: `S${i + 1}`, quote: sentence.trim(), hits: [...wanted].filter((w) => inSentence.has(w)).length, old: s.outOfDate };
    })).filter((s) => !s.old && s.quote.length >= 8);
    const best = scored.reduce((a, b) => (b.hits > a.hits ? b : a), { passage: "", quote: "", hits: 0, old: false });
    // Every word must be in one sentence. With fewer, "How much does a roof replacement cost?" finds "Roof replacements: 10 years".
    const found = best.hits >= 2 && best.hits === wanted.size;
    return { output: { claims: found ? [{ text: best.quote, passage: best.passage, quote: best.quote }] : [] }, costMicros: 0 };
  },
};
