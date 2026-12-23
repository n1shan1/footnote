"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { processDocument } from "./process";
import { session } from "./session";

export async function retryDocument(id: string) {
  const { data: allowed } = await (await session()).rpc("retry_document", { p_id: id }).throwOnError();
  if (allowed) after(() => processDocument(id));
  revalidatePath("/");
}

export async function deleteDocument(id: string) {
  await (await session()).rpc("delete_document", { p_id: id }).throwOnError();
  revalidatePath("/");
}
