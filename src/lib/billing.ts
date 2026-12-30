import "server-only";
import { admin } from "./admin";
import { isPaidPlan } from "./plans";
import { cancelSubscription, fetchSubscription } from "./razorpay";

const OVER = "(cancelled,completed,expired)"; // Razorpay's spelling. These never change again.

/**
 * Copies a subscription's current state from Razorpay. It doesn't matter who noticed a change, how often, or in which order.
 * Returns the state, or null if the subscription isn't one of ours.
 */
export async function sync(id: string, timeoutMs?: number): Promise<string | null> {
  const s = await fetchSubscription(id, timeoutMs);
  const { account_id, plan } = Array.isArray(s.notes) ? {} as Record<string, undefined> : s.notes;
  if (!account_id || !isPaidPlan(plan)) return null;
  await admin().rpc("save_subscription", { p_id: s.id, p_account: account_id, p_plan: plan, p_status: s.status, p_current_end: (s.current_end ? new Date(s.current_end * 1000).toISOString() : null) as string }).throwOnError();
  if (s.status === "active") await endOlder(account_id, s.id);
  return s.status;
}

/** Someone who moves to a bigger plan must not keep paying for the smaller one. */
async function endOlder(account: string, newest: string) {
  const { data } = await admin().from("subscription").select("id, status, created_at").eq("account_id", account).throwOnError();
  const started = data.find((s) => s.id === newest)?.created_at;
  for (const old of data) {
    if (!started || old.id === newest || old.created_at >= started || !["active", "pending", "authenticated", "halted"].includes(old.status)) continue;
    try {
      await cancelSubscription(old.id, "now");
      await admin().from("subscription").update({ status: "cancelled" }).eq("id", old.id).throwOnError();
    } catch (error) {
      console.error(`Couldn't end the older subscription ${old.id}. The next sync tries again:`, error instanceof Error ? error.message : error);
    }
  }
}

/** Looks again at every subscription that can still change. A failure only means the page shows what was known before. */
export async function syncAccount(account: string) {
  const { data } = await admin().from("subscription").select("id").eq("account_id", account).not("status", "in", OVER).order("created_at", { ascending: false }).limit(5).throwOnError();
  for (const result of await Promise.allSettled(data.map((s) => sync(s.id, 4000)))) {
    if (result.status === "rejected") console.error("Couldn't check a subscription:", result.reason instanceof Error ? result.reason.message : result.reason);
  }
}

/** The subscription that matters most to show: one that is paid for or being paid, or else none. */
export async function currentSubscription(account: string) {
  const { data } = await admin().from("subscription").select("id, plan, status, paid_until, ends").eq("account_id", account).in("status", ["active", "pending", "halted", "cancelled"])
    .order("created_at", { ascending: false }).throwOnError();
  const now = Date.now(), paid = (s: { paid_until: string | null }) => !!s.paid_until && Date.parse(s.paid_until) > now;
  return data.find((s) => s.status === "active" || s.status === "pending" || (s.status === "cancelled" && paid(s))) ?? data.find((s) => s.status === "halted") ?? null;
}
