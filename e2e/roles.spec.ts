import { join, newManager } from "../tests/people.ts";
import { another, expect, signIn, test } from "./fixtures";

const WAGE = "What is the starting hourly wage for a technician?";

test("the same question finds nothing for staff and an answer for a manager", async ({ manager, library, browser }) => {
  const staff = await another(browser, await join(manager));
  await expect(staff.getByRole("link", { name: "Unanswered" })).toHaveCount(0);
  await expect(staff.getByRole("button", { name: "Upload a document" })).toHaveCount(0);
  await expect(staff.getByText("Manager guide to pay and conduct")).toHaveCount(0);
  const kept = staff.waitForResponse("**/api/unanswered");
  await staff.getByLabel("Ask the documents").fill(WAGE);
  await staff.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(staff.getByRole("region", { name: "Answer" })).toContainText("I couldn’t find that in the documents.");
  expect((await kept).status()).toBe(204);
  await expect(staff.locator("main")).not.toContainText(/Manager guide|\$24/);

  await library.getByLabel("Ask the documents").fill(WAGE);
  await library.getByRole("button", { name: "Ask", exact: true }).click();
  const answer = library.getByRole("region", { name: "Answer" });
  await expect(answer).toContainText("The starting hourly wage for a technician is $24.");
  await answer.getByRole("link", { name: "Manager guide to pay and conduct" }).click();
  await expect(library.locator(".block[data-cited]")).toContainText("starting hourly wage");
  const path = new URL(library.url()).pathname;

  await library.getByRole("link", { name: "Unanswered" }).click();
  await expect(library.getByText("old-ladder-checklist-scan.pdf")).toBeVisible();
  await expect(library.getByText("It's probably a scan.")).toBeVisible();
  await expect(library.getByText(WAGE)).toBeVisible();
  await library.getByRole("button", { name: `Remove: ${WAGE}` }).click();
  await expect(library.getByText("None yet.")).toBeVisible();

  // Staff can't open the page or the file, even with their addresses.
  await staff.goto("/admin");
  await expect(staff.getByRole("heading", { name: "This page is for managers" })).toBeVisible();
  expect((await staff.request.get(`${path}/file`)).status()).toBe(404);
  expect(await (await staff.request.get(path)).text()).not.toMatch(/\$24|Pay bands/);
  expect((await staff.request.post("/api/documents", { multipart: { file: { name: "x.md", mimeType: "text/plain", buffer: Buffer.from("# x") } } })).status()).toBe(403);
});

test("a manager can upload a document for managers only", async ({ manager, library: page, browser }) => {
  await page.getByLabel("For managers only").check();
  await page.getByLabel("Files to upload").setInputFiles({ name: "plan.md", mimeType: "text/plain", buffer: Buffer.from("# Hiring plan\n\nHire two people in May.\n") });
  await expect(page.getByText("Ready. Managers only. Markdown")).toBeVisible({ timeout: 15_000 });
  const staff = await another(browser, await join(manager));
  await expect(staff.getByText("Your manager hasn’t added any yet.")).toBeVisible();
  await expect(staff.getByText("Hiring plan")).toHaveCount(0);
});

for (const width of [360, 768, 1440]) {
  test(`the managers' pages fit a ${width}px screen`, async ({ library: page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const [link, heading] of [["Unanswered", "What needs your attention"], ["Plan and people", "Plan and people"]]) {
      await page.getByRole("link", { name: link }).click();
      await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  });
}

test("nobody gets in without an account", async ({ browser }) => {
  const page = await another(browser);
  for (const path of ["/library", "/search?q=ladder", "/admin", "/account"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Sign in", level: 1 })).toBeVisible();
    expect(new URL(page.url()).searchParams.get("next")).toBe(path);
  }
  expect((await page.request.post("/api/unanswered", { data: { question: "x" } })).status()).toBe(401);
  expect((await page.request.post("/api/documents", { multipart: { file: { name: "x.md", mimeType: "text/plain", buffer: Buffer.from("# x") } } })).status()).toBe(401);

  // After signing in, the person is back where they wanted to go. An address outside the site is ignored.
  const person = await newManager();
  await page.goto("/sign-in?next=%2Fsearch%3Fq%3Dladder");
  await page.getByLabel("Email").fill(person.email);
  await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "The email or password is wrong." })).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveValue(person.email);
  await page.getByLabel("Password").fill(person.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Closest passages" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Start free" }).first()).toBeVisible();
  await signIn(page, person);
  await page.goto("/sign-in?next=%2F%2Fexample.com");
  await expect(page).toHaveURL(/\/library$/);
});

test("the health check reports a working app", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ documents: true, meaning: true });
});
