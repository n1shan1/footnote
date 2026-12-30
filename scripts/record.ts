// Makes the portfolio screenshots and a 60-second recording of the running app.
// It makes a company for this and deletes it afterwards, so it only works where .env.local holds the keys of the same app.
// Run: npm run assets, or with another address: npm run assets -- http://localhost:3130
import { copyFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "@playwright/test";
import { join, newManager, pay, removePeople, type Person } from "../tests/people.ts";

const site = process.argv[2] ?? "http://localhost:3002";
const docs = fileURLToPath(new URL("../docs/", import.meta.url));
const wage = "What is the starting hourly wage for a technician?";
const answer = (page: Page) => page.getByRole("region", { name: "Answer" }).getByText(/Source:|I couldn’t find/).first();
const manager = await newManager("Harrow & Pike Roofing");
await pay(manager.account, "starter");
const staff = await join(manager);
const signIn = async (page: Page, person: Person) => {
  await page.context().clearCookies();
  await page.goto(`${site}/sign-in`);
  await page.getByLabel("Email").fill(person.email);
  await page.getByLabel("Password").fill(person.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/library");
};

const browser = await chromium.launch();
for (const [name, width, height] of [["desktop", 1440, 900], ["mobile", 390, 844]] as const) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: name === "mobile" ? 2 : 1 });
  const shot = (what: string) => page.screenshot({ path: `${docs}images/${name}-${what}.png` });
  await page.goto(site, { waitUntil: "networkidle" });
  await page.waitForTimeout(3000); // The headline and the first answer arrive one after the other.
  await shot("landing");
  await signIn(page, staff);
  await page.goto(`${site}/library`, { waitUntil: "networkidle" });
  await shot("home");
  await page.goto(`${site}/search?q=${encodeURIComponent("Can I start a job without a signed quote?")}`);
  await answer(page).waitFor();
  if (await page.getByText("Search by meaning isn").count()) throw new Error("The embed function isn't running, so search is using words only. Run npm run db:stop, then npm run db:start.");
  await shot("answer");
  await page.getByRole("region", { name: "Answer" }).getByRole("link").first().click();
  await page.locator(".block[data-cited]").first().waitFor();
  await page.waitForTimeout(800);
  await shot("source");
  const kept = page.waitForResponse("**/api/unanswered");
  await page.goto(`${site}/search?q=${encodeURIComponent("Do we test staff for drugs?")}`);
  await kept;
  await signIn(page, manager);
  await page.getByRole("link", { name: "Unanswered" }).click();
  await page.getByRole("heading", { name: "What needs your attention", level: 1 }).waitFor();
  await shot("admin");
  await page.getByRole("link", { name: "Plan and people" }).click();
  await page.getByRole("heading", { name: "Plan and people", level: 1 }).waitFor();
  await shot("account");
  await page.close();
}

const size = { width: 1280, height: 720 };
const context = await browser.newContext({ viewport: size, recordVideo: { dir: `${docs}recording`, size } });
const page = await context.newPage();
/** A caption at the bottom of the recording. It is not part of the app. */
const say = async (text: string, seconds: number) => {
  await page.evaluate((words) => {
    const bar = document.querySelector<HTMLElement>("#caption") ?? document.body.appendChild(Object.assign(document.createElement("div"), { id: "caption" }));
    bar.textContent = words;
    bar.style.cssText = "position:fixed;inset:auto 0 0;z-index:9;padding:18px 32px;background:#18231c;color:#fff;font-size:24px;font-weight:600;text-align:center";
  }, text);
  await page.waitForTimeout(seconds * 1000);
};
const ask = async (question: string) => {
  const box = page.getByLabel("Ask the documents");
  await box.fill("");
  await box.pressSequentially(question, { delay: 35 });
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await page.waitForURL((url) => url.searchParams.get("q") === question);
  await answer(page).waitFor();
};
await page.goto(site, { waitUntil: "networkidle" });
await say("Company rules sit in scattered PDFs and Word files. Staff can't find the answer.", 5);
await signIn(page, staff);
await say("Everyone in the company signs in. This is what staff see.", 3);
await ask("Can I start a job without a signed quote?");
await say("Ask a question. Get the answer and exactly where it comes from.", 5);
await page.getByRole("region", { name: "Answer" }).getByRole("link").first().click();
await page.locator(".block[data-cited]").first().waitFor();
await say("One click opens the paragraph in its document.", 5);
await page.goto(`${site}/library`, { waitUntil: "networkidle" });
await ask(wage);
await say("No answer in the documents you can read? It says so and never guesses.", 6);
await signIn(page, manager);
await say("This one is in a document for managers. A manager signs in and asks again.", 4);
await ask(wage);
await say("Same question. Now there is an answer, from a guide staff can't reach.", 6);
await page.getByRole("link", { name: "Unanswered" }).click();
await page.getByRole("heading", { name: "What needs your attention", level: 1 }).waitFor();
await say("Managers see what staff asked and which files need fixing.", 5);
await say("Concept project with invented documents. Built with Next.js and Supabase.", 4);
const video = page.video()!;
await context.close();
copyFileSync(await video.path(), `${docs}demo.webm`);
rmSync(`${docs}recording`, { recursive: true });
await browser.close();
await removePeople();
console.log("Saved docs/images and docs/demo.webm");
