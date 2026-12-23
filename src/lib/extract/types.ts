// Shared by every file type. A block is the smallest piece of a document that can be cited.

export type FileKind = "pdf" | "docx" | "md";

export interface Block {
  /** "repeated" is a page header or footer. It is kept for tracing, but isn't part of the content. */
  kind: "heading" | "paragraph" | "item" | "row" | "repeated";
  text: string;
  /** The headings above this block, outermost first. A heading includes itself. */
  section: string[];
  /** PDF only. Word and Markdown files have no fixed pages. */
  page: number | null;
  /** Markdown only. */
  line: number | null;
}

export interface Extraction {
  title: string | null;
  pageCount: number | null;
  /** Pages with no text, such as scans. */
  emptyPages: number[];
  blocks: Block[];
}

/** The message is shown to the person who uploaded the file. */
export class ExtractError extends Error {}

export const MAX_FILE_BYTES = 4 * 1024 * 1024; // Vercel refuses requests over 4.5 MB.
export const MAX_PAGES = 200;
export const MAX_BLOCKS = 5000;
export const MAX_BLOCK_CHARS = 10_000;

/** Removes characters the database can't store, and tidies spaces. */
export const tidy = (text: string) =>
  text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ufffe\uffff]/g, "").replace(/\s+/g, " ").toWellFormed().trim();

/** Keeps track of the headings above the current block. */
export class Sections {
  private stack: { level: number; text: string }[] = [];
  enter(level: number, text: string) {
    while (this.stack.length && this.stack.at(-1)!.level >= level) this.stack.pop();
    this.stack.push({ level, text });
  }
  get path() {
    return this.stack.map((s) => s.text);
  }
}

export const BULLET = /^[•●▪◦‣·*–-]\s+/;

/** The value with the most weight behind it, or 0. */
export function mostCommon(weighted: [number, number][]): number {
  const totals = new Map<number, number>();
  for (const [value, weight] of weighted) totals.set(value, (totals.get(value) ?? 0) + weight);
  return [...totals].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
}
