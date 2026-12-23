import Link from "next/link";
import { AskTheBinder } from "@/components/landing/ask-the-binder";
import { contactUrl } from "@/lib/contact";
import { providerName } from "@/lib/model";

export const dynamic = "force-dynamic";

const SAFEGUARDS = [
  [
    "The documents don’t answer",
    "It says it couldn’t find an answer, shows any close passages, and records the question for a manager to see.",
  ],
  [
    "A policy was replaced",
    "Older versions rank lower in search and carry a note pointing to the newer policy.",
  ],
  [
    "Staff ask about a managers-only document",
    "Database rules remove manager documents before search ranks anything, so no text ever reaches the AI.",
  ],
  [
    "A claim’s quote can’t be found in the source",
    "The whole answer is rejected, because leaving out one claim could hide an exception. You still see the passages.",
  ],
  [
    "The file is a scan with no text",
    "Scans can’t be read yet. Unreadable pages are listed on the document and flagged on the admin page.",
  ],
] as const;

const STEPS = [
  [
    "Upload your documents",
    "Add PDF, Word or Markdown files. A manager can mark a file as managers only, and staff never see it.",
  ],
  [
    "Ask in plain words",
    "Staff type a question. Search finds the five closest passages by keyword and meaning, after filtering out anything they can’t read.",
  ],
  [
    "Open the source",
    "Each claim in the answer links to the marked paragraph, and on PDFs you can open the original page to check it yourself.",
  ],
  [
    "Fix the gaps from the admin page",
    "The admin page lists every question that got no answer and every scanned page with no text, so you know what to add or replace.",
  ],
] as const;

const COMPARISON = [
  [
    "Documents",
    "12 made-up files for Harrow & Pike Roofing, loaded by script.",
    "Your own handbooks, guides, and policies, managed by your team.",
  ],
  [
    "Sign-in and roles",
    "No sign-in. Visitors can switch between staff and manager to test both views.",
    "Real staff accounts where only an administrator can set who is a manager.",
  ],
  [
    "Large files",
    "Files stay in the database, up to 4 MB each and roughly 100 pages.",
    "Can move to dedicated file storage for bigger manuals and larger archives.",
  ],
  [
    "Scanned pages",
    "Pages without selectable text are skipped and listed as unreadable.",
    "Text recognition can be added for scanned paper.",
  ],
] as const;

const QUESTIONS = [
  [
    "Which AI does it use, and where does document text go?",
    "Claude, made by Anthropic, writes the answers. It may receive the question and the five closest passages, never the whole document. The search model runs on the app’s own backend.",
  ],
  [
    "How good are the answers?",
    "Claude’s answers haven’t been tested yet, so their quality on real questions isn’t known. In our own small test, search put the right passage in the top five for 39 of 40 questions. Code checks every quote and number against the source before you see an answer.",
  ],
  [
    "Who can see files I upload in the demo?",
    "Only you. Your first upload starts a private visitor session, and an hourly job deletes uploaded files after 24 hours. Don’t upload confidential files to the demo.",
  ],
  [
    "What file types and sizes work?",
    "PDF, Word, and Markdown files up to 4 MB and 400 passages, which is roughly 100 full pages. Scanned pages without selectable text can’t be read yet.",
  ],
] as const;

const wrap = "mx-auto w-full max-w-6xl px-4 sm:px-6";
const heading = "text-3xl leading-[1.08] font-bold sm:text-[2.65rem]";

