import "server-only";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Database } from "./database.types";
import { env } from "./env";
import type { Plan } from "./plans";

type NewCookies = { name: string; value: string; options: CookieOptions }[];
interface CookieJar {
  getAll(): { name: string; value: string }[];
  setAll(cookies: NewCookies): void;
}

/** Acts as the person who is signed in, so row-level security limits what it can reach. */
export function userClient(jar: CookieJar) {
  return createServerClient<Database>(env("SUPABASE_URL"), env("SUPABASE_PUBLISHABLE_KEY"), {
    cookies: jar,
    // Only the server reads the session, so page scripts never need it.
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" },
  });
}

export type Role = "staff" | "manager";

export const session = cache(async () => {
  const jar = await cookies();
  return userClient({
    getAll: () => jar.getAll(),
    setAll(changes) {
      try {
        for (const { name, value, options } of changes) jar.set(name, value, options);
      } catch {
        // Pages cannot set cookies. The proxy has already refreshed the session by then.
      }
    },
  });
});

/** Who is signed in, and their company's plan and use. Null if nobody is. `company` is null until they start or join one. */
export const whoIsHere = cache(async () => {
  if (!(await cookies()).getAll().some((c) => c.name.includes("auth-token"))) return null;
  const { data, error } = await (await session()).rpc("my_workspace").maybeSingle();
  if (error && !["42501", "PGRST301", "PGRST303"].includes(error.code)) throw new Error(`Couldn't read the account: ${error.message}`);
  if (!data) return null; // Signed out, expired, or deleted.
  const { email, account_id, name, role, samples, plan, documents, document_limit, questions, question_limit, people, people_limit, renewal_due } = data;
  return {
    email,
    company: account_id ? {
      id: account_id, name, role: role as Role, manager: role === "manager", samples, plan: plan as Plan, renewalDue: renewal_due,
      documents: { used: documents, limit: document_limit }, questions: { used: questions, limit: question_limit }, people: { used: people, limit: people_limit },
    } : null,
  };
});
export type Company = NonNullable<NonNullable<Awaited<ReturnType<typeof whoIsHere>>>["company"]>;

/** For pages that need an account. `path` is where to come back to after signing in. The database applies the same rules itself. */
export async function requireCompany(path: string): Promise<Company & { email: string }> {
  const me = await whoIsHere();
  if (!me) redirect(`/sign-in?next=${encodeURIComponent(path)}`);
  if (!me.company) redirect("/welcome");
  return { ...me.company, email: me.email };
}

/** Only an address inside this site. */
export const safePath = (value: unknown, fallback = "/library") => (typeof value === "string" && /^\/(?![/\\])[^\s\\]*$/.test(value) ? value : fallback);
