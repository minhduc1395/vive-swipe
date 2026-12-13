import { test, expect } from "./fixtures";

/**
 * Giao diện Giáng sinh cho web khách (lib/mua-le.ts + components/mua-le).
 * E2E chạy với ngày giả lập 25/11 nên mùa lễ đang tắt; bật bằng ?mua=giang-sinh để kiểm:
 * trang trí hiện, không nhận chạm, không che nút, không tràn ngang, và tắt lại được bằng ?mua=tat.
 */
const khongTranNgang = async (page: import("@playwright/test").Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test.describe("Giáng sinh web khách", () => {
  test("?mua=giang-sinh bật trang trí, không chặn thao tác, ?mua=tat tắt lại", async ({ page }) => {
    test.setTimeout(60_000);
    const goc = page.locator("html");

    await page.goto("/?mua=giang-sinh&lang=vi");
    await expect(goc).toHaveAttribute("data-mua", "giang-sinh");
    const dayThong = page.locator(".ml-day-thong").first();
    await expect(dayThong).toBeVisible();
    expect((await dayThong.boundingBox())!.height).toBeLessThanOrEqual(24);
    // Tuyết chỉ là trang trí: không nhận chạm
    expect(await page.locator(".ml-tuyet").evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
    // Nút chính của trang chủ không bị lớp nào che
    const nut = page.locator(".tc-btn.chinh").first();
    await expect(nut).toBeVisible();
    const bamDuoc = await nut.evaluate((el) => {
      const o = el.getBoundingClientRect();
      const tren = document.elementFromPoint(o.left + o.width / 2, o.top + o.height / 2);
      return !!tren && (tren === el || el.contains(tren));
    });
    expect(bamDuoc).toBe(true);
    await khongTranNgang(page);

    // Lựa chọn xem thử được giữ trong tab khi sang trang khác
    await page.goto("/danh-muc");
    await expect(goc).toHaveAttribute("data-mua", "giang-sinh");
    await expect(page.locator(".ml-day-thong").first()).toBeVisible();
    await khongTranNgang(page);

    // Tắt lại
    await page.goto("/danh-muc?mua=tat");
    await expect(goc).not.toHaveAttribute("data-mua", "giang-sinh");
    await expect(page.locator(".ml-day-thong").first()).toBeHidden();
    await expect(page.locator(".ml-tuyet")).toBeHidden();
  });
});
