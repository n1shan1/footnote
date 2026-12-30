import "server-only";
import { admin } from "./admin";
import type { Trouble } from "./ai-error";
import { answerInput, answerSchema, BadAnswer, checkAnswer, INSTRUCTIONS, type Claim, type Source } from "./answer";
import { limit } from "./env";
import { getProvider, providerName } from "./model";
import { ModelError } from "./model/types";

const RESERVE_MICROS = 150_000; // More than one answer can cost, including a retry.

export type Answer =
  | { status: "answered"; claims: Claim[]; quotedOnly: boolean }
  | { status: "not_found" | "unchecked" | "client" | "day" | "month" | Trouble };

/** Answers from these passages and nothing else. They must come from a search made as this person. A question the app couldn't answer for a reason of its own is given back. */
export async function ask(question: string, sources: Source[], account: string, questionId: number): Promise<Answer> {
  const answer = await write(question, sources, account);
  if (!sources.length || !["answered", "not_found"].includes(answer.status)) await admin().rpc("uncount_question", { p_id: questionId });
  return answer;
}

async function write(question: string, sources: Source[], account: string): Promise<Answer> {
  if (!sources.length) return { status: "not_found" };
  const provider = providerName();
  const { data: use } = await admin().rpc("begin_ai_use", {
    p_client: account, p_reserve: provider === "claude" ? RESERVE_MICROS : 0, p_client_limit: limit("ANSWERS_PER_ACCOUNT", 100),
    p_day_limit: limit("ANSWERS_PER_DAY", 300), p_month_cap: limit("AI_MONTHLY_CAP_USD", 10) * 1_000_000,
  }).single().throwOnError();
  if (use.refused) return { status: use.refused as "client" | "day" | "month" };

  let cost: number | null = null; // Unknown means the full amount set aside is kept.
  try {
    const response = await getProvider().answer({ instructions: INSTRUCTIONS, input: answerInput(question, sources), schema: answerSchema, question, sources });
    cost = response.costMicros;
    const claims = checkAnswer(response.output, question, sources);
    return claims.length ? { status: "answered", claims, quotedOnly: provider === "scripted" } : { status: "not_found" };
  } catch (problem) {
    if (!(problem instanceof ModelError || problem instanceof BadAnswer)) throw problem;
    console.error("Answering failed:", problem.message);
    if (problem instanceof BadAnswer) return { status: "unchecked" };
    cost = problem.costMicros;
    return { status: problem.trouble };
  } finally {
    if (cost !== null) await admin().rpc("finish_ai_use", { p_id: use.id, p_cost: cost });
  }
}
