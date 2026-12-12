import { test, expect } from "./fixtures";

/**
 * #216: /new-arrival không còn liên kết deal trống khi deal hết hạn; /danh-muc không gọi ảnh cũ /products/*.webp 404.
 * Mặc định ngày giả lập 25/11 (trong hạn deal). Kiểm phần hết hạn:
 *   NEXT_PUBLIC_NGAY_GIA_LAP=2026-12-09T10:00:00+07:00 npx playwright test deal-landing-anh-216
 */
const NGAY = process.env.NEXT_PUBLIC_NGAY_GIA_LAP ?? "2026-11-25T12:00:00+07:00";
const HET_HAN = NGAY.slice(0, 10) > "2026-11-29" && NGAY.slice(0, 10) < "2026-12-11";
const TRONG_HAN = NGAY.slice(0, 10) <= "2026-11-29";

test.describe("#216 · deal hết hạn trên /new-arrival, ảnh 404 ở /danh-muc", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(120000);
    await page.addInitScript(() => localStorage.setItem("vive_da_khao_sat", "true"));
  });

  test("deal hết hạn: /new-arrival không còn /deal?id=, thẻ về đúng nhãn", async ({ page }) => {
    test.skip(!HET_HAN, "cần NEXT_PUBLIC_NGAY_GIA_LAP trong 30/11–10/12");
    await page.goto("/new-arrival");
    const pink = page.locator('#dang-chay a[data-deal="COMBO-PINK"]');
    await expect(pink).toBeAttached({ timeout: 30000 });
    // BOD 12/12: Uniura mua 4 tặng 1 (DC-05) chạy tiếp tới 03/01/2027, nên chỉ còn liên kết deal của DC-05
    for (const href of await page.locator('a[href^="/deal?id="]').evaluateAll((els) => els.map((e) => e.getAttribute("href")))) {
      expect(href).toBe("/deal?id=DC-05");
    }
    await expect(pink).toHaveAttribute("href", "/danh-muc?thuong-hieu=Medicube");
    await expect(pink).toHaveAttribute("aria-label", /Xem sản phẩm/);
    await expect(page.locator('#dang-chay a[data-deal="DC-05"]')).toHaveAttribute("href", "/deal?id=DC-05");
  });

  test("trong hạn deal: /new-arrival quay lại Xem deal", async ({ page }) => {
    test.skip(!TRONG_HAN, "cần ngày giả lập trong hạn deal");
    await page.goto("/new-arrival");
    const pink = page.locator('#dang-chay a[data-deal="COMBO-PINK"]');
    await expect(pink).toBeAttached({ timeout: 30000 });
    await expect(pink).toHaveAttribute("href", "/deal?id=COMBO-PINK");
  });

  for (const duongDan of ["/danh-muc", "/danh-muc?thuong-hieu=LOPOE"]) {
    test(`${duongDan}: không có request ảnh /products/ lỗi`, async ({ page }) => {
      const loi: string[] = [];
      page.on("response", (r) => {
        if (r.status() >= 400 && new URL(r.url()).pathname.startsWith("/products/")) loi.push(`${r.status()} ${r.url()}`);
      });
      await page.goto(duongDan);
      await expect(page.locator("article").first()).toBeVisible({ timeout: 30000 });
      await page.waitForLoadState("networkidle");
      expect(loi).toEqual([]);
      // ảnh vẫn hiện (kho media mock hoặc chữ thương hiệu thay ảnh), lưới đủ thẻ
      expect(await page.locator("article").count()).toBeGreaterThan(0);
    });
  }
});
