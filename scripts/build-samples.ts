// Turns samples/source into the PDF, Word and Markdown files that the demo reads.
import { createWriteStream, mkdirSync, writeFileSync } from "node:fs";
import { finished } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { strToU8, zipSync } from "fflate";
import { marked, type Token, type Tokens } from "marked";
import PDFDocument from "pdfkit";
import { samples, scan, type Sample } from "./samples.ts";

const COMPANY = "Harrow & Pike Roofing";
const day = (date: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(new Date(date));
const font = (name: string) => fileURLToPath(new URL(`../src/fonts/AtkinsonHyperlegibleNext_${name}.ttf`, import.meta.url));

async function pdf(sample: Sample) {
  const date = new Date(sample.effective);
  const doc = new PDFDocument({ size: "LETTER", margins: { top: 90, bottom: 84, left: 78, right: 78 }, bufferPages: true, lang: "en-US", info: { Title: sample.title, Author: COMPANY, CreationDate: date, ModDate: date } });
  const file = doc.pipe(createWriteStream(sample.file));
  doc.registerFont("regular", font("400Regular")).registerFont("bold", font("700Bold"));
  const write = (text: string, name: string, size: number, before: number, options = {}) => {
    const height = doc.font(name).fontSize(size).heightOfString(text, { lineGap: 3 });
    // A heading stays with the text under it.
    if (doc.y + before + height + (name === "bold" ? 60 : 0) > doc.page.height - 84) doc.addPage();
    else if (doc.y > 91) doc.y += before;
    doc.text(text, 78, doc.y, { lineGap: 3, ...options });
  };
  for (const token of marked.lexer(sample.markdown)) {
    if (token.type === "heading") {
      write(token.text, "bold", [24, 16, 13.5][token.depth - 1], token.depth === 1 ? 0 : 16);
      if (token.depth === 1) write(`In force from ${day(sample.effective)}`, "regular", 11.5, 4);
    } else if (token.type === "paragraph") write(token.text, "regular", 11.5, 8);
    else if (token.type === "list") {
      for (const [i, item] of (token as Tokens.List).items.entries()) write(`${token.ordered ? `${i + 1}.` : "•"} ${item.text}`, "regular", 11.5, 6);
    } else if (token.type !== "space") throw new Error(`No PDF style for ${token.type}`);
  }
  const { count } = doc.bufferedPageRange();
  for (let i = 0; i < count; i++) {
    doc.switchToPage(i);
    doc.page.margins.top = doc.page.margins.bottom = 0;
    doc.font("regular").fontSize(9).text(`${COMPANY}: ${sample.title}`, 78, 40, { lineBreak: false });
    doc.text(`Concept project, invented content. Page ${i + 1} of ${count}`, 78, 748, { lineBreak: false });
  }
  doc.end();
  await finished(file);
}

const xml = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const run = (text: string) => `<w:r><w:t xml:space="preserve">${xml(text)}</w:t></w:r>`;
const paragraph = (text: string, properties = "") => `<w:p>${properties && `<w:pPr>${properties}</w:pPr>`}${run(text)}</w:p>`;
const HEAD = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n`;
const W = `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"`;

function docx(sample: Sample) {
  const part = (token: Token): string => {
    if (token.type === "heading") return paragraph(token.text, `<w:pStyle w:val="Heading${token.depth}"/>`) + (token.depth === 1 ? paragraph(`In force from ${day(sample.effective)}`) : "");
    if (token.type === "paragraph") return paragraph(token.text);
    if (token.type === "list") return (token as Tokens.List).items.map((item) => paragraph(item.text, `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>`)).join("");
    if (token.type === "table") {
      const rows = [token.header, ...token.rows] as Tokens.TableCell[][];
      const border = ["top", "left", "bottom", "right", "insideH", "insideV"].map((side) => `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="888888"/>`).join("");
      return `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>${border}</w:tblBorders></w:tblPr><w:tblGrid>${rows[0].map(() => `<w:gridCol w:w="4000"/>`).join("")}</w:tblGrid>${rows.map((row) => `<w:tr>${row.map((cell) => `<w:tc><w:tcPr><w:tcW w:w="4000" w:type="dxa"/></w:tcPr>${paragraph(cell.text)}</w:tc>`).join("")}</w:tr>`).join("")}</w:tbl>`;
    }
    if (token.type === "space") return "";
    throw new Error(`No Word style for ${token.type}`);
  };
  const heading = (n: number, size: number) => `<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="280" w:after="80"/><w:outlineLvl w:val="${n - 1}"/></w:pPr><w:rPr><w:b/><w:sz w:val="${size}"/></w:rPr></w:style>`;
  const files: Record<string, string> = {
    "[Content_Types].xml": `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>`,
    "_rels/.rels": `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    "word/_rels/document.xml.rels": `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/></Relationships>`,
    "word/styles.xml": `${HEAD}<w:styles ${W}><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr><w:spacing w:after="140" w:line="288" w:lineRule="auto"/></w:pPr><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="23"/></w:rPr></w:style>${heading(1, 48)}${heading(2, 32)}${heading(3, 27)}</w:styles>`,
    "word/numbering.xml": `${HEAD}<w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`,
    "word/document.xml": `${HEAD}<w:document ${W}><w:body>${marked.lexer(sample.markdown).map(part).join("")}${paragraph("Concept project, invented content.")}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`,
  };
  writeFileSync(sample.file, zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])), { mtime: `${sample.effective}T12:00:00` }));
}

mkdirSync(new URL("../samples/files/", import.meta.url), { recursive: true });
for (const sample of samples) {
  if (sample.format === "pdf") await pdf(sample);
  else if (sample.format === "docx") docx(sample);
  else writeFileSync(sample.file, sample.markdown.replace(/^(# .*\n)/, `$1\nIn force from ${day(sample.effective)}\n`) + "\nConcept project, invented content.\n");
  console.log(`${sample.slug}.${sample.format}`);
}

const picture = new PDFDocument({ size: "LETTER", info: { Title: "Scan", CreationDate: new Date("2025-01-06"), ModDate: new Date("2025-01-06") } });
const scanned = picture.pipe(createWriteStream(scan.file));
picture.rect(40, 40, 532, 712).fill("#eee");
for (let y = 100; y < 700; y += 40) picture.rect(80, y, 14, 14).stroke("#777").rect(110, y + 2, 180 + (y * 7) % 240, 9).fill("#999");
picture.end();
await finished(scanned);
