import { test, expect } from "./fixtures";

/**
 * #202: deal hết hạn thì nút trang chủ thành "Xem sản phẩm" về trang nhãn.
 * Chạy 2 chế độ (đặt ngày giả lập khi chạy, xem tests/e2e/w177-tam-dung-giu-hang.spec.ts):
 *   - mặc định (25/11, trong hạn deal): nút "Xem deal"
 *   - NEXT_PUBLIC_NGAY_GIA_LAP=2026-12-08T10:00:00+07:00 npx playwright test nut-deal-het-han: "Xem sản phẩm"
 */
const NGAY = process.env.NEXT_PUBLIC_NGAY_GIA_LAP ?? "2026-11-25T12:00:00+07:00";
const HET_HAN = NGAY.slice(0, 10) > "2026-11-29" && NGAY.slice(0, 10) < "2026-12-11";
const TRONG_HAN = NGAY.slice(0, 10) <= "2026-11-29";

test.describe("#202 · nút deal trang chủ theo ngày", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(120000);
    await page.addInitScript(() => localStorage.setItem("vive_da_khao_sat", "true"));
  });

  test("deal hết hạn: chỉ còn liên kết deal Uniura (DC-05), 6 nút Xem sản phẩm, thẻ combo hết hạn về danh mục", async ({ page }) => {
    test.skip(!HET_HAN, "cần NEXT_PUBLIC_NGAY_GIA_LAP trong 30/11–10/12");
    await page.goto("/");
    await expect(page.locator("#hang-combo")).toBeAttached({ timeout: 30000 });
    // BOD 12/12: Uniura mua 4 tặng 1 (DC-05) chạy tiếp tới 03/01/2027
    for (const href of await page.locator('a[href^="/deal?id="]').evaluateAll((els) => els.map((e) => e.getAttribute("href")))) {
      expect(href).toBe("/deal?id=DC-05");
    }
    await expect(page.locator("#deal-mat-na a.tc-btn")).toHaveText("Xem deal");
    const oDeal = ["combo-lopoe-bo3", "combo-lopoe-kem-amp", "deal-pdrn", "combo-vampire-glow", "combo-lopoe-2srm", "qua-lopoe"];
    for (const id of oDeal) await expect(page.locator(`#${id} a.tc-btn`)).toHaveText("Xem sản phẩm");
    const the = page.locator("#hang-combo a.the-combo");
    await expect(the).toHaveCount(7);
    for (const href of await the.evaluateAll((els) => els.map((e) => e.getAttribute("href")))) {
      expect(href).toMatch(/^\/danh-muc\?thuong-hieu=|^\/deal\?id=DC-05$/);
    }
    await expect(the.first()).toHaveAttribute("aria-label", /Xem sản phẩm/);
  });

  test("bấm Xem sản phẩm: Bộ 3 LOPOE chỉ ra sản phẩm LOPOE", async ({ page }) => {
    test.skip(!HET_HAN, "cần NEXT_PUBLIC_NGAY_GIA_LAP trong 30/11–10/12");
    for (const [oId, nhan] of [["combo-lopoe-bo3", "LOPOE"]] as const) {
      await page.goto("/");
      const nut = page.locator(`#${oId} a.tc-btn`);
      await nut.scrollIntoViewIfNeeded();
      await expect(nut).toHaveText("Xem sản phẩm");
      await nut.click();
      await expect(page).toHaveURL(new RegExp(`/danh-muc\\?thuong-hieu=${nhan}`));
      const the = page.locator("article");
      await expect(the.first()).toBeVisible();
      const n = await the.count();
      for (let i = 0; i < n; i++) await expect(the.nth(i)).toContainText(new RegExp(nhan, "i"));
    }
  });

  test("EN: View products", async ({ page }) => {
    test.skip(!HET_HAN, "cần NEXT_PUBLIC_NGAY_GIA_LAP trong 30/11–10/12");
    await page.goto("/?lang=en");
    const nut = page.locator("#combo-lopoe-bo3 a.tc-btn");
    await expect(nut).toHaveText("View products", { timeout: 30000 });
  });

  test("trong hạn deal: nút và thẻ quay lại Xem deal", async ({ page }) => {
    test.skip(!TRONG_HAN, "cần ngày giả lập trong hạn deal");
    await page.goto("/");
    await expect(page.locator("#hang-combo")).toBeAttached({ timeout: 30000 });
    await expect(page.locator("#combo-lopoe-bo3 a.tc-btn")).toHaveText("Xem deal");
    await expect(page.locator("#combo-lopoe-bo3 a.tc-btn")).toHaveAttribute("href", "/deal?id=LOPOE-COMBO-BO3");
    await expect(page.locator('#hang-combo a.the-combo[href^="/deal?id="]').first()).toBeVisible();
    await expect(page.locator("#hang-combo a.the-combo[href^='/danh-muc']")).toHaveCount(0);
  });
});
