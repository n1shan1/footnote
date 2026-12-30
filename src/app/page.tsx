import Link from "next/link";
import type { CSSProperties } from "react";
import { AskTheBinder } from "@/components/landing/ask-the-binder";
import { PolicyOverlap, RoleComparison, UnansweredExample } from "@/components/landing/binder-spreads";
import { BinderScene } from "@/components/landing/binder-scene";
import { Tilt } from "@/components/landing/tilt";
import { Words } from "@/components/landing/words";
import { PlanSheet } from "@/components/plan-sheet";
import { contactUrl } from "@/lib/contact";
import { dataUse } from "@/lib/data-use";
import { providerName } from "@/lib/model";
import { PLAN_KEYS, PLANS } from "@/lib/plans";
import { billingReady, testMode } from "@/lib/razorpay";

export const dynamic = "force-dynamic";

const STEPS = [
  ["It starts with a question", "Your PDF, Word and Markdown files are already in the binder. Scans without selectable text can’t be read yet."],
  ["Managers-only files leave first", "If a member of staff is asking, database rules take those files out before search looks at anything."],
  ["Five passages come forward", "Search matches the words and the meaning, and keeps the five closest passages."],
  ["One paragraph has the answer", "The answer links to it, marked in the document. On PDFs you can open the original page."],
  ["Code checks it before you see it", "Every quote must be in the source and every number must match. If not, the answer is rejected."],
] as const;
const TABS = ["#f2b84b", "#9ccbb3", "#eb9c88", "#a9bee3"];

const WRITER = {
  nim: "An open model, run with NVIDIA NIM, writes the answers.",
  claude: "Claude, made by Anthropic, writes the answers.",
  scripted: "This copy runs in test mode, so no AI writes the answers.",
};

