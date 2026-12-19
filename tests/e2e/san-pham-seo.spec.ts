import { expect, test } from "@playwright/test";

test.describe("SEO 16/12 · Trang sản phẩm /san-pham/<ten>-<ma_qr>", () => {
  test("gõ tắt /san-pham/sp0001 chuyển về địa chỉ có tên, trang có tiêu đề, canonical và JSON-LD Product", async ({ page }) => {
    await page.goto("/san-pham/sp0001?lang=vi");
    await expect(page).toHaveURL(/\/san-pham\/[a-z0-9-]+-sp0001$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    expect(canonical).toMatch(/\/san-pham\/[a-z0-9-]+-sp0001$/);
    const jsonLd = await page.locator('script[type="application/ld+json"]').first().textContent();
    expect(JSON.parse(jsonLd ?? "{}")["@type"]).toBe("Product");
  });

  test("bản tiếng Anh (?lang=en): canonical và hreflang cho khách nước ngoài (BOD 19/12)", async ({ page }) => {
    await page.goto("/san-pham/sp0001?lang=vi");
    const duong = new URL(page.url()).pathname;
    await page.goto(`${duong}?lang=en`);
    await expect(page).toHaveURL(new RegExp(`${duong}\\?lang=en$`));
    expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toMatch(/-sp0001\?lang=en$/);
    expect(await page.locator('link[rel="alternate"][hreflang="vi"]').getAttribute("href")).toMatch(/-sp0001$/);
    expect(await page.locator('link[rel="alternate"][hreflang="x-default"]').getAttribute("href")).toMatch(/-sp0001$/);
    await page.goto("/?lang=en");
    expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toMatch(/\/\?lang=en$/);
    expect(await page.title()).toMatch(/Korean Skincare/);
  });

  test("link QR cũ /q/sp0001 vẫn mở trang sản phẩm như trước", async ({ page }) => {
    const res = await page.goto("/q/sp0001?lang=vi");
    expect(res?.status()).toBe(200);
    await expect(page).toHaveURL(/\/q\/sp0001/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("mã sai thì 404, không lỗi", async ({ page }) => {
    const res = await page.goto("/san-pham/khong-co-ma");
    expect(res?.status()).toBe(404);
  });
});
