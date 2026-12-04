import { test, expect } from "./fixtures";
import { KHOA_GIO_HANG } from "@/lib/kho-luu-tru";
import { dangTamDungGiuHang } from "@/lib/giu-hang/tam-dung";

/**
 * #177 (BOD 04/12): booth đóng 30/11 – hết 10/12 thì web tạm dừng tạo đơn giữ hàng.
 * Ngày giả lập là biến NEXT_PUBLIC_ nhúng vào bundle của máy chủ thử, nên bộ này chỉ chạy khi máy chủ được bật với ngày trong khoảng tạm dừng:
 *   NEXT_PUBLIC_NGAY_GIA_LAP=2026-12-05T10:00:00+07:00 npx playwright test w177
 * Với ngày mặc định của e2e (25/11) bộ này bỏ qua, các test giữ hàng khác chạy như cũ (form vẫn mở).
 */
const NGAY = process.env.NEXT_PUBLIC_NGAY_GIA_LAP ?? "2026-11-25T12:00:00+07:00";
const TAM_DUNG = dangTamDungGiuHang(new Date(NGAY));
const CAU = {
  vi: "Giữ hàng tạm dừng. Hẹn gặp bạn tại VIVE · Christmas Square, Tầng LL2 Union Square từ 11/12.",
  en: "Reservations are paused. See you at VIVE · Christmas Square, Level LL2 Union Square from 11 Dec.",
};

test.describe("#177 · tạm dừng giữ hàng (ngày giả lập trong 30/11 – 10/12)", () => {
  test.skip(!TAM_DUNG, `ngày giả lập ${NGAY} ngoài khoảng tạm dừng`);

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/quet");
    await page.evaluate((key) => {
      window.localStorage.setItem(key, JSON.stringify([{ loai: "san_pham", sanPhamId: "LOPOE-CF", soLuong: 1 }]));
    }, KHOA_GIO_HANG);
  });

  for (const lang of ["vi", "en"] as const) {
    test(`/gio (${lang}): thay nút Giữ hàng bằng dòng tạm dừng, không còn link tới form, không tràn ngang`, async ({ page }) => {
      await page.goto(lang === "en" ? "/gio?lang=en" : "/gio");
      const dong = page.locator("[data-tam-dung-giu-hang]");
      await expect(dong).toHaveText(CAU[lang]);
      await expect(page.locator('main a[href="/giu-hang"], section a[href="/giu-hang"]')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });

    test(`/giu-hang (${lang}): không hiện form tạo đơn, hiện dòng tạm dừng`, async ({ page }) => {
      await page.goto(lang === "en" ? "/giu-hang?lang=en" : "/giu-hang");
      await expect(page.locator("[data-tam-dung-giu-hang]")).toHaveText(CAU[lang]);
      await expect(page.locator("form")).toHaveCount(0);
      await expect(page.locator('input[name="ten"], input[type="tel"]')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }

  test("vẫn quẹt, xem giỏ, xem trang mã đã có", async ({ page }) => {
    await page.goto("/gio");
    await expect(page.getByText("LOPOE").first()).toBeVisible();
    const r = await page.goto("/giu-hang/VIVE-0000");
    expect(r?.status()).toBeLessThan(500);
  });
});
