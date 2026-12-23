import { XMLParser } from "fast-xml-parser";
import { strFromU8, unzipSync } from "fflate";
import { BULLET, ExtractError, mostCommon, Sections, tidy, type Block, type Extraction } from "./types.ts";

// A .docx file is a zip of XML files. This reads the main text, and ignores comments and deleted text.

/** With preserveOrder, each element is { "w:tag": children, ":@": attributes }. */
type Node = Record<string, unknown>;

const MAX_XML_BYTES = 30 * 1024 * 1024;
const WANTED = new Set(["word/document.xml", "word/styles.xml"]);
const DAMAGED = "This Word file is damaged and can't be read. Save a new copy and upload that.";

const parser = new XMLParser({ preserveOrder: true, ignoreAttributes: false, attributeNamePrefix: "", trimValues: false, parseTagValue: false, htmlEntities: true });

const tag = (node: Node) => Object.keys(node).find((key) => key !== ":@") ?? "";
const children = (node: Node | undefined) => (node ? (node[tag(node)] as Node[]) : undefined) ?? [];
const child = (nodes: Node[], name: string) => nodes.find((n) => tag(n) === name);
const value = (node: Node | undefined) => (node?.[":@"] as Record<string, string> | undefined)?.["w:val"];

export function extractDocx(bytes: Uint8Array): Extraction {
  let files: Record<string, Uint8Array>;
  try {
    // Sizes are checked before anything is unpacked, so a small file can't expand to fill the memory.
    files = unzipSync(bytes, {
      filter: (file) => {
        if (WANTED.has(file.name) && file.originalSize > MAX_XML_BYTES) throw new ExtractError("This Word file is too long to read. Split it and upload the parts.");
        return WANTED.has(file.name);
      },
    });
  } catch (error) {
    throw error instanceof ExtractError ? error : new ExtractError(DAMAGED);
  }
  if (!files["word/document.xml"]) throw new ExtractError("This isn't a Word document. Upload a .docx, .pdf or .md file.");
  const main = read(files["word/document.xml"]);
  const styles = files["word/styles.xml"] ? readStyles(read(files["word/styles.xml"])) : new Map<string, Style>();
  const body = child(children(child(main, "w:document")), "w:body");
  if (!body) throw new ExtractError(DAMAGED);

  const looks = headingsByLook(children(body), styles);
  const blocks: Block[] = [];
  const sections = new Sections();
  const add = (kind: Block["kind"], text: string) => blocks.push({ kind, text, section: sections.path, page: null, line: null });

  const walk = (nodes: Node[]) => {
    for (const node of nodes) {
      const name = tag(node);
      if (name === "w:p") {
        const text = tidy(textOf(children(node)));
        if (!text) continue;
        const properties = children(child(children(node), "w:pPr"));
        const style = styles.get(value(child(properties, "w:pStyle")) ?? "");
        const outline = value(child(properties, "w:outlineLvl"));
        const level = outline !== undefined && Number(outline) < 9 ? Number(outline) + 1 : style?.level ?? looks.get(node);
        if (level && text.length <= 200) {
          sections.enter(level, text);
          add("heading", text);
        } else add(child(properties, "w:numPr") || style?.list || BULLET.test(text) ? "item" : "paragraph", text.replace(BULLET, ""));
      } else if (name === "w:tbl") {
        for (const row of children(node).filter((n) => tag(n) === "w:tr")) {
          const cells = children(row).filter((n) => tag(n) === "w:tc").map((cell) => tidy(textOf(children(cell))));
          if (cells.some(Boolean)) add("row", cells.join(" | "));
        }
      } else if (["w:sdt", "w:sdtContent", "w:ins", "w:customXml", "w:smartTag"].includes(name)) walk(children(node));
    }
  };
  walk(children(body));
  if (!blocks.length) throw new ExtractError("This Word file has no text in it.");
  return { title: blocks.find((b) => b.kind === "heading")?.text ?? null, pageCount: null, emptyPages: [], blocks };
}

function read(bytes: Uint8Array): Node[] {
  const xml = strFromU8(bytes);
  // Word never writes one, and it can be used to make a small file expand.
  if (/<!DOCTYPE/i.test(xml)) throw new ExtractError(DAMAGED);
  try {
    return parser.parse(xml);
  } catch {
    throw new ExtractError(DAMAGED);
  }
}

function textOf(nodes: Node[]): string {
  let text = "";
  for (const node of nodes) {
    const name = tag(node);
    if (name === "w:t") text += children(node).map((n) => String(n["#text"] ?? "")).join("");
    else if (name === "w:tab" || name === "w:br" || name === "w:cr") text += " ";
    else if (name === "w:noBreakHyphen") text += "-";
    else if (name === "w:p") text += `${textOf(children(node))} `;
    // Properties, deleted text, text moved elsewhere, and the older copy Word keeps of drawings.
    else if (!["#text", "w:pPr", "w:rPr", "w:del", "w:moveFrom", "mc:Fallback"].includes(name)) text += textOf(children(node));
  }
  return text;
}

/**
 * Many people make headings with large or bold text and never use a heading style.
 * Only used when the document has no heading styles at all.
 */
function headingsByLook(nodes: Node[], styles: Map<string, Style>): Map<Node, number> {
  const paragraphs = nodes.filter((n) => tag(n) === "w:p").flatMap((node) => {
    const parts = children(node);
    const text = tidy(textOf(parts));
    if (!text) return [];
    const properties = children(child(parts, "w:pPr"));
    const runs = parts.filter((n) => tag(n) === "w:r" && textOf([n]).trim()).map((n) => children(child(children(n), "w:rPr")));
    const bold = runs.length > 0 && runs.every((run) => { const b = child(run, "w:b"); return b && !["0", "false"].includes(value(b) ?? ""); });
    const size = runs.length ? Math.min(...runs.map((run) => Number(value(child(run, "w:sz")) ?? 22))) : 22; // Half points. Word's own default is 11 points.
    return [{ node, text, bold, size, list: !!child(properties, "w:numPr") || BULLET.test(text), styled: !!styles.get(value(child(properties, "w:pStyle")) ?? "")?.level || !!child(properties, "w:outlineLvl") }];
  });
  if (paragraphs.some((p) => p.styled)) return new Map();
  const body = mostCommon(paragraphs.map((p) => [p.size, p.text.length]));
  const candidates = paragraphs.filter((p) => !p.list && p.text.length <= 120 && !/[.!?:;,]$/.test(p.text) && (p.size > body * 1.1 || (p.bold && p.size >= body)));
  const sizes = [...new Set(candidates.map((p) => p.size))].sort((a, b) => b - a);
  return new Map(candidates.map((p) => [p.node, sizes.indexOf(p.size) + 1]));
}

interface Style { level?: number; list: boolean }

function readStyles(xml: Node[]): Map<string, Style> {
  const styles = new Map<string, Style>();
  for (const node of children(child(xml, "w:styles")).filter((n) => tag(n) === "w:style")) {
    const id = (node[":@"] as Record<string, string> | undefined)?.["w:styleId"];
    if (!id) continue;
    const name = value(child(children(node), "w:name")) ?? "";
    const properties = children(child(children(node), "w:pPr"));
    const outline = value(child(properties, "w:outlineLvl"));
    const heading = /^heading (\d)$/i.exec(name)?.[1];
    styles.set(id, {
      level: heading ? Number(heading) : /^title$/i.test(name) ? 1 : outline !== undefined && Number(outline) < 9 ? Number(outline) + 1 : undefined,
      list: !!child(properties, "w:numPr"),
    });
  }
  return styles;
}
