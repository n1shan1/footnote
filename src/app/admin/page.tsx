import type { Metadata } from "next";
import { DismissQuestion } from "@/components/dismiss-question";
import { myRole } from "@/lib/session";
import { listDocuments, listUnanswered } from "@/lib/store";
import { formatTime } from "@/lib/words";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function AdminPage() {
  if ((await myRole()) !== "manager") {
    return (
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold">This page is for managers</h1>
        <p className="mt-3">To try it in this demo, choose &ldquo;Switch to manager&rdquo; at the top.</p>
      </main>
    );
  }
  const [documents, questions] = await Promise.all([listDocuments(), listUnanswered()]);
  const failed = documents.filter((d) => d.status === "failed" || d.status === "stalled");
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
      <h1 className="text-4xl font-bold">Admin</h1>
      <section aria-labelledby="questions" className="mt-8">
        <h2 id="questions" className="text-xl font-bold">Questions without an answer</h2>
        <p className="mt-1 text-muted">The documents didn&rsquo;t cover these. They show what to write next.</p>
        {questions.length ? (
          <ul className="page mt-3 divide-y divide-rule">
            {questions.map((q) => (
              <li key={q.id} className="flex flex-wrap items-center justify-between gap-x-6 px-4 py-3 sm:px-6">
                <span className="min-w-0">
                  <span className="block text-lg font-semibold break-words">{q.question}</span>
                  <span className="block text-sm text-muted">Asked {q.times === 1 ? "once" : `${q.times} times`}, last on {formatTime(q.asked_at)}</span>
                </span>
                <DismissQuestion id={q.id} question={q.question} />
              </li>
            ))}
          </ul>
        ) : <p className="page mt-3 p-5 sm:px-6">None yet. Ask something the documents don&rsquo;t cover, such as &ldquo;Do we test staff for drugs?&rdquo;</p>}
      </section>
      <section aria-labelledby="files" className="mt-10">
        <h2 id="files" className="text-xl font-bold">Files that couldn&rsquo;t be read</h2>
        <p className="mt-1 text-muted">Nobody can find these in a search until they&rsquo;re fixed.</p>
        {failed.length ? (
          <ul className="page mt-3 divide-y divide-rule">
            {failed.map((d) => (
              <li key={d.id} className="px-4 py-3 sm:px-6">
                <p className="text-lg font-semibold break-words">{d.filename}</p>
                <p className="break-words text-alarm">{d.error ?? "Reading this file stopped part way."}</p>
                <p className="flex flex-wrap items-center gap-x-5 text-sm text-muted"><a href={`/documents/${d.id}/file`} className="link inline-flex min-h-11 items-center">Open the file</a>{d.mine ? "Your upload. Try again or delete it from the documents page." : "Company document"}</p>
              </li>
            ))}
          </ul>
        ) : <p className="page mt-3 p-5 sm:px-6">Every file has been read.</p>}
      </section>
    </main>
  );
}
