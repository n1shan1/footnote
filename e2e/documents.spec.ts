import type { Page } from "@playwright/test";
import { newManager } from "../tests/people.ts";
import { another, expect, test } from "./fixtures";

const upload = (page: Page, ...files: { name: string; body: string }[]) =>
  page.getByLabel("Files to upload").setInputFiles(files.map((f) => ({ name: f.name, mimeType: "text/plain", buffer: Buffer.from(f.body) })));

/** The note under the passage that is open. */
const source = (page: Page) => page.locator(".block:target .source");

test("traces a paragraph to its page, section and original file", async ({ library: page }) => {
  await page.getByRole("link", { name: /Quotes and agreements/ }).click();
  const passage = page.getByRole("link", { name: /^Don't start a job without a signed quote/ });
  await passage.click();
  await expect(source(page)).toContainText("Source: Page 1, Signed quotes and starting work.");
  await expect(passage).toHaveCSS("background-color", "rgb(255, 194, 221)");
  const original = source(page).getByRole("link", { name: "Open this page" });
  const address = (await original.getAttribute("href"))!;
  expect(address).toMatch(/\/file#page=1$/);
  const file = await page.request.get(address);
  expect(file.headers()["content-type"]).toBe("application/pdf");
  expect((await file.body()).subarray(0, 5).toString()).toBe("%PDF-");

  // The address of a passage works for someone who opens it later.
  await page.goto(page.url());
  await page.reload();
  await expect(source(page)).toContainText("Source: Page 1, Signed quotes and starting work.");
});

test("warns about the outdated policy and links to its replacement", async ({ library: page }) => {
  await page.getByRole("link", { name: /Refund policy 2024/ }).click();
  await expect(page.getByText("This document is out of date.")).toBeVisible();
  await page.getByRole("link", { name: "Refund policy 2026" }).click();
  await expect(page.getByRole("heading", { name: "Refund policy 2026", level: 1 })).toBeAttached();
  await expect(page.getByText("This document is out of date.")).toHaveCount(0);
});

test("uploads a PDF, a Word file and Markdown, then opens and deletes one", async ({ library: page, browser }) => {
  await page.getByLabel("Files to upload").setInputFiles(["tests/fixtures/from-chrome.pdf", "tests/fixtures/from-macos.docx"]);
  const mine = page.getByRole("region", { name: "Your documents" });
  await expect(mine.getByText("Ready. PDF, 2 pages")).toBeVisible({ timeout: 15_000 });
  await expect(mine.getByText("Ready. Word")).toBeVisible();
  await upload(page, { name: "yard.md", body: "# Yard rules\n\nLock the gate at 6 p.m.\n" });
  await mine.getByRole("link", { name: "Yard rules" }).click();
  await page.getByRole("link", { name: "Lock the gate at 6 p.m." }).click();
  await expect(source(page)).toContainText("Source: Line 3.");

  // Nobody else can open it: not another company, and not someone who is signed out.
  const address = page.url().split("#")[0];
  const stranger = await another(browser, await newManager());
  expect((await stranger.request.get(`${address}/file`)).status()).toBe(404);
  const refused = await stranger.request.get(address);
  expect(refused.status()).toBe(404);
  const theirs = await refused.text();
  expect(theirs).toContain("nothing at this address");
  expect(theirs).not.toMatch(/Yard rules|Lock the gate/);
  expect(await (await page.request.get(address)).text()).toContain("Lock the gate");
  const visitor = await another(browser);
  for (const path of [address, `${address}/file`]) {
    const reply = await visitor.request.get(path);
    expect(reply.url()).toContain("/sign-in?next=");
    expect(await reply.text()).not.toMatch(/Yard rules|Lock the gate/);
  }

  await page.getByRole("link", { name: "All documents" }).click();
  await expect(page.getByRole("region", { name: "Sample documents" })).toHaveCount(0); // They hid when the first one was ready.
  await mine.getByRole("button", { name: "Delete yard.md" }).click();
  await mine.getByRole("button", { name: "Delete for good" }).click();
  await expect(mine.getByText("Yard rules")).toHaveCount(0);
  await expect(mine.getByRole("listitem")).toHaveCount(2);
});

test("explains files it can't take or can't read", async ({ library: page }) => {
  await upload(page, { name: "photo.jpg", body: "not a photo" }, { name: "empty.md", body: "" });
  await expect(page.getByRole("alert").first()).toContainText("photo.jpg: Upload a PDF, Word (.docx) or Markdown (.md) file.");
  await expect(page.getByText("empty.md: Choose a file that isn't empty.")).toBeVisible();

  await upload(page, { name: "broken.pdf", body: "%PDF-1.7 broken" });
  await expect(page.getByText("This PDF is damaged and can't be read. Save a new copy and upload that.")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("This PDF is damaged and can't be read. Save a new copy and upload that.")).toBeVisible({ timeout: 15_000 });

  await upload(page, { name: "again.pdf", body: "%PDF-1.7 broken" });
  await expect(page.getByText("You've already uploaded this file.")).toBeVisible();
  await page.getByLabel("Files to upload").setInputFiles({ name: "big.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(4 * 1024 * 1024 + 1) });
  await expect(page.getByText("This file is over 4 MB. Upload a smaller one.")).toBeVisible();
});

test("shows a clear page for an address that doesn't exist", async ({ library: page }) => {
  for (const id of ["nope", "00000000-0000-4000-8000-000000000000"]) {
    await page.goto(`/documents/${id}`);
    await expect(page.getByRole("heading", { name: "There’s nothing at this address" })).toBeVisible();
  }
});

for (const width of [360, 768, 1440]) {
  test(`fits a ${width}px screen and works with a keyboard`, async ({ library: page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/library"); // A fresh page, so the first Tab starts at the top.
    const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await fits();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Harrow Test Co" })).toBeFocused();
    for (const next of [page.getByRole("link", { name: "Unanswered" }), page.getByRole("link", { name: "Plan and people" }), page.getByRole("button", { name: "Sign out" }),
      page.getByRole("button", { name: "Upload a document" }), page.getByLabel("For managers only"), page.getByRole("link", { name: "Get a bigger plan" })]) {
      await page.keyboard.press("Tab");
      await expect(next).toBeFocused();
    }
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Ask the documents")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Ask", exact: true })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Hide the samples" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: /Handling complaints/ })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: "Handling complaints", level: 1 })).toBeAttached();
    await fits();
    // An opened document glides into place for about 65 ms. A key pressed in that moment can lose its jump, which only a test is fast enough to do.
    await expect.poll(() => page.evaluate(async () => { const y = scrollY; await new Promise((done) => setTimeout(done, 100)); return scrollY - y; })).toBe(0);
    const heading = page.getByRole("navigation", { name: "Contents" }).getByRole("link", { name: "Response times" });
    await heading.press("Enter");
    await expect(source(page)).toContainText("Source: Response times.");
    await expect(source(page)).toBeInViewport();
  });
}
