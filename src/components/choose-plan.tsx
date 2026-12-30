"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { cancelPlan, confirmPayment, startPlan } from "@/lib/actions";
import type { PaidPlan } from "@/lib/plans";

interface Paid { razorpay_payment_id: string; razorpay_subscription_id: string; razorpay_signature: string }
type Razorpay = new (options: object) => { open(): void };
const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";

/** Loaded only when someone chooses a plan, so no other page asks Razorpay for anything. */
function loadCheckout(): Promise<Razorpay> {
  const ready = () => (window as unknown as { Razorpay?: Razorpay }).Razorpay;
  return new Promise((resolve, reject) => {
    const now = ready();
    if (now) return resolve(now);
    const script = Object.assign(document.createElement("script"), { src: SCRIPT, async: true });
    script.onload = () => { const loaded = ready(); if (loaded) resolve(loaded); else reject(new Error("empty")); };
    script.onerror = () => { script.remove(); reject(new Error("blocked")); };
    document.head.append(script);
  });
}

export function ChoosePlan({ plan, name }: { plan: PaidPlan; name: string }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "opening" | "checking">("idle");
  const [message, setMessage] = useState<{ notice?: string; error?: string }>({});

  async function choose() {
    setState("opening");
    setMessage({});
    try {
      const [Checkout, order] = await Promise.all([loadCheckout(), startPlan(plan)]);
      if (order.error || !order.subscriptionId) { setMessage({ error: order.error }); return setState("idle"); }
      new Checkout({
        key: order.keyId, subscription_id: order.subscriptionId, name: "Footnote", description: `${name}, paid monthly`,
        prefill: { email: order.email }, theme: { color: "#1d4d3a" }, modal: { ondismiss: () => setState("idle") },
        handler: async (paid: Paid) => {
          setState("checking");
          setMessage(await confirmPayment(paid.razorpay_subscription_id, paid.razorpay_payment_id, paid.razorpay_signature)
            .catch(() => ({ error: "Your payment went through, but this page lost its connection. Reload it in a minute." })));
          setState("idle");
          router.refresh();
        },
      }).open();
    } catch {
      setMessage({ error: "Razorpay's payment window didn't load. Check your connection or ad blocker, then try again." });
      setState("idle");
    }
  }

  return (
    <>
      <button type="button" className="button w-full" disabled={state !== "idle"} onClick={choose}>{{ idle: `Choose ${name}`, opening: "Opening…", checking: "Checking your payment…" }[state]}</button>
      {message.error && <p role="alert" className="mt-2 text-sm font-semibold text-alarm">{message.error}</p>}
      {message.notice && <p role="status" className="mt-2 text-sm font-semibold">{message.notice}</p>}
    </>
  );
}

export function CancelPlan({ until }: { until: string | null }) {
  const [asking, setAsking] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  if (!asking) return <button type="button" className="link min-h-11" onClick={() => setAsking(true)}>Cancel the plan</button>;
  return (
    <div>
      <p>{until ? `You keep the plan until ${until}. After that you're on Free. Nothing is deleted.` : "The plan ends now, and you're on Free. Nothing is deleted."}</p>
      <div className="flex flex-wrap gap-x-5">
        <button type="button" className="min-h-11 font-semibold text-alarm underline underline-offset-4" disabled={pending}
          onClick={async () => { setPending(true); setError((await cancelPlan().catch(() => "Canceling didn't work, so your plan goes on. Try again in a minute.")) ?? ""); setPending(false); }}>{pending ? "Canceling…" : "Yes, cancel it"}</button>
        <button type="button" className="link min-h-11" onClick={() => setAsking(false)}>Keep it</button>
      </div>
      {error && <p role="alert" className="font-semibold text-alarm">{error}</p>}
    </div>
  );
}
