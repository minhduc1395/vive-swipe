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
