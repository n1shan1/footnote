import { MAX_QUESTION } from "@/lib/search";
import { session } from "@/lib/session";
import { startVisitor } from "@/lib/visitor";

/**
 * Keeps a question for the visitor's own admin page. The answer page calls this after it finds nothing.
 * It isn't a server action, because setting a cookie in one would reload the page and ask the model again.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { question?: unknown } | null;
  const question = typeof body?.question === "string" ? body.question.trim().slice(0, MAX_QUESTION) : "";
  if (!question) return new Response(null, { status: 400 });
  const db = await session();
  if (!(await db.auth.getUser()).data.user && (await startVisitor(db, request.headers))) return new Response(null, { status: 429 });
  await db.rpc("log_unanswered", { p_question: question }).throwOnError();
  return new Response(null, { status: 204 });
}
