import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types.ts";

// Makes people and companies for the tests and scripts, and removes them again.

export type Db = SupabaseClient<Database>;
export const client = (key: string): Db => createClient<Database>(process.env.SUPABASE_URL!, process.env[key]!, { auth: { persistSession: false } });
export const admin = () => client("SUPABASE_SECRET_KEY");
export const anyone = () => client("SUPABASE_PUBLISHABLE_KEY");

export interface Person { id: string; email: string; password: string; db: Db; account: string | null }

const made: { users: string[]; accounts: Set<string> } = { users: [], accounts: new Set() };

/** Someone with a login, signed in, and no company yet. */
export async function newPerson(): Promise<Person> {
  const email = `test-${randomUUID()}@example.com`, password = randomUUID();
  const { data, error } = await admin().auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  made.users.push(data.user.id);
  const db = anyone();
  const signedIn = await db.auth.signInWithPassword({ email, password });
  if (signedIn.error) throw signedIn.error;
  return { id: data.user.id, email, password, db, account: null };
}

/** The first manager of a new company, which still shows the sample documents. */
export async function newManager(name = "Test Roofing"): Promise<Person & { account: string }> {
  const person = await newPerson();
  await person.db.rpc("start_account", { p_name: name }).throwOnError();
  const { data } = await person.db.rpc("my_workspace").single().throwOnError();
  made.accounts.add(data.account_id);
  return { ...person, account: data.account_id };
}

/** Someone in the company of this manager. */
export async function join(manager: Person & { account: string }, role: "staff" | "manager" = "staff"): Promise<Person & { account: string }> {
  const person = await newPerson();
  await admin().from("member").insert({ user_id: person.id, account_id: manager.account, role }).throwOnError();
  return { ...person, account: manager.account };
}

/** Puts a company on a paid plan without Razorpay. */
export const pay = (account: string, plan: "starter" | "business", days = 30) =>
  admin().from("subscription").insert({ id: `sub_test_${randomUUID()}`, account_id: account, plan, status: "active", paid_until: new Date(Date.now() + days * 86_400_000).toISOString() }).throwOnError();

export async function removePeople() {
  if (made.accounts.size) await admin().from("account").delete().in("id", [...made.accounts]).throwOnError();
  await Promise.all(made.users.map((id) => admin().auth.admin.deleteUser(id)));
  made.users = [];
  made.accounts.clear();
}
