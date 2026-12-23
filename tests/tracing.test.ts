import { readFileSync } from "node:fs";
import { marked, type Token, type Tokens } from "marked";
import { getDocumentProxy } from "unpdf";
import { describe, expect, it } from "vitest";
import { extract } from "@/lib/extract/index";
import { samples } from "../scripts/samples";

// Step 1's "Done when": every page can be traced to its source.
// Each sample file is compared with the text it was made from.

interface Expected { text: string; section: string[] }

function expectedBlocks(title: string, markdown: string): Expected[] {
  const out: Expected[] = [];
  let section: string[] = [];
  for (const token of marked.lexer(markdown) as Token[]) {
    if (token.type === "heading") {
      section = [...section.slice(0, token.depth - 1), token.text];
      out.push({ text: token.text, section });
    } else if (token.type === "paragraph") out.push({ text: token.text, section });
    else if (token.type === "list") for (const item of (token as Tokens.List).items) out.push({ text: item.text, section });
    else if (token.type === "table") for (const row of [token.header, ...token.rows] as Tokens.TableCell[][]) out.push({ text: row.map((c) => c.text).join(" | "), section });
  }
  expect(out[0].text).toBe(title);
  return out;
}
const letters = (text: string) => text.replace(/\s+/g, "");

describe.each(samples)("$slug.$format", (sample) => {
  const bytes = new Uint8Array(readFileSync(sample.file));

  it("keeps every paragraph, in order, under the right headings", async () => {
    const { title, blocks } = await extract(sample.format, bytes);
    expect(title).toBe(sample.title);
    // The numbers of a PDF list are part of its text. The two added lines are the date and the footer.
    const found = blocks.filter((b) => b.kind !== "repeated" && !/^In force from|^Concept project/.test(b.text)).map(({ text, section }) => ({ text, section }));
    expect(found).toEqual(expectedBlocks(sample.title, sample.markdown));
  });

  if (sample.format === "pdf") {
    it("gives every block the number printed on its page, and leaves no text on a page behind", async () => {
      const { pageCount, blocks } = await extract("pdf", bytes);
      const pdf = await getDocumentProxy(bytes.slice());
      expect(pageCount).toBe(pdf.numPages);
      for (let page = 1; page <= pdf.numPages; page++) {
        const mine = blocks.filter((b) => b.page === page);
        expect(mine.map((b) => b.text)).toContain(`Concept project, invented content. Page ${page} of ${pdf.numPages}`);
        const { items } = await (await pdf.getPage(page)).getTextContent();
        const onPage = letters(items.map((i) => ("str" in i ? i.str : "")).join("")).replaceAll("•", "");
        expect(letters(mine.map((b) => b.text).join(""))).toBe(onPage);
      }
      await pdf.loadingTask.destroy();
    });
  }

  if (sample.format === "md") {
    it("gives every block the line it starts on", async () => {
      const lines = readFileSync(sample.file, "utf8").split("\n");
      for (const b of (await extract("md", bytes)).blocks) expect(lines[b.line! - 1]).toContain(b.text);
    });
  }
});

it("covers ten topics for staff and one for managers, with one outdated policy that points to its replacement", () => {
  expect(new Set(samples.filter((s) => s.audience === "staff").map((s) => s.topic)).size).toBe(10);
  expect(samples.filter((s) => s.audience === "manager").map((s) => s.slug)).toEqual(["manager-guide"]);
  expect(samples.filter((s) => s.replacedBy).map((s) => [s.slug, s.replacedBy])).toEqual([["refunds-2024", "refunds-2026"]]);
  expect(new Set(samples.map((s) => s.format))).toEqual(new Set(["pdf", "docx", "md"]));
});
