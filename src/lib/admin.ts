import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { env } from "./env";

/** Skips row-level security. Use it only to save extracted text, apply limits, and record payments. */
export const admin = () => createClient<Database>(env("SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), { auth: { persistSession: false } });
