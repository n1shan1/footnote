import type { ReactNode } from "react";
import { formatNumber, formatPrice, PLANS, type Plan } from "@/lib/plans";

const TABS: Record<Plan, string> = { free: "#9ccbb3", starter: "#f2b84b", business: "#eb9c88" };

/** One plan as a page with an index tab. The landing page and the account page share it. */
export function PlanSheet({ plan, level: Heading = "h3", children }: { plan: Plan; level?: "h3" | "h4"; children: ReactNode }) {
  const { name, price, documents, questions, people } = PLANS[plan];
  return (
    <li className="flex flex-col">
      <Heading className="self-start rounded-t-md px-4 pt-2 pb-1.5 text-lg font-bold text-ink" style={{ background: TABS[plan] }}>{name}</Heading>
      <div className="page flex flex-1 flex-col rounded-tl-none p-5">
        <p><span className="text-3xl font-bold">{formatPrice(price)}</span>{price > 0 && <span className="text-muted"> a month</span>}</p>
        <ul className="mt-3 mb-5 space-y-1">
          <li>{formatNumber(documents)} documents</li>
          <li>{formatNumber(questions)} questions a month</li>
          <li>{people} people</li>
        </ul>
        <div className="mt-auto">{children}</div>
      </div>
    </li>
  );
}
