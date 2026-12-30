import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PLAN_KEYS, PLANS } from "@/lib/plans";
import { admin as adminClient, anyone, join, newManager, newPerson, pay, removePeople } from "./people";

const admin = adminClient();
let boss: Awaited<ReturnType<typeof newManager>>;
beforeAll(async () => { boss = await newManager("Boss & Co"); });
afterAll(removePeople);

const me = async (person: { db: typeof admin }) => (await person.db.rpc("my_workspace").single().throwOnError()).data;
const days = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

it("the database and the pages agree on what each plan allows", async () => {
  const { data } = await admin.from("plan").select("id, documents, questions, people").order("rank").throwOnError();
  expect(data).toEqual(PLAN_KEYS.map((id) => ({ id, documents: PLANS[id].documents, questions: PLANS[id].questions, people: PLANS[id].people })));
});

describe("a company", () => {
  it("starts on Free with one manager, once, however often the button is pressed", async () => {
    const person = await newPerson();
    expect(await me(person)).toMatchObject({ email: person.email, account_id: null });
    await Promise.all([1, 2, 3].map((n) => person.db.rpc("start_account", { p_name: ` Company ${n} ` }).throwOnError()));
    const now = await me(person);
    expect(now).toMatchObject({ role: "manager", plan: "free", documents: 0, document_limit: PLANS.free.documents, questions: 0, question_limit: PLANS.free.questions, people: 1, samples: true });
    expect(now.name).toMatch(/^Company \d$/);
    await admin.from("account").delete().eq("id", now.account_id).throwOnError();
  });
  it("can't be read or changed around the functions", async () => {
    for (const table of ["account", "member", "subscription", "question", "invite", "plan"] as const) {
      expect((await boss.db.from(table).select("*")).error?.code, table).toBe("42501");
      expect((await anyone().from(table).select("*")).error?.code, table).toBe("42501");
    }
    const closed = { p_id: "sub_x", p_account: boss.account, p_plan: "business", p_status: "active", p_current_end: days(30) };
    expect((await boss.db.rpc("save_subscription", closed)).error?.code).toBe("42501");
    expect((await boss.db.rpc("uncount_question", { p_id: 1 })).error?.code).toBe("42501");
    expect((await anyone().rpc("my_workspace")).error?.code).toBe("42501");
  });
});

describe("the plan", () => {
  it("follows what was paid, and the best one counts", async () => {
    const { db, account } = await newManager(), plan = async () => (await me({ db })).plan;
    const save = (p_id: string, p_plan: string, p_status: string, end: string | null) => admin.rpc("save_subscription", { p_id, p_account: account, p_plan, p_status, p_current_end: end as string }).throwOnError();
    const [small, big] = [`sub_${randomUUID()}`, `sub_${randomUUID()}`];
    await save(small, "starter", "created", null);
    expect(await plan()).toBe("free");
    await save(small, "starter", "active", days(20));
    expect(await plan()).toBe("starter");
    await save(big, "business", "active", days(30));
    expect(await plan()).toBe("business");
    await save(big, "business", "cancelled", days(30)); // The paid month still counts.
    expect(await plan()).toBe("business");
    await admin.from("subscription").update({ paid_until: days(-1) }).eq("id", big).throwOnError();
    expect(await plan()).toBe("starter");
  });
  it("waits three days for a late renewal, but not after a cancellation, and an unpaid month never counts", async () => {
    const { db, account } = await newManager(), plan = async () => (await me({ db })).plan;
    await pay(account, "starter", -2);
    expect(await me({ db })).toMatchObject({ plan: "starter", renewal_due: false }); // Just checked.
    const change = (more: object) => admin.from("subscription").update(more).eq("account_id", account).throwOnError();
    await change({ synced_at: days(-1) });
    expect((await me({ db })).renewal_due).toBe(true);
    await change({ status: "cancelled" });
    expect(await plan()).toBe("free");
    await change({ paid_until: days(2) }); // Canceled, but the month is paid for.
    expect(await plan()).toBe("starter");
    await change({ status: "active", paid_until: days(-4) });
    expect(await plan()).toBe("free");
    const { data } = await admin.from("subscription").select("id").eq("account_id", account).single().throwOnError();
    // Razorpay may already name the end of the new month while the charge for it fails.
    await admin.rpc("save_subscription", { p_id: data.id, p_account: account, p_plan: "starter", p_status: "halted", p_current_end: days(26) }).throwOnError();
    expect(await plan()).toBe("free");
  });
  it("isn't touched by a subscription for a company that is gone", async () => {
    const id = `sub_${randomUUID()}`;
    await admin.rpc("save_subscription", { p_id: id, p_account: randomUUID(), p_plan: "starter", p_status: "active", p_current_end: days(30) }).throwOnError();
    expect((await admin.from("subscription").select("id").eq("id", id).throwOnError()).data).toEqual([]);
  });
});

