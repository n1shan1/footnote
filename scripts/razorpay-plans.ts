// Makes the paid plans at Razorpay and saves their IDs in the database. Safe to run again: a plan that is still right is kept.
// Run it once with the test keys, again with the live keys, and after a price changes: npm run plans
import "./explain.ts";
import { createClient } from "@supabase/supabase-js";
import { PAID_PLANS, PLANS } from "../src/lib/plans.ts";
import { createPlan, fetchPlan, isMissing, testMode } from "../src/lib/razorpay.ts";

const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
console.log(testMode() ? "Test keys: no money moves." : "LIVE KEYS: these plans charge real money.");
for (const key of PAID_PLANS) {
  const { name, price } = PLANS[key];
  const { data } = await db.from("plan").select("razorpay_plan").eq("id", key).single().throwOnError();
  // Razorpay can't find the plan of another key, and a plan's price can't be changed. Both need a new one.
  const amount = data.razorpay_plan && await fetchPlan(data.razorpay_plan).then((plan) => plan.item.amount, (error) => { if (isMissing(error)) return null; throw error; });
  if (amount === price * 100) { console.log(`${name}: already there, Rs ${price} a month`); continue; }
  const { id } = await createPlan(`Footnote ${name}`, price);
  await db.from("plan").update({ razorpay_plan: id }).eq("id", key).throwOnError();
  console.log(`${name}: made, Rs ${price} a month`);
}
