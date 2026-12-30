import { expect, test as base, type Browser, type Page } from "@playwright/test";
import { newManager, pay, removePeople, type Person } from "../tests/people.ts";

process.loadEnvFile(".env.local"); // Lets the tests make companies, and remove them.

export async function signIn(page: Page, person: Pick<Person, "email" | "password">) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(person.email);
  await page.getByLabel("Password").fill(person.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/library");
}
/** Another person in a browser of their own. */
export async function another(browser: Browser, person?: Person) {
  const page = await (await browser.newContext()).newPage();
  if (person) await signIn(page, person);
  return page;
}

/** The library of a new company on the Starter plan, opened by its manager. Fails on any browser error, and deletes the company afterwards. */
export const test = base.extend<{ manager: Person & { account: string }; library: Page }>({
  manager: async ({}, run) => {
    const manager = await newManager("Harrow Test Co");
    await pay(manager.account, "starter");
    await run(manager);
    await removePeople();
  },
  library: async ({ page, manager }, run) => {
    const problems: string[] = [];
    // A refused upload is also logged by the browser. The tests that expect one check its message.
    page.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !/status of 4\d\d/.test(m.text())) problems.push(m.text()); });
    page.on("pageerror", (e) => problems.push(e.message));
    await signIn(page, manager);
    await run(page);
    expect(problems).toEqual([]);
  },
});
export { expect };
