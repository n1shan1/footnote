import type { Metadata } from "next";
import Link from "next/link";
import { SearchForm } from "@/components/search-form";
import { MAX_QUESTION, search } from "@/lib/search";
import { sourceOf } from "@/lib/words";

type Props = { searchParams: Promise<{ q?: string | string[] }> };
const read = async (props: Props) => [(await props.searchParams).q ?? ""].flat()[0].trim().slice(0, MAX_QUESTION);

export async function generateMetadata(props: Props): Promise<Metadata> {
  const question = await read(props);
  return { title: question ? `Search: ${question}` : "Search", robots: { index: false } };
}

export default async function SearchPage(props: Props) {
  const question = await read(props);
  const result = question ? await search(question) : null;
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6">
      <Link href="/" className="link inline-flex min-h-11 items-center">All documents</Link>
      <h1 className="sr-only">Search the documents</h1>
      <div className="mt-2"><SearchForm key={question} question={question} /></div>
      {result?.limited && <p role="alert" className="mt-6 font-semibold text-alarm">You&rsquo;ve searched many times in the last hour. Try again later, or open a document from the list.</p>}
      {result && !result.limited && (
        <section aria-labelledby="results" className="mt-8">
          <h2 id="results" className="text-xl font-bold">{result.passages.length ? "Closest passages" : "Nothing matches"}</h2>
          <p className="mt-1 text-muted">
            {result.passages.length ? "These are the closest matches. They may not answer your question." : "Try other words, or open a document from the list."}
            {result.wordsOnly && " Search by meaning isn’t available right now, so these match your words only."}
          </p>
          <ol className="mt-4 space-y-4">
            {result.passages.map((p) => (
              <li key={p.id} className="page p-5 sm:p-6">
                <h3 className="text-lg font-bold break-words">
                  {/* A full page load, so the browser scrolls to the passage and marks it. */}
                  <a href={`/documents/${p.documentId}?from=${p.first}&to=${p.last}#b${p.first}`} className="link">{p.title}</a>
                </h3>
                <p className="text-sm break-words text-muted">{sourceOf(p, p.title)}</p>
                {p.outOfDate && <p className="mt-1 text-sm font-semibold text-alarm">Out of date. A newer version replaced this document.</p>}
                <p className="mt-3 break-words whitespace-pre-line">{p.body}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </main>
  );
}
