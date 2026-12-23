import { describe, expect, it } from "vitest";
import type { Block } from "@/lib/extract/types";
import { MAX_PASSAGES, toPassages } from "@/lib/passages";

const block = (text: string, more: Partial<Block> = {}): Block => ({ kind: "paragraph", text, section: ["A"], page: 1, line: null, ...more });

describe("passages", () => {
  it("join neighbors, but never across a section or a page", () => {
    const found = toPassages([block("A", { kind: "heading" }), block("one"), block("two"), block("footer", { kind: "repeated", section: [] }), block("three", { page: 2 }), block("four", { page: 2, section: ["A", "B"] })]);
    expect(found.map((p) => [p.first, p.last, p.page, p.body])).toEqual([[2, 3, 1, "one\ntwo"], [5, 5, 2, "three"], [6, 6, 2, "four"]]);
  });
  it("split long text without losing any of it", () => {
    const long = "word ".repeat(1000).trim();
    const found = toPassages([block(long)]);
    expect(found.every((p) => p.body.length <= 900 && p.first === 1)).toBe(true);
    expect(found.map((p) => p.body).join(" ")).toBe(long);
  });
  it("refuse a file with too many", () => {
    expect(() => toPassages(Array.from({ length: MAX_PASSAGES + 1 }, (_, i) => block("x", { section: [String(i)] })))).toThrow("too long");
  });
});
