import { MAX_QUESTION } from "@/lib/search";
import { session, whoIsHere } from "@/lib/session";

/**
 * Keeps a question for the managers' page. The answer page calls this after it finds nothing.
 * It isn't a server action, because one would reload the page and ask the model again.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { question?: unknown } | null;
  const question = typeof body?.question === "string" ? body.question.trim().slice(0, MAX_QUESTION) : "";
  if (!question) return new Response(null, { status: 400 });
  if (!(await whoIsHere())?.company) return new Response(null, { status: 401 });
  await (await session()).rpc("log_unanswered", { p_question: question }).throwOnError();
  return new Response(null, { status: 204 });
}
