import { createHmac, timingSafeEqual } from "node:crypto";

// Razorpay's API for monthly subscriptions. The server and the scripts use it. The key's secret must never reach the browser.

export class RazorpayError extends Error {
  /** Empty if no reply came. */
  status?: number;
}
/** True if Razorpay answered that it doesn't have this, for example because it was made with another key. */
export const isMissing = (error: unknown) => error instanceof RazorpayError && (error.status === 400 || error.status === 404);

export interface Subscription { id: string; status: string; plan_id: string; current_end: number | null; notes: Record<string, string> | [] }

export const billingReady = () => !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
/** With test keys, no money moves. */
export const testMode = () => !!process.env.RAZORPAY_KEY_ID?.startsWith("rzp_test_");

async function call<T>(method: "GET" | "POST", path: string, body?: object, timeoutMs = 10_000): Promise<T> {
  const { RAZORPAY_KEY_ID: id, RAZORPAY_KEY_SECRET: secret, RAZORPAY_BASE_URL: base } = process.env;
  if (!id || !secret) throw new RazorpayError("RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET is empty.");
  let response: Response, text: string;
  try {
    response = await fetch(`${base || "https://api.razorpay.com/v1"}${path}`, {
      method, headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, "Content-Type": "application/json" },
      body: body && JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs), cache: "no-store",
    });
    text = await response.text();
  } catch (error) {
    throw new RazorpayError(`Razorpay didn't answer ${method} ${path}: ${error instanceof Error ? error.message : error}`);
  }
  let reply: { error?: { description?: string } } | null = null;
  try { reply = JSON.parse(text); } catch { /* Handled below. */ }
  if (!response.ok || !reply) {
    const error = new RazorpayError(`Razorpay refused ${method} ${path} (status ${response.status}: ${reply?.error?.description ?? "no reason given"})`);
    error.status = response.status;
    throw error;
  }
  return reply as T;
}

/** Prices are sent in paise, a hundredth of a rupee. */
export const createPlan = (name: string, rupees: number) =>
  call<{ id: string }>("POST", "/plans", { period: "monthly", interval: 1, item: { name, amount: rupees * 100, currency: "INR" } });
export const fetchPlan = (id: string) => call<{ id: string; item: { amount: number } }>("GET", `/plans/${encodeURIComponent(id)}`);

/** Runs for up to ten years, or until it is canceled. It can be paid for one day, so a forgotten one can't start later. */
export const createSubscription = (planId: string, notes: { account_id: string; plan: string }) =>
  call<Subscription>("POST", "/subscriptions", { plan_id: planId, total_count: 120, customer_notify: true, expire_by: Math.floor(Date.now() / 1000) + 86_400, notes });
export const fetchSubscription = (id: string, timeoutMs?: number) => call<Subscription>("GET", `/subscriptions/${encodeURIComponent(id)}`, undefined, timeoutMs);
/** Ends it at once, without a refund. Razorpay can also wait for the end of the month, but its record then doesn't show that a cancellation is planned. */
export const cancelSubscription = (id: string) => call<Subscription>("POST", `/subscriptions/${encodeURIComponent(id)}/cancel`, { cancel_at_cycle_end: false });

function signed(text: string, signature: string, secret: string | undefined): boolean {
  if (!secret) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(text).digest("hex")), given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
/** True if Razorpay signed this payment. The subscription's ID must come from our own database. */
export const isPaymentSigned = (paymentId: string, subscriptionId: string, signature: string) => signed(`${paymentId}|${subscriptionId}`, signature, process.env.RAZORPAY_KEY_SECRET);
/** True if Razorpay sent this message. The body must be exactly as it arrived. */
export const isMessageSigned = (body: string, signature: string) => signed(body, signature, process.env.RAZORPAY_WEBHOOK_SECRET);
