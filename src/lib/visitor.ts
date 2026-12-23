import { createHash } from "node:crypto";
import { env } from "./env";

/**
 * The visitor's IP address, used only for limits.
 * The last entry is the one our own proxy added. Earlier ones come from the
 * visitor, who could invent a new one for each request.
 */
export function clientAddress(headers: Headers): string {
  const name = process.env.CLIENT_IP_HEADER || "x-forwarded-for";
  return headers.get(name)?.split(",").at(-1)?.trim() || "unknown";
}

/** Stands in for the address in the database, so the address itself is never stored. */
export const clientKey = (headers: Headers) => createHash("sha256").update(env("SUPABASE_SECRET_KEY") + clientAddress(headers)).digest("hex");
