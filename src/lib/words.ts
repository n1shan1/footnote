import type { Block, FileKind } from "./extract/types.ts";

export const KIND_NAMES: Record<FileKind, string> = { pdf: "PDF", docx: "Word", md: "Markdown" };

/** For a plain date such as "2026-12-23". */
export const formatDay = (day: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

/** For a time stored in UTC, shown in the customers' time zone. */
export const formatTime = (time: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(time));
/** The day of such a time. */
export const formatDate = (time: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(time));

export const pages = (count: number) => `${count} ${count === 1 ? "page" : "pages"}`;

/** Opens a document with these blocks marked. Use a plain link: the browser must load the page to scroll to them. */
export const passageLink = (documentId: string, from: number, to: number) => `/documents/${documentId}?from=${from}&to=${to}#b${from}`;

/** Where a block came from, such as "Page 2, Weather limits, Wind". */
export function sourceOf(block: Pick<Block, "section" | "page" | "line">, title: string) {
  const place = block.page ? `Page ${block.page}` : block.line ? `Line ${block.line}` : null;
  return [place, ...block.section.filter((s, i) => i > 0 || s !== title)].filter(Boolean).join(", ") || "Start of the document";
}
