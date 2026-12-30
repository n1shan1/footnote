import { expect, test } from "@playwright/test";

for (const width of [360, 768, 1440]) {
  test(`the landing page shows a source for each answer, at ${width} px`, async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (m) => { if (["error", "warning"].includes(m.type())) problems.push(m.text()); });
    page.on("pageerror", (e) => problems.push(e.message));
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const answer = page.getByRole("status");
    await expect(answer).toHaveText("Don’t start a job without a signed quote.");
    await page.getByRole("button", { name: /wifi password/ }).click();
    await expect(answer).toHaveText(/^I couldn’t find that/);
    await page.getByRole("button", { name: /hourly wage/ }).click();
    await expect(answer).toHaveText(/^I couldn’t find that/);
    await page.getByRole("button", { name: "Manager", exact: true }).click();
    await expect(answer).toContainText("$24");
    await expect(page.getByRole("link", { name: "Ask for one like this" })).toHaveCount(0); // No CONTACT_URL is set.
    for (const name of ["It knows which policy is out of date.", "Same question, two people.", "It says when it doesn’t know."]) await expect(page.getByRole("heading", { name })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const plans = page.locator("#plans").getByRole("listitem").filter({ has: page.getByRole("heading") });
    await expect(plans).toHaveCount(3);
    await expect(plans.nth(1)).toContainText("₹499 a month");
    await expect(page.locator("#plans")).toContainText("Payments are in test mode right now, so no money moves.");
    await page.getByRole("link", { name: "Start free" }).first().click();
    await expect(page.getByRole("heading", { name: "Start free", level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect(problems).toEqual([]);
  });
}

test("only the landing page is for search engines", async ({ request }) => {
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /library");
  expect((await request.get("/opengraph-image")).headers()["content-type"]).toBe("image/png");
});
