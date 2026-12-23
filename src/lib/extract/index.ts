import { extractDocx } from "./docx.ts";
import { extractMarkdown } from "./markdown.ts";
import { extractPdf } from "./pdf.ts";
import { ExtractError, MAX_BLOCK_CHARS, MAX_BLOCKS, type Block, type Extraction, type FileKind } from "./types.ts";

/** Goes by what is in the file. The name decides only between kinds of plain text. */
export function detectKind(name: string, bytes: Uint8Array): FileKind {
  const starts = (...codes: number[]) => codes.every((code, i) => bytes[i] === code);
  if (starts(0x25, 0x50, 0x44, 0x46)) return "pdf";
  if (starts(0x50, 0x4b, 0x03, 0x04)) return "docx";
  if (starts(0xd0, 0xcf, 0x11, 0xe0)) throw new ExtractError("This is an older Word file, or it has a password. Save it as .docx without a password.");
  if (/\.(md|markdown|txt)$/i.test(name) && !bytes.includes(0)) return "md";
  throw new ExtractError("Upload a PDF, Word (.docx) or Markdown (.md) file.");
}

const readers = { pdf: extractPdf, docx: extractDocx, md: extractMarkdown };

export async function extract(kind: FileKind, bytes: Uint8Array): Promise<Extraction> {
  const result = await readers[kind](bytes);
  const blocks = result.blocks.flatMap(split);
  if (blocks.length > MAX_BLOCKS) throw new ExtractError("This file is too long. Split it and upload the parts.");
  return { ...result, title: result.title?.slice(0, 200) ?? null, blocks };
}

/** Breaks a very long block at a space. Every part keeps the same source. */
function split(block: Block): Block[] {
  const parts: Block[] = [];
  let rest = block.text;
  while (rest.length > MAX_BLOCK_CHARS) {
    const space = rest.lastIndexOf(" ", MAX_BLOCK_CHARS);
    const at = space > MAX_BLOCK_CHARS / 2 ? space : MAX_BLOCK_CHARS;
    parts.push({ ...block, text: rest.slice(0, at) });
    rest = rest.slice(at).trimStart();
  }
  return [...parts, { ...block, text: rest }];
}
