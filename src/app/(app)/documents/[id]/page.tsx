import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import type { Block } from "@/lib/extract/types.ts";
import { requireCompany } from "@/lib/session";
import { getDocument } from "@/lib/store";
import { formatDay, KIND_NAMES, pages, sourceOf } from "@/lib/words";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string; to?: string }> };
type Placed = Block & { position: number };
const load = cache(getDocument);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  await requireCompany(`/documents/${id}`);
  return { title: (await load(id)).title };
}

// There is no loading.tsx here. It would arrive before the text, and the browser would have nothing to scroll to.
export default async function DocumentPage({ params, searchParams }: Props) {
  const { from, to } = await searchParams; // The blocks of a passage opened from search.
  const cited = (b: Placed) => b.position >= Number(from) && b.position <= Number(to);
  const { id } = await params;
  await requireCompany(`/documents/${id}${from && to ? `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}` : ""}`);
  const d = await load(id);
  const headings = d.blocks.filter((b) => b.kind === "heading" && b.section.length > 1);
  // One sheet for each page of the original. Files without pages get a single sheet.
  const sheets = Map.groupBy(d.blocks, (b) => b.page);
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
      <Link href="/library" className="link inline-flex min-h-11 items-center">All documents</Link>
      <div className="mt-2 grid gap-8 lg:grid-cols-[17rem_1fr]">
        <aside className="lg:sticky lg:top-6 lg:max-h-[calc(100svh-3rem)] lg:self-start lg:overflow-y-auto lg:p-1">
          <p className="text-xl font-bold break-words">{d.title}</p>
          <p className="mt-1 text-sm text-muted">{d.managersOnly ? "Managers only. " : ""}{KIND_NAMES[d.kind]}{d.pageCount ? `, ${pages(d.pageCount)}` : ""}{d.effectiveOn ? `, in force from ${formatDay(d.effectiveOn)}` : ""}</p>
          <a href={`/documents/${d.id}/file`} className="link inline-flex min-h-11 items-center" target={d.kind === "docx" ? undefined : "_blank"}>{d.kind === "docx" ? "Download" : "Open"} the original file</a>
          {headings.length > 0 && (
            <nav aria-label="Contents" className="mt-3 border-t border-field pt-3">
              <ol>
                {headings.map((h) => (
                  <li key={h.position} style={{ paddingLeft: `${Math.min(h.section.length - 2, 3)}rem` }}>
                    <a href={`#b${h.position}`} className="flex items-baseline justify-between gap-3 py-1.5 underline-offset-4 hover:underline"><span className="min-w-0 break-words">{h.text}</span>{h.page && <span className="text-sm text-muted">{h.page}</span>}</a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
        </aside>
        <article className="min-w-0">
          <h1 className="sr-only">{d.title}</h1>
          {d.replacedBy && (
            <p className="mb-5 border-l-4 border-alarm bg-white p-4"><strong className="font-semibold">This document is out of date.</strong> It was replaced by <Link href={`/documents/${d.replacedBy.id}`} className="link">{d.replacedBy.title}</Link>.</p>
          )}
          {d.emptyPages.length > 0 && (
            <p className="mb-5 border-l-4 border-alarm bg-white p-4">{d.emptyPages.length === 1 ? `Page ${d.emptyPages[0]} has` : `Pages ${d.emptyPages.join(", ")} have`} no text that can be read. {d.emptyPages.length === 1 ? "It may be a scan or a picture." : "They may be scans or pictures."}</p>
          )}
          <div className="space-y-6">
            {[...sheets].map(([page, blocks]) => <Sheet key={page} page={page} blocks={blocks} title={d.title} id={d.id} kind={d.kind} cited={cited} />)}
          </div>
        </article>
      </div>
    </main>
  );
}

function Sheet({ page, blocks, title, id, kind, cited }: { page: number | null; blocks: Placed[]; title: string; id: string; kind: string; cited: (b: Placed) => boolean }) {
  const repeated = blocks.filter((b) => b.kind === "repeated");
  return (
    <section aria-label={page ? `Page ${page}` : "Text"} className="page px-5 py-6 sm:px-10 sm:py-9">
      {page && (
        <p className="mb-5 flex justify-between gap-4 border-b border-rule pb-3 text-sm text-muted">
          <span>Page {page}</span><a href={`/documents/${id}/file#page=${page}`} target="_blank" className="link">Open page {page} of the original</a>
        </p>
      )}
      <div className="max-w-[68ch]">
        {blocks.filter((b) => b.kind !== "repeated").map((b) => <Text key={b.position} block={b} cited={cited(b)} title={title} original={kind === "pdf" ? `/documents/${id}/file#page=${b.page}` : null} />)}
      </div>
      {repeated.length > 0 && <p className="mt-7 border-t border-rule pt-3 text-sm text-muted">Header and footer: {repeated.map((b) => b.text).join(" / ")}</p>}
    </section>
  );
}

const STYLES: Record<Block["kind"], string> = { heading: "", paragraph: "my-3", item: "my-1.5 ml-6 list-item list-disc", row: "border-b border-rule py-1.5", repeated: "" };
const HEADINGS = ["mb-3 text-3xl font-bold", "mt-7 mb-2 text-xl font-bold", "mt-5 mb-1.5 text-lg font-bold"];

function Text({ block: b, title, original, cited }: { block: Placed; cited: boolean; title: string; original: string | null }) {
  const Tag = b.kind === "heading" ? (["h2", "h2", "h3"] as const)[Math.min(b.section.length, 3) - 1] : "div";
  return (
    <Tag id={`b${b.position}`} data-cited={cited || undefined} className={`block break-words ${b.kind === "heading" ? HEADINGS[Math.min(b.section.length, 3) - 1] : STYLES[b.kind]}`}>
      <a href={`#b${b.position}`} className="words decoration-field decoration-dotted underline-offset-4 hover:underline">{b.text}</a>
      <span className="source mt-1 text-sm font-normal text-muted">
        Source: {sourceOf(b, title)}.{original && <> <a href={original} target="_blank" className="link">Open this page</a></>}
      </span>
    </Tag>
  );
}