describe("questions", () => {
  it("stop at the month's limit for the whole company, even when many arrive at once", async () => {
    const manager = await newManager(), staff = await join(manager);
    const ask = async (who: typeof staff, q: string) => (await who.db.rpc("start_question", { p_question: q }).throwOnError()).data;
    const ids = await Promise.all(Array.from({ length: 25 }, (_, i) => ask(i % 2 ? staff : manager, `question ${i}`)));
    expect(ids.filter(Boolean)).toHaveLength(PLANS.free.questions);
    expect(await ask(manager, "another")).toBeNull();
    expect((await me(manager)).questions).toBe(PLANS.free.questions);

    // Reloading the last answer is still fine, and doesn't count.
    const last = ids.findIndex(Boolean);
    expect(await ask(staff, ` QUESTION ${last} `)).not.toBeNull();
    expect((await me(manager)).questions).toBe(PLANS.free.questions);
    // One that the app couldn't answer comes back.
    await admin.rpc("uncount_question", { p_id: ids[last]! }).throwOnError();
    expect(await ask(staff, "another")).not.toBeNull();
    // Last month's don't count.
    await admin.from("question").update({ asked_at: days(-40) }).eq("account_id", manager.account).throwOnError();
    expect((await me(manager)).questions).toBe(0);
    // Another company has its own count.
    expect((await me(boss)).questions).toBe(0);
  });
  it("need a company, and their words aren't stored", async () => {
    expect((await (await newPerson()).db.rpc("start_question", { p_question: "x" })).error?.message).toBe("not_allowed");
    await boss.db.rpc("start_question", { p_question: "Where is the heron?" }).throwOnError();
    const { data } = await admin.from("question").select("*").eq("account_id", boss.account).throwOnError();
    expect(data).toHaveLength(1);
    expect(JSON.stringify(data)).not.toContain("heron");
  });
});

describe("invites", () => {
  it("let one person in, with the role they name", async () => {
    const manager = await newManager("Inviting Ltd");
    const { data: token } = await manager.db.rpc("create_invite", { p_role: "staff" }).throwOnError();
    expect((await anyone().rpc("read_invite", { p_token: token }).throwOnError()).data).toEqual([{ name: "Inviting Ltd", role: "staff" }]);
    const [first, second] = await Promise.all([newPerson(), newPerson()]);
    const results = await Promise.all([first, second].map((p) => p.db.rpc("accept_invite", { p_token: token })));
    expect(results.filter((r) => !r.error)).toHaveLength(1);
    expect(results.find((r) => r.error)?.error?.message).toMatch(/not_found|too_many/);
    const [joined, left] = results[0].error ? [second, first] : [first, second];
    expect(await me(joined)).toMatchObject({ name: "Inviting Ltd", role: "staff" });
    expect((await me(left)).account_id).toBeNull();

    // Only managers see who is there, and only they remove people. Nobody removes themselves by accident.
    expect((await joined.db.rpc("my_team").throwOnError()).data).toEqual([]);
    expect((await joined.db.rpc("create_invite", { p_role: "manager" })).error?.message).toBe("not_allowed");
    await joined.db.rpc("remove_member", { p_user: manager.id }).throwOnError();
    await boss.db.rpc("remove_member", { p_user: joined.id }).throwOnError();
    await manager.db.rpc("remove_member", { p_user: manager.id }).throwOnError();
    expect((await manager.db.rpc("my_team").throwOnError()).data.map((p) => p.email).sort()).toEqual([manager.email, joined.email].sort());
    await manager.db.rpc("remove_member", { p_user: joined.id }).throwOnError();
    expect((await me(joined)).account_id).toBeNull();
  });
  it("count as people, can be canceled, and end after 7 days", async () => {
    const manager = await newManager();
    const make = () => manager.db.rpc("create_invite", { p_role: "staff" });
    const made = await Promise.all([make(), make(), make()]);
    expect(made.filter((r) => !r.error)).toHaveLength(PLANS.free.people - 1);
    expect(made.find((r) => r.error)?.error?.message).toBe("too_many");
    const token = made.find((r) => r.data)!.data!;
    const [open] = (await manager.db.rpc("my_invites").throwOnError()).data;
    await boss.db.rpc("cancel_invite", { p_id: open.id }).throwOnError();
    expect((await manager.db.rpc("my_invites").throwOnError()).data).toHaveLength(1);
    await admin.from("invite").update({ expires_at: days(-1) }).eq("id", open.id).throwOnError();
    expect((await anyone().rpc("read_invite", { p_token: token }).throwOnError()).data).toEqual([]);
    expect((await (await newPerson()).db.rpc("accept_invite", { p_token: token })).error?.message).toBe("not_found");
    await manager.db.rpc("cancel_invite", { p_id: open.id }).throwOnError();
    expect((await make()).error).toBeNull();
  });
  it("can't take someone out of the company they have", async () => {
    const other = await newManager();
    await pay(boss.account, "starter");
    const { data: token } = await boss.db.rpc("create_invite", { p_role: "manager" }).throwOnError();
    expect((await other.db.rpc("accept_invite", { p_token: token })).error?.message).toBe("has_account");
    expect((await admin.from("invite").select("hash").eq("account_id", boss.account).throwOnError()).data[0].hash).not.toBe(token);
  });
});
