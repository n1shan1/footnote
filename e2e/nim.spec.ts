import { NIM_PORT } from "../playwright.config";
import { expect, test } from "./fixtures";

// The app connected to a pretend NVIDIA. scripts/evaluate.ts asks the real one.
test.use({ baseURL: `http://localhost:${NIM_PORT}` });

test("shows an answer from the model with a link to its source", async ({ library: page }) => {
  await page.goto("/search?q=signed+quote");
  const answer = page.getByRole("region", { name: "Answer" });
  await expect(answer.getByRole("listitem")).toContainText("Yes, this is the rule.");
  await expect(answer).toContainText("Written by AI from the passages below.");
  await answer.getByRole("link").click();
  await expect(page.locator(".block[data-cited]")).toHaveCount(1);
});

for (const [question, message] of [
  ["ladder with the wrong key", "key for its AI service is missing or was refused"],
  ["ladder with a retired model", "the AI model the app uses isn’t available"],
  ["ladder in the rush hour", "too many requests right now. Wait a minute"],
  ["ladder in a power cut", "The written answer didn’t arrive"],
  ["ladder, and invent something", "didn’t pass its source check"],
]) {
  test(`explains it when there is no answer: ${question}`, async ({ library: page }) => {
    await page.goto(`/search?q=${encodeURIComponent(question)}`);
    const answer = page.getByRole("region", { name: "Answer" });
    await expect(answer).toContainText(message);
    await expect(answer.getByRole("listitem")).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Closest passages" }).getByRole("listitem")).toHaveCount(5);
  });
}

test("explains a failed upload, and reads the next one", async ({ library: page }) => {
  const upload = (name: string, body: string) => page.getByLabel("Files to upload").setInputFiles({ name, mimeType: "text/plain", buffer: Buffer.from(body) });
  const mine = page.getByRole("region", { name: "Your documents" });
  await upload("busy.md", "# Notes\n\nOpen in the rush hour.\n");
  await expect(mine).toContainText("The AI service has too many requests right now. Wait a minute, then try again.");
  await expect(mine.getByRole("button", { name: "Try again" })).toBeVisible();
  await upload("yard.md", "# Yard rules\n\nLock the gate at 6 p.m.\n");
  await expect(mine.getByRole("link", { name: "Yard rules" })).toBeVisible();
});

test("says so when no document has been read by the model in use", async ({ library: page }) => {
  await page.goto("/search?q=signed+quote");
  await expect(page.getByRole("region", { name: "Closest passages" })).toContainText("match your words only");
  expect(await (await page.request.get("/api/health")).json()).toEqual({ documents: true, meaning: false });
});
