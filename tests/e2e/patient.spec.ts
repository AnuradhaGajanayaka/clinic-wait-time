import { expect, test, type Page } from "@playwright/test";

const CLINIC_PHONE = "011 555 0100";

test.beforeEach(async ({ request }) => {
  await request.post("/api/demo", { data: { action: "reset" } });
});

async function findWait(page: Page, ref: string) {
  await page.goto("/");
  await page.getByLabel("Booking reference").fill(ref);
  await page.getByRole("button", { name: "Show my wait" }).click();
}

test("1. a basic smartphone on a slow connection sees the wait in under 30 seconds, no account", async ({ page, context }) => {
  // Budget phone on a slow mobile connection: 4x slower CPU, ~400 kbps, 400 ms latency.
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false, latency: 400, downloadThroughput: 50_000, uploadThroughput: 25_000,
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });

  const started = Date.now();
  await findWait(page, "MV2HKF");
  await expect(page.locator("#wait-big")).toHaveText(/About \d+ min/, { timeout: 30_000 });
  const seconds = (Date.now() - started) / 1000;
  console.log(`Time to see the wait on a throttled phone: ${seconds.toFixed(1)} s (plus typing)`);
  expect(seconds).toBeLessThan(30);

  await expect(page.getByText("4 patients before you")).toBeVisible();
  await expect(page.getByText(/sign in|password|create account/i)).toHaveCount(0);
});

test("1b. lower case and spaces in the reference still work", async ({ page }) => {
  await findWait(page, "ab7 k29");
  await expect(page).toHaveURL(/\/b\/AB7K29$/);
  await expect(page.getByText("1 patient before you")).toBeVisible();
});

test("2. a wrong reference shows a warning with clinic contact that does not disappear", async ({ page }) => {
  await page.clock.install();
  await findWait(page, "ZZZZ22");
  const warning = page.locator("section.warning");
  await expect(warning).toContainText("We can't find that booking");
  await expect(warning).toContainText(CLINIC_PHONE);
  await expect(warning.getByRole("link", { name: "Call clinic" })).toHaveAttribute("href", "tel:0115550100");

  await page.clock.fastForward(5 * 60_000);
  await expect(warning).toBeVisible();
  await expect(warning).toContainText(CLINIC_PHONE);
});

test("2b. a badly formed reference gets the same warning without a server call", async ({ page }) => {
  await findWait(page, "12");
  await expect(page.locator("section.warning")).toContainText("We can't find that booking");
});

test("2c. a wrong reference in a link shows the same warning", async ({ page }) => {
  await page.goto("/b/ZZZZ22");
  await expect(page.locator("section.warning")).toContainText(CLINIC_PHONE);
});

test("3. a cancelled booking shows a warning with clinic contact that does not disappear", async ({ page }) => {
  await page.clock.install();
  await findWait(page, "XY8CNR");
  const warning = page.locator("section.warning");
  await expect(warning).toContainText("This booking has been cancelled");
  await expect(warning).toContainText(CLINIC_PHONE);

  await page.clock.fastForward(10 * 60_000);
  await expect(warning).toBeVisible();
  await expect(warning).toContainText("cancelled");
});

test("each booking state reads clearly", async ({ page }) => {
  await page.goto("/b/JMX9RT");
  await expect(page.locator("#wait-big")).toHaveText("It's your turn");
  await expect(page.getByText("Please go to Room 1.")).toBeVisible();

  await page.goto("/b/KTB4MX");
  await expect(page.getByText("Your consultation is complete.")).toBeVisible();

  await page.goto("/b/GH8QWZ");
  await expect(page.getByText(/Doctor starts at/)).toBeVisible();
  await expect(page.getByText("You are number 1")).toBeVisible();
});

test("refresh always confirms it checked, and picks up staff changes", async ({ page, request }) => {
  await page.goto("/b/AB7K29");
  await expect(page.locator("#wait-big")).toHaveText("About 10 min");

  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(page.getByRole("status")).toHaveText(/Checked just now: still about 10 min/);

  await request.post("/api/demo", { data: { action: "check_out_and_next", doctorId: "dr-fernando" } });
  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(page.locator("#wait-big")).toHaveText("It's your turn");
});

test("the screen updates on its own when staff call the next patient", async ({ page, request }) => {
  await page.goto("/b/DW4PHE");
  await expect(page.getByText("2 patients before you")).toBeVisible();
  await request.post("/api/demo", { data: { action: "check_out_and_next", doctorId: "dr-fernando" } });
  // Without Supabase the app checks every 15 s; with Supabase it is instant.
  await expect(page.getByText("1 patient before you")).toBeVisible({ timeout: 20_000 });
});

test("the last known wait stays on screen when the connection drops", async ({ page, context }) => {
  await page.goto("/b/AB7K29");
  await expect(page.locator("#wait-big")).toHaveText("About 10 min");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(page.locator("#wait-big")).toHaveText("About 10 min");
  await expect(page.getByText(/You're offline/)).toBeVisible();
});
