import { expect, test } from "@playwright/test";
import { unanswerable } from "../tests/questions";

// These use the free stand-in. scripts/evaluate.ts asks the real model.

test("answers the demo question with a passage that opens in its document", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => { if (["error", "warning"].includes(m.type())) problems.push(m.text()); });
  page.on("pageerror", (e) => problems.push(e.message));
  await page.goto("/");
  await page.getByLabel("Ask the documents").fill("Can I start a job without a signed quote?");
  await page.keyboard.press("Enter");
  const answer = page.getByRole("region", { name: "Answer" });
  await expect(answer.getByRole("listitem")).toHaveCount(1);
  await expect(answer).toContainText("Don't start a job without a signed quote.");
  await expect(answer).toContainText("Source: Quotes and agreements, Page 1, Signed quotes and starting work");
  const passages = page.getByRole("region", { name: "Closest passages" });
  await expect(passages.getByRole("listitem")).toHaveCount(5);
  await expect(passages).not.toContainText("match your words only");

  // The answer opens one paragraph. The passage under it opens both of its paragraphs.
  await answer.getByRole("link").click();
  await expect(page.locator(".block[data-cited]")).toHaveCount(1);
  await expect(page.locator(".block[data-cited]")).toContainText("Don't start a job without a signed quote.");
  await page.goBack();
  const first = passages.getByRole("listitem").first();
  await first.getByRole("link").click();
  const cited = page.locator(".block[data-cited] .words");
  await expect(cited).toHaveCount(2);
  await expect(cited.first()).toBeInViewport();
  await expect(cited.last()).toHaveCSS("background-color", "rgb(255, 194, 221)");
  await expect(page.locator(".block:target .source")).toContainText("Source: Page 1, Signed quotes and starting work.");
  expect(problems).toEqual([]);
});

test("says it couldn't find an answer to all 10 unanswerable questions", async ({ page }) => {
  expect(unanswerable).toHaveLength(10);
  for (const question of unanswerable) {
    await page.goto(`/search?q=${encodeURIComponent(question)}`);
    const answer = page.getByRole("region", { name: "Answer" });
    await expect(answer).toContainText("I couldn’t find that in the documents.");
    await expect(answer.getByRole("listitem")).toHaveCount(0);
  }
});

test("handles an empty address, code in the question and a very long question", async ({ page }) => {
  await page.goto("/search");
  await expect(page.getByLabel("Ask the documents")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Closest passages" })).toHaveCount(0);
  for (const q of ["<script>alert(1)</script> ladder", "ladder ".repeat(500)]) {
    await page.goto(`/search?q=${encodeURIComponent(q)}`);
    await expect(page.getByRole("heading", { name: "Closest passages" })).toBeVisible();
  }
});

for (const width of [360, 768, 1440]) {
  test(`search results fit a ${width}px screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/search?q=refund+after+cancelling");
    await expect(page.getByRole("heading", { name: "Closest passages" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}
