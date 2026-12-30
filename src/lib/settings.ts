import { isContact } from "./contact";
import { EMBED_PROVIDERS } from "./embed.ts";

/** Problems make every page fail. Warnings are for settings that may be intended. */
export function checkSettings(env: Record<string, string | undefined>) {
  const reader = env.EMBED_PROVIDER || "supabase", writer = env.MODEL_PROVIDER || "nim";
  const required = ["SUPABASE_URL", "SUPABASE_SECRET_KEY", "SUPABASE_PUBLISHABLE_KEY", ...(reader === "supabase" ? ["EMBED_KEY"] : [])];
  const problems = required.filter((name) => !env[name]).map((name) => `${name} is empty.`);
  const warnings: string[] = [];
  if (env.EMBED_KEY && env.EMBED_KEY.length < 24) problems.push("EMBED_KEY is too short. Use at least 24 random characters.");
  if (env.SUPABASE_PUBLISHABLE_KEY && env.SUPABASE_PUBLISHABLE_KEY === env.SUPABASE_SECRET_KEY) problems.push("SUPABASE_PUBLISHABLE_KEY holds the secret key, which would skip all access rules.");
  if (/^sb_secret_/.test(env.SUPABASE_PUBLISHABLE_KEY ?? "")) problems.push("SUPABASE_PUBLISHABLE_KEY holds a secret key, which would skip all access rules.");
  for (const name of ["SIGN_UP_LIMIT", "SIGN_IN_LIMIT", "SEARCH_LIMIT", "ANSWERS_PER_ACCOUNT", "ANSWERS_PER_DAY", "AI_MONTHLY_CAP_USD"]) {
    if (env[name] && !(Number(env[name]) >= 0)) problems.push(`${name} must be a number, 0 or more.`);
  }
  if (!["nim", "claude", "scripted"].includes(writer)) problems.push(`MODEL_PROVIDER can't be "${writer}". Use nim, claude or scripted.`);
  if (!(EMBED_PROVIDERS as readonly string[]).includes(reader)) problems.push(`EMBED_PROVIDER can't be "${reader}". Use ${EMBED_PROVIDERS.join(" or ")}.`);
  if (env.NVIDIA_BASE_URL && !/^https?:\/\//.test(env.NVIDIA_BASE_URL)) problems.push("NVIDIA_BASE_URL must start with https:// or http://.");
  const needs = [reader === "nim" && "search by meaning and uploads", writer === "nim" && "written answers"].filter(Boolean).join(", ");
  if (needs && !env.NVIDIA_API_KEY && !env.NVIDIA_BASE_URL) warnings.push(`NVIDIA_API_KEY is empty, so these won't work: ${needs}.`);
  if (needs && env.NODE_ENV === "production" && !env.NVIDIA_BASE_URL) warnings.push("NVIDIA's free keys are for testing and evaluation, not for a public site. See Go live in README.md.");
  if (writer === "claude" && !env.ANTHROPIC_API_KEY) warnings.push("ANTHROPIC_API_KEY is empty, so written answers will fail unless Claude credentials come from somewhere else.");
  if (writer === "scripted") warnings.push("MODEL_PROVIDER is scripted, so answers are matched sentences and no AI model is used.");
  if (env.NODE_ENV === "production" && !env.VERCEL && !env.CLIENT_IP_HEADER) warnings.push("CLIENT_IP_HEADER is empty, so x-forwarded-for is used. Check that your host sets it, or everyone shares the same limits.");
  if (!!env.RAZORPAY_KEY_ID !== !!env.RAZORPAY_KEY_SECRET) problems.push("Set both RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET, or neither.");
  if (env.RAZORPAY_KEY_ID && !/^rzp_(test|live)_/.test(env.RAZORPAY_KEY_ID)) problems.push("RAZORPAY_KEY_ID must start with rzp_test_ or rzp_live_.");
  if (!env.RAZORPAY_KEY_ID) warnings.push("RAZORPAY_KEY_ID is empty, so nobody can choose a paid plan.");
  if (env.RAZORPAY_KEY_ID && !env.RAZORPAY_WEBHOOK_SECRET) warnings.push("RAZORPAY_WEBHOOK_SECRET is empty, so the app learns about renewals and cancellations only when someone opens it.");
  if (env.EMAIL_LINKS && !["on", "off"].includes(env.EMAIL_LINKS)) problems.push("EMAIL_LINKS must be on or off.");
  if (env.NODE_ENV === "production" && env.EMAIL_LINKS !== "on") warnings.push("EMAIL_LINKS is off, so nobody confirms their email, and a forgotten password can't be reset.");
  if (env.CONTACT_URL && !isContact(env.CONTACT_URL)) problems.push("CONTACT_URL must start with https:// or mailto:.");
  return { problems, warnings };
}
