import type { Metadata } from "next";
import { CancelPlan, ChoosePlan } from "@/components/choose-plan";
import { CancelInvite, DeleteMe, Invite, RemovePerson } from "@/components/people";
import { PlanSheet } from "@/components/plan-sheet";
import { Usage } from "@/components/usage";
import { currentSubscription, syncAccount } from "@/lib/billing";
import { isBigger, PLAN_KEYS, PLANS } from "@/lib/plans";
import { billingReady, testMode } from "@/lib/razorpay";
import { requireCompany, session } from "@/lib/session";
import { formatDate } from "@/lib/words";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

export default async function AccountPage() {
  const me = await requireCompany("/account");
  if (!me.manager) {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
        <h1 className="text-4xl font-bold">Account</h1>
        <p className="mt-4">You&rsquo;re signed in as <strong className="font-semibold break-words">{me.email}</strong>, staff at {me.name}. A manager looks after the plan and the people.</p>
        <section aria-labelledby="leave" className="mt-8"><h2 id="leave" className="text-xl font-bold">Leave</h2><DeleteMe note="This deletes your login. The company's documents stay." /></section>
      </main>
    );
  }
  if (billingReady()) await syncAccount(me.id);
  const db = await session();
  const [{ data: team }, { data: invites }, subscription] = await Promise.all([db.rpc("my_team").throwOnError(), db.rpc("my_invites").throwOnError(), currentSubscription(me.id)]);
  // The check above may have changed the plan, so read it from the newest state.
  const { data: now } = await db.rpc("my_workspace").single().throwOnError();
  const plan = now.plan as keyof typeof PLANS;
  const until = subscription?.paid_until ? formatDate(subscription.paid_until) : null;
  const lastManager = team.filter((p) => p.role === "manager").length === 1;
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
      <h1 className="text-4xl font-bold">Plan and people</h1>

      <section aria-labelledby="use" className="mt-8">
        <h2 id="use" className="text-xl font-bold">This month</h2>
        <div className="page mt-3 grid gap-x-8 gap-y-4 p-5 sm:grid-cols-3 sm:p-6">
          <Usage label="Documents" used={now.documents} limit={now.document_limit} />
          <Usage label="Questions" used={now.questions} limit={now.question_limit} />
          <Usage label="People" used={now.people} limit={now.people_limit} />
        </div>
        <p className="mt-2 text-sm text-muted">Questions start again at zero on the 1st of each month.</p>
      </section>

      <section aria-labelledby="plan" className="mt-10">
        <h2 id="plan" className="text-xl font-bold">Plan</h2>
        <p className="mt-1">
          {plan === "free" || !subscription ? `You're on ${PLANS[plan].name}.`
            : subscription.status === "pending" ? `You're on ${PLANS[plan].name}. The last payment failed, and Razorpay is trying again. Check the email they sent you.`
            : subscription.ends || subscription.status === "cancelled" ? `You're on ${PLANS[plan].name} until ${until}. It's canceled, so nothing more is charged.`
            : `You're on ${PLANS[plan].name}. The next payment is on ${until}.`}
          {plan === "free" && subscription?.status === "halted" && " Your paid plan stopped, because the payments failed. Choose it again to go on."}
        </p>
        {testMode() && <p className="mt-3 border-l-4 border-marker bg-white p-3 text-sm"><strong className="font-semibold">Payments are in test mode, so no money moves.</strong> Pay with the test card 4718 6091 0820 4366, any later date, any CVV and any code of 4 to 10 digits.</p>}
        <ul className="mt-4 grid gap-4 sm:grid-cols-3">
          {PLAN_KEYS.map((key) => (
            <PlanSheet key={key} plan={key}>
              {key === plan ? <p className="flex min-h-11 items-center font-semibold">Your plan</p>
                : key !== "free" && isBigger(key, plan) ? (billingReady() ? <ChoosePlan plan={key} name={PLANS[key].name} /> : <p className="flex min-h-11 items-center text-muted">Not on sale yet</p>)
                : <p className="flex min-h-11 items-center text-sm text-muted">Cancel your plan to move here.</p>}
            </PlanSheet>
          ))}
        </ul>
        {plan !== "free" && isBigger("business", plan) && billingReady() && <p className="mt-3 text-sm text-muted">A bigger plan starts right away and replaces this one. The rest of the month you paid for isn&rsquo;t refunded.</p>}
        {subscription && ["active", "pending"].includes(subscription.status) && !subscription.ends && <div className="mt-3"><CancelPlan until={subscription.status === "active" ? until : null} /></div>}
      </section>

      <section aria-labelledby="people" className="mt-10">
        <h2 id="people" className="text-xl font-bold">People</h2>
        <p className="mt-1 text-muted">Staff read documents and ask. Managers also add documents, see managers-only ones, and look after this page.</p>
        <div className="page mt-3 px-4 py-2 sm:px-6">
          <ul className="divide-y divide-rule">
            {team.map((p) => (
              <li key={p.user_id} className="flex min-h-14 flex-wrap items-center justify-between gap-x-6 py-1.5">
                <span className="min-w-0"><span className="font-semibold break-words">{p.email}</span>{p.is_me && " (you)"}<span className="block text-sm text-muted">{p.role === "manager" ? "Manager" : "Staff"}</span></span>
                {!p.is_me && <RemovePerson id={p.user_id} email={p.email} />}
              </li>
            ))}
            {invites.map((i) => (
              <li key={i.id} className="flex min-h-14 flex-wrap items-center justify-between gap-x-6 py-1.5">
                <span>Open invite<span className="block text-sm text-muted">As {i.role}, works until {formatDate(i.expires_at)}</span></span>
                <CancelInvite id={i.id} role={i.role} />
              </li>
            ))}
          </ul>
        </div>
        <Invite full={now.people + invites.length >= now.people_limit} />
      </section>

      <section aria-labelledby="delete" className="mt-10">
        <h2 id="delete" className="text-xl font-bold">Delete</h2>
        <DeleteMe note={lastManager
          ? `This deletes ${me.name} with ${now.documents} ${now.documents === 1 ? "document" : "documents"}, everyone's access and any paid plan. There is no refund, and nobody can bring it back.`
          : "This deletes your login. The company, its documents and its plan stay with the other managers."} />
      </section>
    </main>
  );
}
