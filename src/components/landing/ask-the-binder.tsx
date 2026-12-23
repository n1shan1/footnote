"use client";

import { useState } from "react";

type QuestionId = "quote" | "deposit" | "wifi" | "wage";
type Role = "staff" | "manager";

interface PageQuote {
  source: string;
  tabLabel: string;
  tabColor: string;
  highlighted: string;
  after?: string;
  next?: string;
  note?: string;
}

interface QuestionEntry {
  id: QuestionId;
  prompt: string;
}

const QUESTIONS: readonly QuestionEntry[] = [
  { id: "quote", prompt: "Can I start a job without a signed quote?" },
  { id: "deposit", prompt: "When does a customer get the full deposit back?" },
  { id: "wifi", prompt: "What is the wifi password at the office?" },
  { id: "wage", prompt: "What is the starting hourly wage for a technician?" },
];

const PAGES: Record<Exclude<QuestionId, "wifi" | "wage">, { answer: string; page: PageQuote }> = {
  quote: {
    answer: "Don’t start a job without a signed quote.",
    page: {
      source: "Quotes and agreements, page 1, Signed quotes and starting work",
      tabLabel: "Quotes",
      tabColor: "#f2b84b",
      highlighted: "Don’t start a job without a signed quote.",
      after: " The signature can be on paper or in the online portal. A text message or a spoken yes isn’t enough.",
    },
  },
  deposit: {
    answer:
      "A customer who cancels within 14 days of paying a deposit gets the full deposit back, as long as no special-order materials have been bought.",
    page: {
      source: "Refund policy 2026, Deposits",
      tabLabel: "Refunds",
      tabColor: "#9ccbb3",
      highlighted:
        "A customer who cancels within 14 days of paying a deposit gets the full deposit back, as long as no special-order materials have been bought.",
      next:
        "After 14 days, or once special-order materials have been bought, we keep the cost of those materials and refund the rest of the deposit.",
      note: "The 2024 policy is still there, marked as out of date.",
    },
  },
};

const MANAGER_WAGE = {
  answer: "The starting hourly wage for a technician is $24.",
  page: {
    source: "Manager guide to pay and conduct, Pay bands",
    tabLabel: "Pay",
    tabColor: "#eb9c88",
    highlighted: "The starting hourly wage for a technician is $24.",
  } satisfies PageQuote,
};

const NO_ANSWER = "I couldn’t find that in the documents. Ask the office, or try other words.";

function resolveOutcome(id: QuestionId, role: Role): { answer: string; page?: PageQuote; emptyNote?: string } {
  if (id === "quote" || id === "deposit") {
    return PAGES[id];
  }
  if (id === "wifi") {
    return {
      answer: NO_ANSWER,
      emptyNote: "The question goes on a list, so a manager can see what’s missing.",
    };
  }
  if (role === "manager") {
    return MANAGER_WAGE;
  }
  return {
    answer: NO_ANSWER,
  };
}

/** Interactive sample of asking the binder and seeing the highlighted source paragraph. */
export function AskTheBinder() {
  const [selected, setSelected] = useState<QuestionId>("quote");
  const [role, setRole] = useState<Role>("staff");

  const outcome = resolveOutcome(selected, role);
  const sweepKey = selected === "wage" ? `${selected}-${role}` : selected;

  return (
    <div>
      <div role="group" aria-label="Sample questions" className="grid gap-2 sm:grid-cols-2">
        {QUESTIONS.map((q) => (
          <button
            key={q.id}
            type="button"
            aria-pressed={selected === q.id}
            onClick={() => setSelected(q.id)}
            className="binder-btn min-h-11 rounded-[5px] px-3.5 py-2.5 text-left text-sm leading-snug font-semibold"
          >
            {q.prompt}
          </button>
        ))}
      </div>

      <div className="mt-5 lg:min-h-[21rem]">
        {selected === "wage" && (
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-muted">Viewing as:</span>
            <div role="group" aria-label="Role" className="inline-flex gap-1.5">
              <button
                type="button"
                aria-pressed={role === "staff"}
                onClick={() => setRole("staff")}
                className="binder-btn min-h-11 rounded-[5px] px-3 py-1.5 text-sm font-semibold"
              >
                Staff
              </button>
              <button
                type="button"
                aria-pressed={role === "manager"}
                onClick={() => setRole("manager")}
                className="binder-btn min-h-11 rounded-[5px] px-3 py-1.5 text-sm font-semibold"
              >
                Manager
              </button>
            </div>
          </div>
        )}

        <p role="status" className="text-base leading-snug font-semibold text-ink">
          {outcome.answer}
        </p>

        {outcome.page ? (
          <div className="hinge mt-4 sm:mr-28">
            <div key={sweepKey} className="turn page relative border border-rule p-5 sm:p-6">
              <span
                style={{ background: outcome.page.tabColor }}
                className="mb-3 inline-block rounded-sm px-2.5 py-1 text-sm font-semibold text-ink sm:absolute sm:top-4 sm:left-full sm:mb-0 sm:w-26 sm:rounded-l-none sm:rounded-r-md sm:px-3 sm:py-1.5"
              >
                {outcome.page.tabLabel}
              </span>
              <p className="text-sm font-semibold text-muted">{outcome.page.source}</p>
              <p className="mt-3 text-base leading-relaxed text-ink">
                <span key={sweepKey} className="binder-highlight">
                  {outcome.page.highlighted}
                </span>
                {outcome.page.after}
              </p>
              {outcome.page.next && <p className="mt-3 text-base leading-relaxed text-ink">{outcome.page.next}</p>}
            </div>
            {outcome.page.note && (
              <p className="mt-2.5 text-sm text-muted">{outcome.page.note}</p>
            )}
          </div>
        ) : (
          outcome.emptyNote && (
            <p className="mt-3 border-l-2 border-field pl-3 text-sm text-muted">{outcome.emptyNote}</p>
          )
        )}
      </div>

      <p className="mt-4 text-sm text-muted">
        These answers and passages are quoted from the sample documents.
      </p>
    </div>
  );
}
