import type { Metadata } from "next";
import Link from "next/link";
import { MyDocuments } from "@/components/my-documents";
import { SearchForm } from "@/components/search-form";
import { Upload } from "@/components/upload";
import { readByNvidia } from "@/lib/data-use";
import { myRole } from "@/lib/session";
import { listDocuments, type DocumentSummary } from "@/lib/store";
import { formatDay, KIND_NAMES, pages } from "@/lib/words";

export const metadata: Metadata = { title: "All documents", robots: { index: false } };

const TABS = ["#f2b84b", "#9ccbb3", "#eb9c88", "#a9bee3"];

export default async function Home() {
  const [all, role] = await Promise.all([listDocuments(), myRole()]);
  const mine = all.filter((d) => d.mine);
  const company = all.filter((d) => !d.mine && d.status === "ready");
  const topics = [...new Set(company.map((d) => d.topic))];
  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 gap-10 px-4 py-7 sm:px-6 sm:py-9 lg:grid-cols-[22rem_1fr] lg:gap-14">
      <div className="lg:sticky lg:top-12 lg:self-start">
        <h1 className="text-4xl leading-[1.05] font-bold sm:text-5xl">Staff documents</h1>
        <p className="mt-4">Policies and manuals in one place. Ask a question and get an answer with the page and section it came from.</p>
        <Upload manager={role === "manager"} toNvidia={readByNvidia()} />
        <MyDocuments documents={mine} />
      </div>
      <section aria-labelledby="company">
        <div className="sm:mr-28"><SearchForm /></div>
        <h2 id="company" className="mt-9 text-xl font-bold">Company documents</h2>
        {!company.length && <p className="page mt-3 p-6">No company documents are loaded. Run <code>npm run samples:load</code> to add them.</p>}
        <ul className="page mt-3 mr-0 divide-y divide-rule sm:mr-28">
          {company.map((d) => <Row key={d.id} document={d} color={TABS[topics.indexOf(d.topic) % TABS.length]} />)}
        </ul>
      </section>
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
