import { createHmac, randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/razorpay/route";
import { sync, syncAccount } from "@/lib/billing";
import { cancelSubscription, createSubscription, isMissing, isPaymentSigned, RazorpayError } from "@/lib/razorpay";
import { pretendRazorpay } from "../e2e/pretend-razorpay";
import { admin as adminClient, newManager, removePeople } from "./people";

// The app against a pretend Razorpay and the real database. No test reaches Razorpay.
const PORT = 3129, admin = adminClient(), razorpay = pretendRazorpay(PORT);
beforeAll(() => razorpay.start());
afterAll(async () => { await razorpay.stop(); await removePeople(); vi.unstubAllEnvs(); });
beforeEach(() => {
  for (const [name, value] of Object.entries({ RAZORPAY_KEY_ID: "rzp_test_x", RAZORPAY_KEY_SECRET: "key secret", RAZORPAY_WEBHOOK_SECRET: "webhook secret", RAZORPAY_BASE_URL: `http://localhost:${PORT}/v1` })) vi.stubEnv(name, value);
});

const planOf = async (company: Awaited<ReturnType<typeof newManager>>) => (await company.db.rpc("my_workspace").single().throwOnError()).data.plan;
const pay = (id: string, more: object = {}) => fetch(`http://localhost:${PORT}/pay/${id}`, { method: "POST", body: JSON.stringify(more) });
const sign = (text: string, secret: string) => createHmac("sha256", secret).update(text).digest("hex");
const message = (id: string, event = "subscription.charged") => JSON.stringify({ event, payload: { subscription: { entity: { id, status: "ignored" } } } });
const send = (body: string, signature = sign(body, "webhook secret")) => POST(new Request("http://app/api/razorpay", { method: "POST", body, headers: { "x-razorpay-signature": signature } }));

describe("a payment", () => {
  it("counts only with Razorpay's signature for that subscription", () => {
    const good = sign("pay_1|sub_1", "key secret");
    expect(isPaymentSigned("pay_1", "sub_1", good)).toBe(true);
    for (const [payment, sub, signature] of [["pay_2", "sub_1", good], ["pay_1", "sub_2", good], ["pay_1", "sub_1", good.slice(1)], ["pay_1", "sub_1", ""], ["pay_1", "sub_1", sign("pay_1|sub_1", "other")]]) expect(isPaymentSigned(payment, sub, signature)).toBe(false);
    vi.stubEnv("RAZORPAY_KEY_SECRET", "");
    expect(isPaymentSigned("pay_1", "sub_1", sign("pay_1|sub_1", ""))).toBe(false);
  });
  it("changes the plan, and a bigger plan ends the smaller one", async () => {
    const company = await newManager(), notes = { account_id: company.account };
    const small = await createSubscription("plan_a", { ...notes, plan: "starter" });
    expect(await sync(small.id)).toBe("created");
    expect(await planOf(company)).toBe("free");
    await pay(small.id);
    expect(await sync(small.id)).toBe("active");
    expect(await planOf(company)).toBe("starter");
    const big = await createSubscription("plan_b", { ...notes, plan: "business" });
    await sync(big.id);
    expect(razorpay.subs.get(small.id)!.status).toBe("active"); // Not paid yet, so nothing ends.
    await pay(big.id);
    await sync(big.id);
    expect(await planOf(company)).toBe("business");
    expect(razorpay.subs.get(small.id)!.status).toBe("cancelled");
    await sync(small.id); // A late message about the old one doesn't end the new one.
    expect(razorpay.subs.get(big.id)!.status).toBe("active");
  });
  it("ignores subscriptions that aren't Footnote's", async () => {
    for (const notes of [{}, { account_id: randomUUID(), plan: "gold" }]) {
      const { id } = await createSubscription("plan_a", notes as never);
      await pay(id);
      expect(await sync(id)).toBeNull();
    }
  });
});

describe("a message from Razorpay", () => {
  it("is refused without the right signature", async () => {
    const calls = razorpay.calls.length;
    expect((await send(message("sub_1"), "")).status).toBe(401);
    expect((await send(message("sub_1"), sign(message("sub_2"), "webhook secret"))).status).toBe(401);
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "");
    expect((await send(message("sub_1"), sign(message("sub_1"), ""))).status).toBe(401);
    expect(razorpay.calls).toHaveLength(calls);
  });
  it("brings the current state, however late, often or out of order it comes", async () => {
    const company = await newManager();
    const { id } = await createSubscription("plan_a", { account_id: company.account, plan: "starter" });
    await pay(id);
    for (const event of ["subscription.charged", "subscription.activated", "subscription.charged"]) expect((await send(message(id, event))).status).toBe(204);
    expect(await planOf(company)).toBe("starter");
    const { data } = await admin.from("subscription").select("status, paid_until").eq("account_id", company.account).throwOnError();
    expect(data).toHaveLength(1);
    // The charge for the next month fails until Razorpay gives up.
    await pay(id, { status: "halted", current_end: Math.floor(Date.now() / 1000) + 60 * 86_400 });
    await send(message(id, "subscription.halted"));
    const after = (await admin.from("subscription").select("status, paid_until").eq("id", id).single().throwOnError()).data;
    expect(after).toEqual({ status: "halted", paid_until: data[0].paid_until });
  });
  it("asks to be sent again if the app couldn't handle it", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("RAZORPAY_BASE_URL", "http://localhost:1");
    expect((await send(message("sub_1"))).status).toBe(503);
    expect(log.mock.calls.flat().join(" ")).not.toContain("secret");
    log.mockRestore();
  });
});

describe("trouble at Razorpay", () => {
  it("is named without the key, and a missing subscription can be told apart", async () => {
    const error = await cancelSubscription("sub_none", "now").catch((e) => e);
    expect(error).toBeInstanceOf(RazorpayError);
    expect([error.message, isMissing(error)]).toEqual(["Razorpay refused POST /subscriptions/sub_none/cancel (status 400: The id provided does not exist)", true]);
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_wrong");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "x");
    const refused = await createSubscription("p", { account_id: "a", plan: "starter" }).catch((e) => e);
    expect([refused.message, isMissing(refused)]).toEqual(["Razorpay refused POST /subscriptions (status 401: Authentication failed)", false]);
  });
  it("never breaks the page that looks again", async () => {
    const company = await newManager(), log = vi.spyOn(console, "error").mockImplementation(() => {});
    await admin.from("subscription").insert({ id: `sub_${randomUUID()}`, account_id: company.account, plan: "starter", status: "active", paid_until: new Date(Date.now() + 86_400_000).toISOString() }).throwOnError();
    await syncAccount(company.account);
    expect(await planOf(company)).toBe("starter");
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});