export default function Home() {
  const contact = contactUrl();

  return (
    <>
      <header className="border-b border-spine-dark bg-spine text-white">
        <div className={`${wrap} flex min-h-14 flex-wrap items-center justify-between gap-x-6 gap-y-1 py-1`}>
          <p className="text-lg font-bold">Document chat</p>
          <nav aria-label="Page" className="flex gap-5">
            <a href="#how" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:decoration-2">
              How it works
            </a>
            <a href="#your-version" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:decoration-2">
              Your version
            </a>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className={`${wrap} grid items-start gap-10 pt-8 pb-16 lg:grid-cols-[5fr_7fr] lg:gap-12 lg:pt-12 lg:pb-24`}>
          <div>
            <h1 className="text-[2.45rem] leading-[1.05] font-bold text-ink sm:text-5xl">
              Ask the handbook. See the paragraph.
            </h1>
            <p className="mt-5 max-w-[44ch] text-lg text-ink">
              Staff ask a question in plain words and get an answer with the exact paragraph it came from. If the documents don’t say, the app says so.
            </p>
            <div className="mt-7">
              <Link href="/library" className="button">
                Ask the sample documents
              </Link>
            </div>
            <p className="mt-4 max-w-[44ch] text-sm text-muted">
              No sign-up. 12 made-up company documents are ready to ask, one of them for managers only.{providerName() === "scripted" && " This copy runs in test mode: it repeats matching sentences and doesn’t use AI."}
            </p>
          </div>
          <AskTheBinder />
        </section>

        <section className="border-y border-rule bg-white py-16 sm:py-24">
          <div className={`${wrap} grid gap-x-16 gap-y-8 lg:grid-cols-[1fr_1.6fr]`}>
            <div>
              <h2 className={heading}>It says when it doesn’t know.</h2>
              <p className="mt-4 max-w-[42ch] text-lg text-muted">
                Code checks every claim and every number against the retrieved passages before anyone reads the answer.
              </p>
            </div>
            <dl>
              {SAFEGUARDS.map(([situation, outcome]) => (
                <div key={situation} className="grid gap-x-8 gap-y-1 border-t border-rule py-5 last:border-b sm:grid-cols-2">
                  <dt className="font-semibold text-ink">{situation}</dt>
                  <dd className="text-muted">{outcome}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="how" className="scroll-mt-4 bg-spine py-16 text-white sm:py-24">
          <div className={`${wrap} grid gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.6fr]`}>
            <div>
              <h2 className={heading}>How it works</h2>
              <p className="mt-4 max-w-[40ch] text-lg text-board">
                From adding a handbook to spotting what is missing from your files.
              </p>
            </div>
            <ol className="grid gap-7 sm:grid-cols-2 sm:gap-x-10 sm:gap-y-8">
              {STEPS.map(([step, detail], index) => (
                <li key={step} className="grid grid-cols-[2rem_1fr] gap-x-3 border-t border-white/25 pt-5">
                  <span aria-hidden="true" className="text-2xl leading-none font-bold text-white">
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="text-xl font-semibold text-white">{step}</h3>
                    <p className="mt-1.5 text-board">{detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="your-version" className="scroll-mt-4 border-b border-rule bg-white py-16 sm:py-24">
          <div className={wrap}>
            <h2 className={heading}>What changes in your version</h2>
            <div
              aria-hidden="true"
              className="mt-8 hidden grid-cols-[13rem_1fr_1fr] gap-x-8 border-b-2 border-ink pb-2 font-semibold text-ink sm:grid"
            >
              <span />
              <span>In this demo</span>
              <span>In your version</span>
            </div>
            <dl className="mt-6 sm:mt-0">
              {COMPARISON.map(([part, demo, yours]) => (
                <div key={part} className="grid gap-x-8 gap-y-1 border-b border-rule py-4 sm:grid-cols-[13rem_1fr_1fr]">
                  <dt className="font-bold text-ink">{part}</dt>
                  <dd className="text-muted">
                    <span className="font-semibold text-ink sm:sr-only">In this demo: </span>
                    {demo}
                  </dd>
                  <dd className="text-ink">
                    <span className="font-semibold sm:sr-only">In your version: </span>
                    {yours}
                  </dd>
                </div>
              ))}
            </dl>

            <h2 className="mt-14 text-2xl font-bold text-ink">Questions</h2>
            <dl className="mt-5 grid gap-x-16 gap-y-7 sm:grid-cols-2">
              {QUESTIONS.map(([question, answer]) => (
                <div key={question}>
                  <dt className="text-lg font-semibold text-ink">{question}</dt>
                  <dd className="mt-1 max-w-[54ch] text-muted">{answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className={`${wrap} flex flex-wrap items-center justify-between gap-x-12 gap-y-6 py-14 sm:py-20`}>
          <h2 className={`${heading} max-w-[20ch] text-ink`}>Try asking the sample documents.</h2>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/library" className="button">
              Ask the sample documents
            </Link>
            {contact && (
              <a href={contact} className="button-secondary">
                Ask for one like this
              </a>
            )}
          </div>
        </section>
      </main>
    </>
  );
}
