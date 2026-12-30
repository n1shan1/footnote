import { createHash } from "node:crypto";
import { admin } from "./admin";
import { env, limit } from "./env";

/**
 * The person's IP address, used only for limits.
 * The last entry is the one our own proxy added. Earlier ones come from the
 * browser, which could invent a new one for each request.
 */
export function clientAddress(headers: Headers): string {
  const name = process.env.CLIENT_IP_HEADER || "x-forwarded-for";
  return headers.get(name)?.split(",").at(-1)?.trim() || "unknown";
}

/** Stands in for an address in the database, so the address itself is never stored there. */
const key = (text: string) => createHash("sha256").update(env("SUPABASE_SECRET_KEY") + text).digest("hex");

/** Limits guesses from one place, and guesses at one email from many places. False if there were too many in the last hour. */
export async function mayTry(action: "sign-up" | "sign-in" | "forgot", email: string, headers: Headers): Promise<boolean> {
  const most = action === "sign-up" ? limit("SIGN_UP_LIMIT", 5) : limit("SIGN_IN_LIMIT", 20);
  const allowed = await Promise.all([clientAddress(headers), email.toLowerCase()].map(async (who) =>
    (await admin().rpc("allow_use", { p_client: `${action} ${key(who)}`, p_limit: most }).throwOnError()).data));
  if (allowed.every(Boolean)) return true;
  console.warn(`Blocked by the ${action} limit.`);
  return false;
}
