import { readdirSync, readFileSync } from "node:fs";

const folder = new URL("../samples/", import.meta.url);

export interface Sample { slug: string; title: string; topic: string; format: "pdf" | "docx" | "md"; effective: string; replacedBy?: string; markdown: string; file: URL }

/** The invented documents, with the details written at the top of each source file. */
export const samples: Sample[] = readdirSync(new URL("source/", folder)).filter((name) => name.endsWith(".md")).sort().map((name) => {
  const text = readFileSync(new URL(`source/${name}`, folder), "utf8");
  const [, settings, markdown] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text)!;
  const get = Object.fromEntries(settings.split("\n").map((line) => line.split(/:\s*(.*)/).slice(0, 2)));
  const slug = name.replace(/\.md$/, "");
  return { slug, title: get.title, topic: get.topic, format: get.format, effective: get.effective, replacedBy: get.replaced_by, markdown, file: new URL(`files/${slug}.${get.format}`, folder) };
});
