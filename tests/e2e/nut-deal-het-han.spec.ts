import { test, expect } from "./fixtures";

/**
 * #202: deal chưa chạy hoặc hết hạn thì nút trang chủ thành "Xem sản phẩm" về trang nhãn.
 * 12/12: ô và thẻ combo là combo đợt 11/12–03/01 (MIND-CB1..3, LOPOE mua 2 tính tiền 1); Uniura DC-05 chạy tới 03/01.
 * Chạy 2 chế độ (đặt ngày giả lập khi chạy, xem tests/e2e/w177-tam-dung-giu-hang.spec.ts):
 *   - mặc định (25/11, trước đợt 11/12): combo đợt mới "Xem sản phẩm"
 *   - NEXT_PUBLIC_NGAY_GIA_LAP=2026-12-15T10:00:00+07:00 npx playwright test nut-deal-het-han: "Xem deal"
 */
const NGAY = process.env.NEXT_PUBLIC_NGAY_GIA_LAP ?? "2026-11-25T12:00:00+07:00";
const NGAY_GON = NGAY.slice(0, 10);
const TRUOC_DOT = NGAY_GON < "2026-12-11";
const TRONG_DOT = NGAY_GON >= "2026-12-11" && NGAY_GON <= "2027-01-03";

// 13/12: dòng combo tự chạy lặp vô hạn nên mỗi thẻ có thêm bản sao (data-ban-sao); chỉ đếm thẻ gốc
const THE_COMBO = "#dong-combo a.the-combo:not([data-ban-sao])";

/** Ô combo đợt 11/12 trên lưới: id ô -> [deal, nhãn] */
const O_COMBO: Record<string, [string, string]> = {
  "combo-ruem": ["MIND-CB2", "RUEM"],
  "lopoe-mua-2": ["LP-SRM-2T1", "LOPOE"],
  "combo-jeeara": ["MIND-CB1", "JEEARA"],
  "combo-ruem-toc": ["MIND-CB3", "RUEM"],
};

test.describe("#202 · nút deal trang chủ theo ngày", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(120000);
    await page.addInitScript(() => localStorage.setItem("vive_da_khao_sat", "true"));
  });

  test("trước đợt 11/12: ô và thẻ combo đợt mới về danh mục nhãn, Uniura vẫn Xem deal", async ({ page }) => {
    test.skip(!TRUOC_DOT, "cần ngày giả lập trước 11/12");
    await page.goto("/");
    await expect(page.locator("#hang-combo")).toBeAttached({ timeout: 30000 });
    for (const [id, [, nhan]] of Object.entries(O_COMBO)) {
      const nut = page.locator(`#${id} a.tc-btn`);
      await expect(nut).toHaveText("Xem sản phẩm");
      await expect(nut).toHaveAttribute("href", `/danh-muc?thuong-hieu=${nhan}`);
    }
    await expect(page.locator("#deal-mat-na a.tc-btn")).toHaveText("Xem deal");
    const the = page.locator(THE_COMBO);
    await expect(the).toHaveCount(7);
    for (const href of await the.evaluateAll((els) => els.map((e) => e.getAttribute("href")))) {
      expect(href).toMatch(/^\/danh-muc\?thuong-hieu=|^\/deal\?id=DC-05$/);
    }
    await expect(the.first()).toHaveAttribute("aria-label", /Xem sản phẩm/);
  });

  test("bấm Xem sản phẩm ở ô LOPOE mua 2 tính tiền 1: chỉ ra sản phẩm LOPOE", async ({ page }) => {
    test.skip(!TRUOC_DOT, "cần ngày giả lập trước 11/12");
    await page.goto("/");
    const nut = page.locator("#lopoe-mua-2 a.tc-btn");
    await expect(nut).toHaveText("Xem sản phẩm");
    await nut.evaluate((el: HTMLElement) => el.click()); // khối 3D phía trên làm lệch tọa độ: bấm thẳng phần tử
    await expect(page).toHaveURL(/\/danh-muc\?thuong-hieu=LOPOE/, { timeout: 15000 });
    const the = page.locator("article");
    await expect(the.first()).toBeVisible();
    const n = await the.count();
    for (let i = 0; i < n; i++) await expect(the.nth(i)).toContainText(/LOPOE/i);
  });

  test("EN: View products", async ({ page }) => {
    test.skip(!TRUOC_DOT, "cần ngày giả lập trước 11/12");
    await page.goto("/?lang=en");
    await expect(page.locator("#lopoe-mua-2 a.tc-btn")).toHaveText("View products", { timeout: 30000 });
  });

  test("trong đợt 11/12–03/01: ô và thẻ combo là Xem deal", async ({ page }) => {
    test.skip(!TRONG_DOT, "cần NEXT_PUBLIC_NGAY_GIA_LAP trong 11/12–03/01");
    await page.goto("/");
    await expect(page.locator("#hang-combo")).toBeAttached({ timeout: 30000 });
    for (const [id, [deal]] of Object.entries(O_COMBO)) {
      const nut = page.locator(`#${id} a.tc-btn`);
      await expect(nut).toHaveText("Xem deal");
      await expect(nut).toHaveAttribute("href", `/deal?id=${deal}`);
    }
    await expect(page.locator(`${THE_COMBO}[href^='/deal?id=']`)).toHaveCount(7);
    await expect(page.locator(`${THE_COMBO}[href^='/danh-muc']`)).toHaveCount(0);
  });
});
