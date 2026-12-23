import { createClient } from "@supabase/supabase-js";
import { expect, test as base, type Page } from "@playwright/test";

process.loadEnvFile(".env.local"); // Lets the tests remove what they upload.
const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });

/** The library. Fails on any browser error, and deletes the visitor's uploads afterwards. */
export const test = base.extend<{ library: Page }>({
  library: async ({ page }, run) => {
    const problems: string[] = [];
    // A refused upload is also logged by the browser. The tests that expect one check its message.
    page.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !/status of 4\d\d/.test(m.text())) problems.push(m.text()); });
    page.on("pageerror", (e) => problems.push(e.message));
    await page.goto("/library");
    await run(page);
    const cookies = (await page.context().cookies()).filter((c) => c.name.includes("auth-token")).sort((a, b) => a.name.localeCompare(b.name));
    if (cookies.length) {
      const session = JSON.parse(Buffer.from(cookies.map((c) => c.value).join("").replace("base64-", ""), "base64url").toString());
      await admin.auth.admin.deleteUser(session.user.id);
    }
    expect(problems).toEqual([]);
  },
});
export { expect };
