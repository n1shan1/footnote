import type { Metadata } from "next";
import Link from "next/link";
import { MyDocuments } from "@/components/my-documents";
import { SamplesSwitch } from "@/components/samples-switch";
import { SearchForm } from "@/components/search-form";
import { Upload } from "@/components/upload";
import { Usage } from "@/components/usage";
import { readByNvidia } from "@/lib/data-use";
import { requireCompany } from "@/lib/session";
import { listDocuments, type DocumentSummary } from "@/lib/store";
import { formatDay, KIND_NAMES, pages } from "@/lib/words";

export const metadata: Metadata = { title: "Documents", robots: { index: false } };

const TABS = ["#f2b84b", "#9ccbb3", "#eb9c88", "#a9bee3"];

export default async function Library() {
  const me = await requireCompany("/library");
  const all = await listDocuments();
  const mine = all.filter((d) => d.mine);
  const samples = all.filter((d) => !d.mine && d.status === "ready");
  const topics = [...new Set(samples.map((d) => d.topic))];
  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 gap-10 px-4 py-7 sm:px-6 sm:py-9 lg:grid-cols-[22rem_1fr] lg:gap-14">
      <div className="lg:sticky lg:top-12 lg:self-start">
        <h1 className="text-4xl leading-[1.05] font-bold sm:text-5xl">Documents</h1>
        <p className="mt-4">Ask a question and get an answer with the page and section it came from.</p>
        {me.manager && <Upload full={me.documents.used >= me.documents.limit} toNvidia={readByNvidia()} />}
        <div className="mt-7 space-y-3">
          {me.manager && <Usage label="Documents" {...me.documents} />}
          <Usage label="Questions this month" {...me.questions} />
          {me.manager && me.plan !== "business" && <Link href="/account" className="link inline-flex min-h-11 items-center">Get a bigger plan</Link>}
        </div>
      </div>
      <div>
        <div className="sm:mr-28"><SearchForm example={me.samples} /></div>
        <MyDocuments documents={mine} manager={me.manager} />
        {me.samples && (
          <section aria-labelledby="samples" className="mt-9">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 sm:mr-28">
              <h2 id="samples" className="text-xl font-bold">Sample documents</h2>
              {me.manager && <SamplesSwitch shown />}
            </div>
            <p className="text-muted sm:mr-28">From an invented roofing company, so you can try a question. They hide by themselves once your own first document is ready.</p>
            {!samples.length && <p className="page mt-3 p-6">No sample documents are loaded. Run <code>npm run samples:load</code> to add them.</p>}
            <ul className="page mt-3 mr-0 divide-y divide-rule sm:mr-28">
              {samples.map((d) => <Row key={d.id} document={d} color={TABS[topics.indexOf(d.topic) % TABS.length]} />)}
            </ul>
          </section>
        )}
        {!me.samples && me.manager && <div className="mt-6"><SamplesSwitch shown={false} /></div>}
      </div>
    </main>
  );
}

function Row({ document: d, color }: { document: DocumentSummary; color: string }) {
  return (
    <li className="relative">
      <Link href={`/documents/${d.id}`} className="group flex items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <span className="min-w-0">
          <span className="block text-lg font-semibold break-words underline-offset-4 group-hover:underline">{d.title}</span>
          <span className="block text-sm text-muted">
            {d.replaced ? "Replaced by a newer version. " : ""}{d.managersOnly ? "Managers only. " : ""}{KIND_NAMES[d.kind]}{d.pageCount ? `, ${pages(d.pageCount)}` : ""}{d.effectiveOn ? `, in force from ${formatDay(d.effectiveOn)}` : ""}
          </span>
        </span>
        {/* The index tab sticks out past the page edge when there is room. */}
        <span style={{ background: color }} className="shrink-0 rounded-sm px-2 py-1 text-sm font-semibold text-ink sm:absolute sm:top-3 sm:left-full sm:w-26 sm:rounded-l-none sm:rounded-r-md sm:px-3 sm:py-1.5">{d.topic}</span>
      </Link>
    </li>
  );
}
