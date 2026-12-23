import type { Block, FileKind } from "./extract/types.ts";

export const KIND_NAMES: Record<FileKind, string> = { pdf: "PDF", docx: "Word", md: "Markdown" };

/** For a plain date such as "2026-12-23". */
export const formatDay = (day: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

export const pages = (count: number) => `${count} ${count === 1 ? "page" : "pages"}`;

/** Where a block came from, such as "Page 2, Weather limits, Wind". */
export function sourceOf(block: Pick<Block, "section" | "page" | "line">, title: string) {
  const place = block.page ? `Page ${block.page}` : block.line ? `Line ${block.line}` : null;
  return [place, ...block.section.filter((s, i) => i > 0 || s !== title)].filter(Boolean).join(", ") || "Start of the document";
}
