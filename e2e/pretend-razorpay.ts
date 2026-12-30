// Stands in for Razorpay in the tests, with the few requests the app makes. Run: node e2e/pretend-razorpay.ts 3123
// A test pays with POST /pay/<subscription ID>, which the real one doesn't have.
import { createServer } from "node:http";

interface Sub { id: string; plan_id: string; status: string; current_end: number | null; notes: Record<string, string>; ends?: boolean }

export function pretendRazorpay(port: number) {
  const subs = new Map<string, Sub>(), plans = new Map<string, { id: string; item: { amount: number } }>();
  const calls: { method: string; path: string; body: Record<string, unknown>; auth?: string }[] = [];
  const server = createServer(async (request, response) => {
    let text = "";
    for await (const part of request) text += part;
    const path = (request.url ?? "").replace(/^\/v1/, ""), body = text ? JSON.parse(text) as Record<string, unknown> : {};
    const reply = (status: number, value: object) => { response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(value)); };
    const missing = () => reply(400, { error: { code: "BAD_REQUEST_ERROR", description: "The id provided does not exist" } });
    if (path === "/") return reply(200, {});
    if (path.startsWith("/pay/")) {
      const sub = subs.get(path.slice(5));
      if (!sub) return missing();
      Object.assign(sub, { status: "active", current_end: Math.floor(Date.now() / 1000) + 30 * 86_400 }, body);
      return reply(200, sub);
    }
    calls.push({ method: request.method!, path, body, auth: request.headers.authorization });
    if (request.headers.authorization === `Basic ${Buffer.from("rzp_test_wrong:x").toString("base64")}`) return reply(401, { error: { description: "Authentication failed" } });
    const [, kind, id, action] = path.split("/");
    if (kind === "plans" && request.method === "POST") {
      const plan = { id: `plan_${plans.size + 1}_${Date.now()}`, item: body.item as { amount: number } };
      plans.set(plan.id, plan);
      return reply(200, plan);
    }
    if (kind === "plans") return plans.has(id) ? reply(200, plans.get(id)!) : missing();
    if (kind === "subscriptions" && !id) {
      const sub: Sub = { id: `sub_pretend_${Date.now()}_${subs.size}`, plan_id: String(body.plan_id), status: "created", current_end: null, notes: body.notes as Record<string, string> };
      subs.set(sub.id, sub);
      return reply(200, sub);
    }
    const sub = subs.get(id);
    if (!sub) return missing();
    if (action === "cancel") {
      if (["cancelled", "completed", "expired"].includes(sub.status)) return reply(400, { error: { description: "Subscription is not cancellable in cancelled status." } });
      if (!body.cancel_at_cycle_end) sub.status = "cancelled";
      else if (sub.status !== "active") return reply(400, { error: { description: "Subscription cannot be cancelled since no billing cycle is going on" } });
    }
    reply(200, sub);
  });
  return { calls, subs, start: () => new Promise<void>((done) => server.listen(port, done)), stop: () => new Promise((done) => { server.closeAllConnections(); server.close(done); }) };
}

if (process.argv[1]?.endsWith("pretend-razorpay.ts")) await pretendRazorpay(Number(process.argv[2])).start();
