/** Overlapping 2024 and 2026 refund policy pages; visual artifact paired with adjacent prose. */
export function PolicyOverlap() {
  return (
    <div aria-hidden="true" inert className="relative mx-auto w-full max-w-lg pb-2 sm:pr-24">
      <div className="policy-back page border border-rule p-5 sm:mr-10 sm:-rotate-2 sm:p-6 sm:pb-14">
        <p className="text-sm font-semibold text-muted">Refund policy 2024</p>
        <p className="mt-0.5 text-sm font-semibold text-ink">Deposits</p>
        <p className="swipe mt-3 border-l-2 border-alarm pl-3 text-sm font-semibold text-alarm">
          This document is out of date. It was replaced by Refund policy 2026.
        </p>
        <p className="mt-3 text-base leading-relaxed text-muted">
          A customer who cancels within 7 days of paying a deposit gets the full deposit back. After 7 days, the deposit is not refunded.
        </p>
      </div>

      <div className="policy-front page relative z-10 mt-4 border border-field p-5 shadow-[0_6px_18px_rgba(24,35,28,0.08)] sm:-mt-10 sm:ml-10 sm:p-6">
        <span
          style={{ background: "#9ccbb3" }}
          className="mb-3 inline-block rounded-sm px-2.5 py-1 text-sm font-semibold text-ink sm:absolute sm:top-4 sm:left-full sm:mb-0 sm:w-22 sm:rounded-l-none sm:rounded-r-md sm:px-3 sm:py-1.5"
        >
          Refunds
        </span>
        <p className="text-sm font-semibold text-muted">Refund policy 2026</p>
        <p className="mt-0.5 text-sm font-semibold text-ink">Deposits</p>
        <p className="mt-3 text-base leading-relaxed text-ink">
          <span className="sweep">
            A customer who cancels within 14 days of paying a deposit gets the full deposit back, as long as no special-order materials have been bought.
          </span>
        </p>
      </div>
    </div>
  );
}

/** Side-by-side comparison of the same wage question asked by staff versus a manager. */
export function RoleComparison() {
  return (
    <div className="mt-8">
      <div className="border-y border-rule bg-white px-5 py-4">
        <p className="text-sm font-semibold text-muted">Question asked</p>
        <p className="mt-1 text-lg font-semibold text-ink">What is the starting hourly wage for a technician?</p>
      </div>

      <div className="hinge mt-6 grid gap-6 md:grid-cols-2">
        <div className="hinge-left page border border-rule p-5 sm:p-6">
          <h3 className="text-lg font-bold text-ink">Staff view</h3>
          <p className="mt-3 border-l-2 border-field pl-3.5 text-base font-semibold text-ink">
            I couldn’t find that in the documents. Ask the office, or try other words.
          </p>
          <p className="mt-3 text-sm text-muted">
            The pay guide is for managers only, so search can’t find it for staff.
          </p>
        </div>

        <div className="hinge-right page border border-rule p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-bold text-ink">Manager view</h3>
            <span style={{ background: "#eb9c88" }} className="rounded-sm px-2.5 py-0.5 text-sm font-semibold text-ink">
              Pay
            </span>
          </div>
          <p className="mt-3 text-base leading-relaxed text-ink">
            <span className="sweep px-1 py-0.5">
              The starting hourly wage for a technician is $24.
            </span>
          </p>
          <p className="mt-3 text-sm text-muted">Source: Manager guide to pay and conduct, Pay bands</p>
        </div>
      </div>
    </div>
  );
}

const UNANSWERED_ROWS = [
  "What is the wifi password at the office?",
  "Do we test staff for drugs?",
] as const;

/** Sample admin list of questions the documents did not cover. */
export function UnansweredExample() {
  return (
    <div className="border border-rule bg-board p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-xl font-bold text-ink">Questions without an answer</h3>
        <span className="text-sm font-semibold text-muted">Example from the admin page</span>
      </div>
      <p className="mt-2 text-base text-ink">
        The documents didn’t cover these. They show what to write next.
      </p>
      <ul className="mt-4 divide-y divide-rule border border-rule bg-white">
        {UNANSWERED_ROWS.map((question) => (
          <li key={question} className="px-4 py-3 text-base font-semibold text-ink">
            <span className="swipe block">{question}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
