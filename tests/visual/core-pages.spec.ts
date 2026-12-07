import { test, expect } from "../fixtures/test";

test("wine catalogue visual baseline", async ({ page }) => {
  await page.goto("/wines");
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveScreenshot("wine-catalogue.png", { fullPage: true });
});

test("wine detail visual baseline", async ({ page }) => {
  await page.goto("/wines/playwright-shiraz");
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveScreenshot("wine-detail.png", { fullPage: true });
});

/* Mobile viewport visual baselines */
test("wine catalogue visual baseline (mobile)", async ({ page }) => {
  await page.setViewportSize({width: 375, height: 667});
  await page.goto("/wines");
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveScreenshot("wine-catalogue-mobile.png", { fullPage: true });
});

test("wine detail visual baseline (mobile)", async ({ page }) => {
  await page.setViewportSize({width: 375, height: 667});
  await page.goto("/wines/playwright-shiraz");
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveScreenshot("wine-detail-mobile.png", { fullPage: true });
});

/* Tablet viewport visual baselines */
test("wine catalogue visual baseline (tablet)", async ({ page }) => {
  await page.setViewportSize({width: 768, height: 1024});
  await page.goto("/wines");
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveScreenshot("wine-catalogue-tablet.png", { fullPage: true });
});

test("wine detail visual baseline (tablet)", async ({ page }) => {
  await page.setViewportSize({width: 768, height: 1024});
  await page.goto("/wines/playwright-shiraz");
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveScreenshot("wine-detail-tablet.png", { fullPage: true });
});