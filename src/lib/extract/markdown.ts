import { marked, type Token, type Tokens } from "marked";
import { ExtractError, Sections, tidy, type Block, type Extraction } from "./types.ts";

export function extractMarkdown(bytes: Uint8Array): Extraction {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new ExtractError("This file isn't plain text. Save it as UTF-8 and upload it again.");
  }
  text = text.replace(/\r\n?/g, "\n");
  // Settings at the top of the file aren't content. The lines are kept, so line numbers stay right.
  text = text.replace(/^---\n[\s\S]*?\n---(?=\n|$)/, (settings) => settings.replace(/[^\n]/g, ""));

  const blocks: Block[] = [];
  const sections = new Sections();
  const add = (kind: Block["kind"], content: string, line: number) => {
    const clean = tidy(content);
    if (clean) blocks.push({ kind, text: clean, section: sections.path, page: null, line });
  };

  const walk = (tokens: Token[], start: number) => {
    let line = start;
    for (const token of tokens) {
      const first = line + leadingBreaks(token.raw);
      if (token.type === "heading") {
        const clean = tidy(plain(token));
        if (clean) sections.enter(token.depth, clean);
        add("heading", clean, first);
      } else if (token.type === "list") {
        let itemLine = line;
        for (const item of (token as Tokens.List).items) {
          const inner = item.tokens.filter((t) => t.type !== "list");
          add("item", inner.map(plain).join(" "), itemLine);
          let offset = 0;
          for (const nested of item.tokens) {
            if (nested.type === "list") walk([nested], itemLine + offset);
            offset += breaks(nested.raw);
          }
          itemLine += breaks(item.raw);
        }
      } else if (token.type === "table") {
        const table = token as Tokens.Table;
        [table.header, ...table.rows].forEach((row, i) => add("row", row.map((cell) => plain(cell as unknown as Token)).join(" | "), first + (i ? i + 1 : 0)));
      } else if (token.type === "blockquote") walk(token.tokens ?? [], first);
      else if (token.type !== "space" && token.type !== "hr" && token.type !== "def") add("paragraph", plain(token), first);
      line += breaks(token.raw);
    }
  };
  walk(marked.lexer(text), 1);
  if (!blocks.length) throw new ExtractError("This file has no text in it.");
  return { title: blocks.find((b) => b.kind === "heading")?.text ?? null, pageCount: null, emptyPages: [], blocks };
}

const breaks = (text: string) => text.split("\n").length - 1;
const leadingBreaks = (text: string) => breaks(/^\n*/.exec(text)![0]);

/** The words only: no bold marks, link addresses or HTML tags. */
function plain(token: Token): string {
  if (token.type === "br") return " ";
  if (token.type === "html") return token.raw.replace(/<[^>]*>/g, " ");
  if ("tokens" in token && token.tokens?.length) return token.tokens.map(plain).join("");
  return "text" in token ? String(token.text) : "";
}