const QUESTIONS = [
  [
    "Which AI does it use, and where does document text go?",
    `${WRITER[providerName()]} ${dataUse()}`,
  ],
  [
    "How good are the answers?",
    "In our own small test with one model, 37 of 40 answers cited the right passage, three questions got no answer, and nothing was made up for 10 questions the documents don’t cover. Other models can do better or worse. Code checks every quote and number against the source before you see an answer.",
  ],
  [
    "Who can see my documents?",
    "Only the people you invite. You can keep a document for managers only. Your files stay until you delete them, and deleting your company deletes them all.",
  ],
  [
    "How do I pay, and how do I stop?",
    `Monthly, through Razorpay. You can cancel on the account page at any time, and you keep the plan until the end of the month you paid for.${billingReady() ? (testMode() ? " Payments are in test mode right now, so no money moves." : "") : " Paid plans aren’t on sale yet."}`,
  ],
  [
    "What happens when I reach a limit?",
    "You can still open and read every document. New questions wait until the 1st of the month, or until you move to a bigger plan. Asking the same thing again within 15 minutes doesn’t count twice, and neither does a question the app couldn’t handle.",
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
        <div className={`${wrap} flex min-h-14 items-center justify-between gap-3 py-2`}>
          <p className="text-base font-bold sm:text-lg">Footnote</p>
          <div className="flex items-center gap-5">
            <nav aria-label="Page" className="hidden gap-5 sm:flex">
              <a href="#how" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:decoration-2">
                How it works
              </a>
              <a href="#plans" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:decoration-2">
                Plans
              </a>
            </nav>
            <Link href="/sign-in" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:decoration-2">
              Sign in
            </Link>
            <Link
              href="/sign-up"
              className="inline-flex min-h-11 items-center justify-center rounded-[5px] bg-white px-3.5 py-2 text-center text-sm font-semibold text-spine-dark transition-colors hover:bg-board"
            >
              Start free
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-x-clip">
        <section className="relative overflow-clip">
          <div aria-hidden="true" className="edge-tabs">{Array.from({ length: 12 }, (_, i) => <span key={i} style={{ background: TABS[i % 4], animationDelay: `${300 + i * 60}ms` }} />)}</div>
          <div className={`${wrap} relative grid items-start gap-10 pt-8 pb-14 lg:min-h-[calc(100svh-4rem)] lg:grid-cols-[1fr_1.05fr] lg:content-center lg:gap-14 lg:py-10`}>
          <div>
            <h1 className="text-[2.7rem] leading-[1.02] font-bold text-ink sm:text-7xl">
              <Words>Ask the handbook.</Words>{" "}
              <span className="headline-mark"><Words>See the paragraph.</Words></span>
            </h1>
            <p className="mt-4 max-w-[44ch] text-lg text-ink">
              Staff ask a question in plain words and get an answer with the exact paragraph it came from. If the documents don’t say, the app says so.
            </p>
            <div className="mt-6">
              <Link href="/sign-up" className="button">
                Start free
              </Link>
            </div>
            <p className="mt-3 max-w-[44ch] text-sm text-muted">
              {PLANS.free.documents} documents and {PLANS.free.questions} questions a month, no card needed. You can start with 12 made-up documents before you add your own.
              {providerName() === "scripted" && " This copy runs in test mode: it repeats matching sentences and doesn’t use AI."}
            </p>
          </div>
          <Tilt most={3}><AskTheBinder /></Tilt>
          </div>
        </section>

        <section id="how" aria-labelledby="how-heading" className="bg-spine text-white">
          <div className={`${wrap} pt-16 sm:pt-28`}><h2 id="how-heading" className="words-on-scroll text-[2.9rem] leading-none font-bold sm:text-8xl"><Words>Twelve documents. One paragraph.</Words></h2></div>
          <BinderScene steps={STEPS} />
        </section>

        <section className="border-y border-rule bg-white py-14 sm:py-20">
          <div className={`${wrap} grid items-center gap-x-14 gap-y-10 lg:grid-cols-[1.15fr_1fr]`}>
            <div className="lg:order-2">
              <h2 className={`${heading} text-ink`}>It knows which policy is out of date.</h2>
              <p className="mt-4 max-w-[44ch] text-lg text-ink">
                Older versions rank lower in search and carry a note that points to the newer policy.
              </p>
              <p className="mt-3 max-w-[44ch] text-base text-muted">
                Both stay readable. In this example, agreements signed before January 5, 2026 keep the 2024 terms.
              </p>
            </div>
            <div className="lg:order-1">
              <PolicyOverlap />
            </div>
          </div>
        </section>

        <section className="py-14 sm:py-20">
          <div className={wrap}>
            <div className="max-w-[56ch]">
              <h2 className={`${heading} text-ink`}>Same question, two people.</h2>
              <p className="mt-4 text-lg text-ink">
                Database rules remove managers-only documents before search ranks anything, so no text of theirs reaches the AI.
              </p>
            </div>
            <RoleComparison />
          </div>
        </section>

        <section className="border-y border-rule bg-white py-14 sm:py-20">
          <div className={`${wrap} grid items-start gap-x-14 gap-y-8 lg:grid-cols-[1fr_1.15fr]`}>
            <div>
              <h2 className={`${heading} text-ink`}>It says when it doesn’t know.</h2>
              <p className="mt-4 max-w-[44ch] text-lg text-ink">
                Code checks every claim’s quote and every number against the source. If one can’t be found, the whole answer is rejected and you still see the passages.
              </p>
            </div>
            <UnansweredExample />
          </div>
        </section>

        <section id="plans" className="scroll-mt-4 py-14 sm:py-20">
          <div className={wrap}>
            <h2 className={`${heading} text-ink`}>Start free. Pay when it earns its place.</h2>
            <p className="mt-4 max-w-[56ch] text-lg text-ink">Every plan has the same features: sources for every answer, managers-only documents and the list of unanswered questions.</p>
            {billingReady() && testMode() && <p className="mt-3 text-muted">Payments are in test mode right now, so no money moves.</p>}
            <ul className="plan-sheets mt-8 grid gap-5 sm:grid-cols-3">
              {PLAN_KEYS.map((key) => (
                <PlanSheet key={key} plan={key}>
                  <Link href="/sign-up" className={key === "free" ? "button w-full" : "button-secondary w-full"}>{key === "free" ? "Start free" : billingReady() ? "Start free, then upgrade" : "Start free for now"}</Link>
                </PlanSheet>
              ))}
            </ul>

            <h2 className="mt-14 text-2xl font-bold text-ink">Questions</h2>
            <dl className="mt-6 grid gap-x-12 gap-y-6 sm:grid-cols-2">
              {QUESTIONS.map(([question, answer]) => (
                <div key={question} className="border-t border-rule pt-4">
                  <dt className="text-lg font-semibold text-ink">{question}</dt>
                  <dd className="mt-1.5 max-w-[54ch] text-base text-muted">{answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="relative overflow-clip bg-board">
          <div aria-hidden="true" className="foot-tabs">{Array.from({ length: 12 }, (_, i) => <span key={i} style={{ background: TABS[i % 4], "--i": i } as CSSProperties} />)}</div>
          <div className={`${wrap} relative pt-20 pb-44 sm:pt-32 sm:pb-56`}>
          <h2 className="words-on-scroll max-w-[13ch] text-[2.9rem] leading-none font-bold text-ink sm:text-8xl"><Words>Stop answering it twice.</Words></h2>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/sign-up" className="button">
              Start free
            </Link>
            {contact && (
              <a href={contact} className="button-secondary">
                Ask for one like this
              </a>
            )}
          </div>
          </div>
        </section>
      </main>
    </>
  );
}
