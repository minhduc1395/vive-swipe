import { test, expect } from "./fixtures";

// #173: dải thông báo trang chủ: hẹn gặp ở Christmas Square, 1 dòng gọn trên điện thoại
const DAI = ".tc-v3 .dai";

test.describe("#173 · Dải thông báo trang chủ", () => {
  test.beforeEach(() => {
    test.setTimeout(120000);
  });

  for (const w of [360, 390, 412]) {
    test(`điện thoại ${w}px: chữ ngắn, 1 dòng, cao <= 36px, không tràn`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 800 });
      await page.goto("/");
      const dai = page.locator(DAI);
      await expect(dai).toContainText("Christmas Square", { timeout: 30000 });
      await expect(dai).not.toContainText("800K");
      await expect(dai).toContainText("Hẹn gặp bạn tại VIVE · Christmas Square 11/12 – 03/01", { useInnerText: true });
      await expect(dai).not.toContainText("Union Square", { useInnerText: true });
      await expect(dai.locator("a, button")).toHaveCount(0);
      const box = await dai.boundingBox();
      expect(box?.height ?? 99).toBeLessThanOrEqual(36);
      const fs = await dai.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      expect(fs).toBeGreaterThanOrEqual(12);
      expect(fs).toBeLessThanOrEqual(13);
      const kq = await dai.evaluate((el) => {
        const sp = [...el.querySelectorAll("span")].find((s) => getComputedStyle(s).display !== "none")!;
        return { sw: el.scrollWidth, cw: el.clientWidth, spw: sp.getBoundingClientRect().width };
      });
      expect(kq.sw).toBeLessThanOrEqual(kq.cw);
      expect(kq.spw).toBeLessThanOrEqual(w - 24);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }

  test("1440px: chữ dài, 14px, 1 dòng", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const dai = page.locator(DAI);
    await expect(dai).toContainText("Giáng sinh này, hẹn gặp bạn tại VIVE · Christmas Square, Union Square · 11/12 – 03/01", { timeout: 30000 });
    await expect(dai).not.toContainText("800K");
    expect(await dai.evaluate((el) => getComputedStyle(el).fontSize)).toBe("14px");
    expect((await dai.boundingBox())?.height ?? 99).toBeLessThan(50);
  });

  test("1024px: chữ dài vẫn 1 dòng", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.goto("/");
    const dai = page.locator(DAI);
    await expect(dai).toContainText("Union Square", { timeout: 30000 });
    expect((await dai.boundingBox())?.height ?? 99).toBeLessThan(50);
  });

  test("tiếng Anh: dài/ngắn đúng", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/?lang=en");
    await expect(page.locator(DAI)).toContainText("This Christmas, meet us at VIVE · Christmas Square, Union Square · 11 Dec – 3 Jan", { timeout: 30000 });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator(DAI)).toContainText("See you at VIVE · Christmas Square, 11 Dec – 3 Jan", { useInnerText: true });
  });
});
