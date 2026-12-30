import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { KeepQuestion } from "@/components/keep-question";
import { SearchForm } from "@/components/search-form";
import { ask, type Answer } from "@/lib/ask";
import { MAX_QUESTION, search, type FoundPassage } from "@/lib/search";
import { formatNumber } from "@/lib/plans";
import { requireCompany, type Company } from "@/lib/session";
import { passageLink, sourceOf } from "@/lib/words";

export const maxDuration = 60; // Seconds, including the written answer.

type Props = { searchParams: Promise<{ q?: string | string[] }> };
const read = async (props: Props) => [(await props.searchParams).q ?? ""].flat()[0].trim().slice(0, MAX_QUESTION);

export async function generateMetadata(props: Props): Promise<Metadata> {
  const question = await read(props);
  return { title: question || "Ask", robots: { index: false } };
}

export default async function SearchPage(props: Props) {
  const question = await read(props);
  const me = await requireCompany(question ? `/search?q=${encodeURIComponent(question)}` : "/search");
  const result = question ? await search(question, me.id) : null;
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6">
      <Link href="/library" className="link inline-flex min-h-11 items-center">All documents</Link>
      <h1 className="sr-only">Ask the documents</h1>
      <div className="mt-2"><SearchForm key={question} question={question} example={me.samples} /></div>
      {result?.status === "too_fast" && <p role="alert" className="mt-6 font-semibold text-alarm">Your company has asked very many questions in the last hour. Try again later, or open a document from the list.</p>}
      {result?.status === "used_up" && <UsedUp me={me} />}
      {result?.status === "found" && (
        <>
          <section aria-labelledby="answer" aria-live="polite" className="mt-8">
            <h2 id="answer" className="text-xl font-bold">Answer</h2>
            <Suspense key={question} fallback={<p className="mt-3 text-muted">Reading the closest passages…</p>}>
              <Written question={question} passages={result.passages} account={me.id} questionId={result.questionId} />
            </Suspense>
          </section>
          {result.passages.length > 0 && <Passages passages={result.passages} wordsOnly={result.wordsOnly} />}
        </>
      )}
    </main>
  );
}

function UsedUp({ me }: { me: Company }) {
  return (
    <section role="alert" className="page mt-8 p-6">
      <h2 className="text-xl font-bold">This month&rsquo;s questions are used up</h2>
      <p className="mt-2">{me.name} has asked all {formatNumber(me.questions.limit)} questions of its plan. The count starts again on the 1st. You can still open and read every document.</p>
      {me.manager ? me.plan !== "business" && <Link href="/account" className="button mt-5">See the bigger plans</Link> : <p className="mt-2">Ask a manager for a bigger plan.</p>}
    </section>
  );
}

const WITHOUT: Record<Exclude<Answer["status"], "answered">, string> = {
  not_found: "I couldn’t find that in the documents. Ask your manager, or try other words.",
  unchecked: "The written answer didn’t pass its source check, so it isn’t shown. Try again, or read the closest passages below.",
  key: "Written answers are off, because the app’s key for its AI service is missing or was refused. The closest passages are below.",
  model: "Written answers are off, because the AI model the app uses isn’t available. The closest passages are below.",
  busy: "The AI service has too many requests right now. Wait a minute and ask again, or read the closest passages below.",
  slow: "The written answer took too long. Try again, or read the closest passages below.",
  down: "The written answer didn’t arrive. Try again, or read the closest passages below.",
  client: "Your company has reached today’s limit for written answers. The closest passages are below.",
  day: "Written answers have reached today’s limit. The closest passages are below.",
  month: "Written answers are paused until next month. The closest passages are below.",
};

async function Written({ question, passages, account, questionId }: { question: string; passages: FoundPassage[]; account: string; questionId: number }) {
  const answer = await ask(question, passages, account, questionId);
  if (answer.status !== "answered") {
    return (
      <>
        <p className="mt-3 text-lg">{WITHOUT[answer.status]}</p>
        {answer.status === "not_found" && <KeepQuestion question={question} />}
      </>
    );
  }
  return (
    <>
      <ul className="mt-3 space-y-4 border-l-4 border-spine pl-4 sm:pl-5">
        {answer.claims.map((c, i) => {
          const p = passages[c.source];
          return (
            <li key={i}>
              <p className="text-xl break-words">{c.text}</p>
              <p className="mt-0.5 text-sm break-words text-muted">
                Source: <a href={passageLink(p.documentId, c.from, c.to)} className="link text-ink">{p.title}</a>, {sourceOf(p, p.title)}
                {p.outOfDate && <strong className="font-semibold text-alarm"> (out of date)</strong>}
              </p>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-sm text-muted">{answer.quotedOnly ? "Quoted word for word. No AI model is connected to this copy." : "Written by AI from the passages below. Open the source before you act on it."}</p>
    </>
  );
}

function Passages({ passages, wordsOnly }: { passages: FoundPassage[]; wordsOnly: boolean }) {
  return (
    <section aria-labelledby="passages" className="mt-10">
      <h2 id="passages" className="text-xl font-bold">Closest passages</h2>
      <p className="mt-1 text-muted">
        These may not answer your question.{wordsOnly && " Search by meaning isn’t available right now, so they match your words only."}
      </p>
      <ol className="mt-4 space-y-4">
        {passages.map((p) => (
          <li key={p.id} className="page p-5 sm:p-6">
            <h3 className="text-lg font-bold break-words"><a href={passageLink(p.documentId, p.first, p.last)} className="link">{p.title}</a></h3>
            <p className="text-sm break-words text-muted">{sourceOf(p, p.title)}</p>
            {p.outOfDate && <p className="mt-1 text-sm font-semibold text-alarm">Out of date. A newer version replaced this document.</p>}
            <p className="mt-3 break-words whitespace-pre-line">{p.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
