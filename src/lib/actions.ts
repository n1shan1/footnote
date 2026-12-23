"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import { processDocument } from "./process";
import { session, type Role } from "./session";
import { startVisitor } from "./visitor";

export async function retryDocument(id: string) {
  const { data: allowed } = await (await session()).rpc("retry_document", { p_id: id }).throwOnError();
  if (allowed) after(() => processDocument(id));
  revalidatePath("/", "layout");
}

export async function deleteDocument(id: string) {
  await (await session()).rpc("delete_document", { p_id: id }).throwOnError();
  revalidatePath("/", "layout");
}

/** Lets a demo visitor try the other role. Returns what went wrong, or nothing. */
export async function chooseRole(role: Role): Promise<string | undefined> {
  const db = await session();
  if (!(await db.auth.getUser()).data.user) {
    const problem = await startVisitor(db, await headers());
    if (problem) return problem;
  }
  await db.rpc("choose_demo_role", { p_role: role }).throwOnError();
  revalidatePath("/", "layout");
}

export async function dismissQuestion(id: number) {
  await (await session()).rpc("dismiss_unanswered", { p_id: id }).throwOnError();
  revalidatePath("/admin");
}
