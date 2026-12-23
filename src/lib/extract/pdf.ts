import { getDocumentProxy } from "unpdf";
import { BULLET, ExtractError, MAX_PAGES, mostCommon, Sections, tidy, type Block, type Extraction } from "./types.ts";

interface Line { text: string; page: number; size: number; y: number; margin: boolean }

const NUMBERED = /^(\d{1,3}|[a-z])[.)]\s+/i;

export async function extractPdf(bytes: Uint8Array): Promise<Extraction> {
  let pdf;
  try {
    pdf = await getDocumentProxy(bytes.slice()); // The reader takes over the bytes it is given.
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "PasswordException") throw new ExtractError("This PDF has a password. Remove the password and upload it again.");
    throw new ExtractError("This PDF is damaged and can't be read. Save a new copy and upload that.");
  }
  try {
    if (pdf.numPages > MAX_PAGES) throw new ExtractError(`This PDF has ${pdf.numPages} pages. The limit is ${MAX_PAGES}. Split it and upload the parts.`);
    const lines: Line[] = [];
    const emptyPages: number[] = [];
    for (let page = 1; page <= pdf.numPages; page++) {
      const found = await readPage(pdf, page);
      if (found.length) lines.push(...found);
      else emptyPages.push(page);
    }
    if (!lines.length) throw new ExtractError("This PDF has no text in it. It's probably a scan. Upload a version with selectable text.");
    const blocks = toBlocks(lines, pdf.numPages);
    return { title: blocks.find((b) => b.kind === "heading")?.text ?? null, pageCount: pdf.numPages, emptyPages, blocks };
  } finally {
    await pdf.loadingTask.destroy();
  }
}

async function readPage(pdf: Awaited<ReturnType<typeof getDocumentProxy>>, number: number): Promise<Line[]> {
  const page = await pdf.getPage(number);
  const [, bottom, , top] = page.view;
  const { items } = await page.getTextContent();
  const lines: Line[] = [];
  let text = "", size = 0, y = 0, endX = 0;
  const finish = () => {
    const clean = tidy(text);
    const height = (y - bottom) / (top - bottom);
    if (clean) lines.push({ text: clean, page: number, size: Math.round(size * 2) / 2, y, margin: height > 0.92 || height < 0.08 });
    text = "";
    size = 0;
  };
  // Items arrive in the order the file draws them, which keeps columns apart.
  for (const item of items) {
    if (!("str" in item)) continue;
    const [a, b, , , x, itemY] = item.transform as number[];
    const itemSize = Math.hypot(a, b);
    if (item.str.trim()) {
      if (text && Math.abs(itemY - y) > Math.max(size, itemSize) * 0.5) finish();
      if (text && x - endX > itemSize * 0.15 && !/\s$/.test(text)) text += " ";
      if (!text) y = itemY;
      text += item.str;
      size = Math.max(size, itemSize);
      endX = x + item.width;
    } else if (text) text += item.str;
    if (item.hasEOL) finish();
  }
  finish();
  return lines;
}

function toBlocks(lines: Line[], pageCount: number): Block[] {
  // A line in the top or bottom margin that appears on most pages is a header or footer. Page numbers may differ.
  const shape = (l: Line) => l.text.replace(/\d+/g, "#");
  const pagesWith = new Map<string, Set<number>>();
  for (const l of lines) if (l.margin) pagesWith.set(shape(l), (pagesWith.get(shape(l)) ?? new Set()).add(l.page));
  // Nothing repeats in a one-page file, so there it is small text in the margin.
  const body = mostCommon(lines.map((l) => [l.size, l.text.length]));
  const repeated = (l: Line) => l.margin && (pageCount === 1 ? l.size < body * 0.9 : pagesWith.get(shape(l))!.size >= Math.max(2, pageCount * 0.6));
  const content = lines.filter((l) => !repeated(l));
  const headingSizes = [...new Set(content.filter((l) => l.size > body * 1.1).map((l) => l.size))].sort((a, b) => b - a);
  const gaps = content.flatMap((l, i) => {
    const before = content[i - 1];
    return before?.page === l.page && before.size === l.size && before.y > l.y ? [[Math.round((before.y - l.y) * 2) / 2, 1] as [number, number]] : [];
  });
  const lineGap = mostCommon(gaps) || body * 1.2;

  const blocks: Block[] = [];
  const sections = new Sections();
  let previous: Line | null = null;
  let level = 0; // Of the current block. 0 means it isn't a heading.
  for (const l of lines) {
    if (repeated(l)) {
      blocks.push({ kind: "repeated", text: l.text, section: [], page: l.page, line: null });
      continue;
    }
    const newLevel = l.text.length <= 200 ? headingSizes.indexOf(l.size) + 1 : 0;
    const starts = BULLET.test(l.text) || NUMBERED.test(l.text);
    const gap: number = previous ? previous.y - l.y : 0;
    const allowed = newLevel ? l.size * 1.5 : lineGap * 1.2;
    const continues = previous?.page === l.page && previous.size === l.size && gap > 0 && gap <= allowed && !starts;
    previous = l;
    const current = blocks.at(-1);
    if (continues && current && current.kind !== "repeated" && newLevel === level) {
      // A word split across lines keeps its hyphen, because "drip-edge" and "inspec-tion" look the same here.
      current.text += (/[a-z]-$/i.test(current.text) && /^[a-z]/.test(l.text) ? "" : " ") + l.text;
      if (level) {
        sections.enter(level, current.text);
        current.section = sections.path;
      }
      continue;
    }
    level = newLevel;
    if (level) sections.enter(level, l.text);
    blocks.push({
      kind: level ? "heading" : starts ? "item" : "paragraph", text: l.text.replace(BULLET, ""), section: sections.path, page: l.page, line: null,
    });
  }
  return blocks;
}
