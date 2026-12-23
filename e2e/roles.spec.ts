import { expect, test } from "./fixtures";

test("the same question finds nothing for staff and an answer for a manager", async ({ library: page }) => {
  const question = "What is the starting hourly wage for a technician?";
  const ask = async () => {
    await page.goto("/");
    await page.getByLabel("Ask the documents").fill(question);
    await page.getByRole("button", { name: "Ask", exact: true }).click();
  };
  const answer = page.getByRole("region", { name: "Answer" });
  const to = async (role: "staff" | "manager") => {
    await page.getByRole("button", { name: `Switch to ${role}` }).click();
    await expect(page.getByText(`Viewing as ${role}`)).toBeVisible();
  };

  // Trying the manager's view first gives this visitor a private area, so their question is kept.
  await to("manager");
  await to("staff");
  await expect(page.getByRole("link", { name: "Admin" })).toHaveCount(0);
  await expect(page.getByText("Manager guide to pay and conduct")).toHaveCount(0);
  await ask();
  await expect(answer).toContainText("I couldn’t find that in the documents.");
  await expect(page.locator("main")).not.toContainText(/Manager guide|\$24/);

  await to("manager");
  await ask();
  await expect(answer).toContainText("The starting hourly wage for a technician is $24.");
  await answer.getByRole("link", { name: "Manager guide to pay and conduct" }).click();
  await expect(page.locator(".block[data-cited]")).toContainText("starting hourly wage");
  const address = page.url();

  await page.getByRole("link", { name: "Admin" }).click();
  await expect(page.getByText("old-ladder-checklist-scan.pdf")).toBeVisible();
  await expect(page.getByText("It's probably a scan.")).toBeVisible();
  await expect(page.getByText(question)).toBeVisible();
  await page.getByRole("button", { name: `Remove: ${question}` }).click();
  await expect(page.getByText("None yet.")).toBeVisible();

  // Back as staff, the page and the file are gone even with their addresses.
  await to("staff");
  await expect(page.getByRole("heading", { name: "This page is for managers" })).toBeVisible();
  const path = new URL(address).pathname;
  expect((await page.request.get(`${path}/file`)).status()).toBe(404);
  expect(await (await page.request.get(path)).text()).not.toMatch(/\$24|Pay bands/);
});

test("a manager can upload a document for managers only", async ({ library: page }) => {
  await page.getByRole("button", { name: "Switch to manager" }).click();
  await page.getByLabel("For managers only").check();
  await page.getByLabel("Files to upload").setInputFiles({ name: "plan.md", mimeType: "text/plain", buffer: Buffer.from("# Hiring plan\n\nHire two people in May.\n") });
  await expect(page.getByText("Ready. Managers only. Markdown")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Switch to staff" }).click();
  await expect(page.getByText("Hiring plan")).toHaveCount(0);
});

for (const width of [360, 768, 1440]) {
  test(`the admin page fits a ${width}px screen`, async ({ library: page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.getByRole("button", { name: "Switch to manager" }).click();
    await page.getByRole("link", { name: "Admin" }).click();
    await expect(page.getByRole("heading", { name: "Admin", level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test("the health check reports a working app", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ documents: true, meaning: true });
});
