import "server-only";
import { headers } from "next/headers";
import { admin } from "./admin";
import { answerInput, answerSchema, BadAnswer, checkAnswer, INSTRUCTIONS, type Claim, type Source } from "./answer";
import { limit } from "./env";
import { getProvider, providerName } from "./model";
import { ModelError } from "./model/types";
import { session } from "./session";
import { clientKey } from "./visitor";

const RESERVE_MICROS = 150_000; // More than one answer can cost, including a retry.

export type Answer =
  | { status: "answered"; claims: Claim[]; quotedOnly: boolean }
  | { status: "not_found" | "failed" | "client" | "day" | "month" };

/** Answers from these passages and nothing else. They must come from a search made as this visitor. */
export async function ask(question: string, sources: Source[]): Promise<Answer> {
  if (!sources.length) return { status: "not_found" };
  const free = providerName() === "scripted";
  const { data: use } = await admin().rpc("begin_ai_use", {
    p_client: clientKey(await headers()), p_reserve: free ? 0 : RESERVE_MICROS, p_client_limit: limit("ANSWERS_PER_VISITOR", 30),
    p_day_limit: limit("ANSWERS_PER_DAY", 300), p_month_cap: limit("AI_MONTHLY_CAP_USD", 10) * 1_000_000,
  }).single().throwOnError();
  if (use.refused) return { status: use.refused as "client" | "day" | "month" };

  let cost: number | null = null; // Unknown means the full amount set aside is kept.
  try {
    const response = await getProvider().answer({ instructions: INSTRUCTIONS, input: answerInput(question, sources), schema: answerSchema, question, sources });
    cost = response.costMicros;
    const claims = checkAnswer(response.output, question, sources);
    if (claims.length) return { status: "answered", claims, quotedOnly: free };
    const { error } = await (await session()).rpc("log_unanswered", { p_question: question });
    if (error && error.code !== "42501") console.error("Couldn't save the question", error); // 42501: the visitor has no private area yet.
    return { status: "not_found" };
  } catch (problem) {
    if (problem instanceof ModelError) cost = problem.costMicros;
    else if (!(problem instanceof BadAnswer)) throw problem;
    console.error("Answering failed:", problem.message);
    return { status: "failed" };
  } finally {
    if (cost !== null) await admin().rpc("finish_ai_use", { p_id: use.id, p_cost: cost });
  }
}
