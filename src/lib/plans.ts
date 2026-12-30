/** Prices are whole rupees a month. The database enforces the limits, from its own copy in the table `plan`. A test compares the two. */
export const PLANS = {
  free: { name: "Free", price: 0, documents: 3, questions: 20, people: 2 },
  starter: { name: "Starter", price: 499, documents: 25, questions: 300, people: 5 },
  business: { name: "Business", price: 1499, documents: 100, questions: 1500, people: 20 },
} as const;

export type Plan = keyof typeof PLANS;
export type PaidPlan = Exclude<Plan, "free">;
/** From the smallest to the biggest. */
export const PLAN_KEYS = Object.keys(PLANS) as Plan[];
export const PAID_PLANS = PLAN_KEYS.filter((key): key is PaidPlan => key !== "free");
export const isPaidPlan = (value: unknown): value is PaidPlan => (PAID_PLANS as unknown[]).includes(value);
export const isBigger = (plan: Plan, than: Plan) => PLAN_KEYS.indexOf(plan) > PLAN_KEYS.indexOf(than);

export const formatNumber = (value: number) => new Intl.NumberFormat("en-IN").format(value);
export const formatPrice = (rupees: number) => `₹${formatNumber(rupees)}`;
