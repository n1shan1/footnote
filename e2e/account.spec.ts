import { createHmac, randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { RAZORPAY_PORT, RAZORPAY_SECRET } from "../playwright.config";
import { PLANS } from "../src/lib/plans.ts";
import { admin, newManager, removePeople } from "../tests/people.ts";
import { another, expect, signIn, test } from "./fixtures";

test.afterEach(removePeople);

const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

/** Stands in for Razorpay's window. It pays at the pretend Razorpay, or closes without paying. */
async function fakeCheckout(page: Page, pays = true) {
  await admin().from("plan").update({ razorpay_plan: "plan_pretend" }).gt("rank", 0).is("razorpay_plan", null).throwOnError(); // Where npm run plans hasn't run.
  await page.exposeFunction("signPayment", (id: string) => createHmac("sha256", RAZORPAY_SECRET).update(`pay_test|${id}`).digest("hex"));
  await page.exposeFunction("payAtRazorpay", async (id: string) => { await fetch(`http://localhost:${RAZORPAY_PORT}/pay/${id}`, { method: "POST" }); });
  await page.route("https://checkout.razorpay.com/v1/checkout.js", (route) => route.fulfill({ contentType: "text/javascript", body: `
    window.Razorpay = class { constructor(o) { this.o = o; window.lastOrder = { key: o.key, email: o.prefill.email }; }
      async open() { const id = this.o.subscription_id; if (!${pays}) return this.o.modal.ondismiss(); await payAtRazorpay(id);
        this.o.handler({ razorpay_payment_id: "pay_test", razorpay_subscription_id: id, razorpay_signature: await signPayment(id) }); } };` }));
}

test("someone signs up, starts a company, and invites a colleague who joins as staff", async ({ page, browser }) => {
  const emails = [1, 2].map(() => `test-${randomUUID()}@example.com`), company = `Signup ${randomUUID().slice(0, 8)}`;
  try {
    await page.goto("/sign-up");
    await page.getByLabel("Work email").fill(emails[0]);
    await page.getByLabel("Password").fill("a long password");
    await page.getByRole("button", { name: "Create account" }).click();
    await page.getByLabel("Company name").fill(company);
    await page.getByRole("button", { name: "Open my library" }).click();
    await expect(page.getByRole("link", { name: company })).toBeVisible();
    await expect(region(page, "Sample documents").getByRole("listitem")).toHaveCount(12);

    await page.getByRole("link", { name: "Plan and people" }).click();
    await expect(page.getByText("You're on Free.")).toBeVisible();
    await page.getByRole("button", { name: "Make a link" }).click();
    const link = await page.getByLabel("Send this link to one person").inputValue();
    await expect(page.getByText("Open invite")).toBeVisible();
    await expect(page.getByText("Your plan has no free place.")).toHaveCount(0); // The link must stay readable.

    const colleague = await another(browser);
    await colleague.goto(link);
    await expect(colleague.getByRole("heading", { name: `Join ${company}` })).toBeVisible();
    await colleague.getByRole("link", { name: "Make my login" }).click();
    await colleague.getByLabel("Work email").fill(emails[1]);
    await colleague.getByLabel("Password").fill("another password");
    await colleague.getByRole("button", { name: "Create account" }).click();
    await colleague.getByRole("button", { name: `Join ${company}` }).click();
    await expect(colleague.getByRole("heading", { name: "Documents", level: 1 })).toBeVisible();
    await expect(colleague.getByRole("link", { name: "Account" })).toBeVisible();

    await colleague.goto(link);
    await expect(colleague.getByRole("heading", { name: "This invite doesn’t work" })).toBeVisible();
    await page.reload();
    await page.getByRole("button", { name: `Remove ${emails[1]}` }).click();
    await page.getByRole("button", { name: "Yes, remove" }).click();
    await expect(page.getByText(emails[1])).toHaveCount(0);
    await colleague.goto("/library");
    await expect(colleague.getByRole("heading", { name: "What’s your company called?" })).toBeVisible();
  } finally {
    await admin().from("account").delete().eq("name", company);
    const { data } = await admin().auth.admin.listUsers({ perPage: 1000 });
    await Promise.all(data.users.filter((u) => emails.includes(u.email!)).map((u) => admin().auth.admin.deleteUser(u.id)));
  }
});

test("a used-up month asks for a bigger plan, and paying for one opens it again", async ({ page }) => {
  const manager = await newManager("Limit Ltd");
  await admin().from("question").insert(Array.from({ length: PLANS.free.questions }, (_, i) => ({ account_id: manager.account, hash: `h${i}`, counted: true }))).throwOnError();
  await signIn(page, manager);
  await expect(page.getByText(`${PLANS.free.questions} of ${PLANS.free.questions}`)).toBeVisible();
  await page.goto("/search?q=ladder");
  await expect(page.getByRole("heading", { name: "This month’s questions are used up" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Closest passages" })).toHaveCount(0);

  await fakeCheckout(page);
  await page.getByRole("link", { name: "See the bigger plans" }).click();
  await expect(page.getByText("Payments are in test mode, so no money moves.")).toBeVisible();
  await page.getByRole("button", { name: "Choose Starter" }).click();
  await expect(page.getByText("You're on Starter. The next payment is on")).toBeVisible({ timeout: 15_000 });
  expect(await page.evaluate(() => (window as unknown as { lastOrder: object }).lastOrder)).toEqual({ key: "rzp_test_pretend", email: manager.email });
  await page.goto("/search?q=ladder");
  await expect(page.getByRole("heading", { name: "Closest passages" })).toBeVisible();

  // Canceling ends it at Razorpay at once and keeps what is paid for. The same plan can't be bought a second time.
  await page.getByRole("link", { name: "Plan and people" }).click();
  await page.getByRole("button", { name: "Cancel the plan" }).click();
  await page.getByRole("button", { name: "Yes, cancel it" }).click();
  await expect(page.getByText(/You're on Starter until .+ It's canceled, so nothing more is charged\./)).toBeVisible();
  const { data: [sub] } = await admin().from("subscription").select("id").eq("account_id", manager.account).throwOnError();
  expect(((await (await fetch(`http://localhost:${RAZORPAY_PORT}/v1/subscriptions/${sub.id}`)).json()) as { status: string }).status).toBe("cancelled");
  await expect(page.getByRole("button", { name: "Choose Starter" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Choose Business" })).toBeVisible();
});

test("closing the payment window, or no window at all, changes nothing", async ({ page }) => {
  const manager = await newManager();
  await signIn(page, manager);
  await fakeCheckout(page, false);
  await page.goto("/account");
  await page.getByRole("button", { name: "Choose Business" }).click();
  await expect(page.getByRole("button", { name: "Choose Business" })).toBeEnabled();
  await expect(page.getByText("You're on Free.")).toBeVisible();
  await page.route("https://checkout.razorpay.com/v1/checkout.js", (route) => route.abort());
  await page.reload();
  await page.getByRole("button", { name: "Choose Business" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "payment window didn't load" })).toBeVisible();
  // The second try reuses the first one's subscription instead of making another.
  expect((await admin().from("subscription").select("id").eq("account_id", manager.account).throwOnError()).data).toHaveLength(1);
});

test("the last manager deletes the company, and the paid plan stops with it", async ({ page }) => {
  const manager = await newManager("Short Lived");
  await signIn(page, manager);
  await fakeCheckout(page);
  await page.goto("/account");
  await page.getByRole("button", { name: "Choose Starter" }).click();
  await expect(page.getByText("You're on Starter. The next payment is on")).toBeVisible({ timeout: 15_000 });
  const { data: [sub] } = await admin().from("subscription").select("id").eq("account_id", manager.account).throwOnError();
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByText("This deletes Short Lived with 0 documents")).toBeVisible();
  await page.getByRole("button", { name: "Delete for good" }).click();
  await expect(page).toHaveURL(/\/$/);
  expect((await admin().from("account").select("id").eq("id", manager.account).throwOnError()).data).toEqual([]);
  const state = await (await fetch(`http://localhost:${RAZORPAY_PORT}/v1/subscriptions/${sub.id}`)).json() as { status: string };
  expect(state.status).toBe("cancelled");
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(manager.email);
  await page.getByLabel("Password").fill(manager.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "The email or password is wrong." })).toBeVisible();
});

test("a link from an email sets a new password", async ({ page }) => {
  const manager = await newManager();
  const { data } = await admin().auth.admin.generateLink({ type: "recovery", email: manager.email });
  const link = `/confirm?type=recovery&token_hash=${data.properties!.hashed_token}`;
  await page.goto(link);
  await page.getByRole("button", { name: "Go on" }).click();
  await page.getByLabel("New password").fill("a brand new password");
  await page.getByRole("button", { name: "Save the password" }).click();
  await page.waitForURL("**/library");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("link", { name: "Start free" }).first().waitFor();
  await page.goto(link);
  await page.getByRole("button", { name: "Go on" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "This link has expired or was already used." })).toBeVisible();
  await signIn(page, { email: manager.email, password: "a brand new password" });
});
