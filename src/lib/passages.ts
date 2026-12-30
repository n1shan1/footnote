import { ExtractError, type Block } from "./extract/types.ts";

export interface Passage { first: number; last: number; section: string[]; page: number | null; line: number | null; body: string }

const MAX_CHARS = 900;
export const MAX_PASSAGES = 400; // About 45 seconds of work.

/** Groups neighboring blocks for search. Each line of a passage is one block, or part of a long one. A passage never crosses a section or a page, so its source is exact. */
export function toPassages(blocks: Block[]): Passage[] {
  const passages: Passage[] = [];
  blocks.forEach((b, i) => {
    if (b.kind === "heading" || b.kind === "repeated") return;
    const position = i + 1; // The database counts from 1.
    for (const text of pieces(b.text)) {
      const open = passages.at(-1);
      if (open && open.last !== position && open.page === b.page && open.section.join("\n") === b.section.join("\n") && open.body.length + text.length < MAX_CHARS) {
        open.body += `\n${text}`;
        open.last = position;
      } else passages.push({ first: position, last: position, section: b.section, page: b.page, line: b.line, body: text });
    }
  });
  if (passages.length > MAX_PASSAGES) throw new ExtractError("This file is too long to search. Split it and upload the parts.");
  return passages;
}

function pieces(text: string): string[] {
  const parts: string[] = [];
  while (text.length > MAX_CHARS) {
    const space = text.lastIndexOf(" ", MAX_CHARS);
    const at = space > MAX_CHARS / 2 ? space : MAX_CHARS;
    parts.push(text.slice(0, at).trim());
    text = text.slice(at).trim();
  }
  return text ? [...parts, text] : parts;
}

/** What the model reads. The title and headings say what a short passage is about. */
export const describe = (title: string, p: Pick<Passage, "section" | "body">) => `${title}\n${p.section.join("\n")}\n${p.body}`.slice(0, 2000);
