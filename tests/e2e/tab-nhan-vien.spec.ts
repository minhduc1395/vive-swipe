import { test, expect, datDaKhaoSat } from "./fixtures";
import type { Page } from "@playwright/test";

/** BOD 12/12: tab trên cùng Thông báo → Khuyến mãi → Ca làm việc; Giữ hàng chỉ quản trị; mặc định Thông báo. */
async function dangNhap(page: Page, email: string) {
  await page.goto("/nhan-vien");
  await page.locator("input#staff-email").fill(email);
  await page.locator("input#staff-password").fill("1234");
  await page.getByRole("button", { name: "Đăng nhập quầy" }).click();
}

const tab = (page: Page) => page.getByRole("navigation", { name: "Khu nhân viên" });

test.describe("Tab khu nhân viên (BOD 12/12)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(60_000);
    await datDaKhaoSat(page);
  });

  test("chưa đăng nhập: vào /nhan-vien chuyển thẳng sang Thông báo (máy chủ)", async ({ page }) => {
    const res = await page.request.get("/nhan-vien", { maxRedirects: 0 });
    expect(res.status()).toBeGreaterThanOrEqual(300);
    expect(res.headers()["location"]).toContain("/nhan-vien/ca?tab=thong-bao");
    await page.goto("/nhan-vien");
    await expect(page).toHaveURL(/\/nhan-vien\/ca\?tab=thong-bao$/);
    await expect(page.locator("input#staff-email")).toBeVisible();
    // QR đơn giữ hàng vẫn mở trang Giữ hàng
    await page.goto("/nhan-vien?ma=VIVE-TEST");
    await expect(page).toHaveURL(/\/nhan-vien\?ma=VIVE-TEST$/);
  });

  test("nhân viên: thanh dưới cố định, mặc định Thông báo, không có Giữ hàng (BOD 18/12)", async ({ page }) => {
    await dangNhap(page, "booth@vive.vn");
    await expect(page).toHaveURL(/\/nhan-vien\/ca\?tab=thong-bao$/);
    // BOD 18/12: điện thoại bỏ hàng tab trên, gom Thông báo / Khuyến mãi / Ca xuống thanh dưới
    await expect(page.locator("[data-tab-nhan-vien]")).toBeHidden();
    const thanh = tab(page);
    await expect(thanh.getByRole("link")).toHaveText(["Thông báo", "Khuyến mãi", "Hôm nay", "Tồn hàng", "Lịch sử"]);
    await expect(thanh.getByRole("button", { name: "Thêm", exact: true })).toBeVisible();
    await expect(thanh.getByRole("link", { name: "Thông báo" })).toHaveAttribute("aria-current", "page");
    // Cố định ở đáy màn hình, nhãn không xuống dòng
    const oThanh = await thanh.boundingBox();
    const cao = page.viewportSize()!.height;
    expect(oThanh && Math.abs(oThanh.y + oThanh.height - cao)).toBeLessThan(2);
    for (const nhan of ["Thông báo", "Khuyến mãi", "Hôm nay", "Tồn hàng", "Lịch sử"]) {
      const o = await thanh.getByRole("link", { name: nhan }).locator("span").last().boundingBox();
      expect(o && o.height).toBeLessThan(20);
    }
    await expect(page.getByRole("heading", { name: "Bảng thông báo" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Điều hướng Ca làm việc" })).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      await page.evaluate(() => window.innerWidth),
    );
    await page.screenshot({ path: test.info().outputPath("thong-bao.png") });

    // Tài khoản nằm trong Thêm; nhân viên không có Giữ hàng / Quản lý
    await thanh.getByRole("button", { name: "Thêm", exact: true }).click();
    const them = page.getByRole("dialog", { name: "Menu thêm Ca làm việc" });
    await expect(them.getByRole("button", { name: "Đăng xuất" })).toBeVisible();
    await expect(them.getByRole("button", { name: "Đổi mật khẩu" })).toBeVisible();
    await expect(them.getByRole("link", { name: "Giữ hàng" })).toHaveCount(0);
    await expect(them.getByRole("link", { name: "Quản lý" })).toHaveCount(0);
    await them.getByRole("button", { name: "Đóng" }).click();

    // Vào lại /nhan-vien vẫn bỏ qua Giữ hàng; bấm Hôm nay sang Ca
    await page.goto("/nhan-vien");
    await expect(page).toHaveURL(/tab=thong-bao$/);
    await thanh.getByRole("link", { name: "Hôm nay" }).click();
    await expect(thanh.getByRole("link", { name: "Hôm nay" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { name: "Hôm nay", level: 1 })).toBeVisible();
    await thanh.getByRole("link", { name: "Khuyến mãi" }).click();
    await expect(page).toHaveURL(/\/nhan-vien\/khuyen-mai$/);
    await expect(thanh.getByRole("link", { name: "Khuyến mãi" })).toHaveAttribute("aria-current", "page");
    await page.screenshot({ path: test.info().outputPath("khuyen-mai.png") });
  });

  test("quản trị: Giữ hàng và Quản lý trong Thêm, bấm vào được", async ({ page }) => {
    await dangNhap(page, "admin@vive.vn");
    await expect(page).toHaveURL(/tab=thong-bao$/);
    await tab(page).getByRole("button", { name: "Thêm", exact: true }).click();
    const them = page.getByRole("dialog", { name: "Menu thêm Ca làm việc" });
    await expect(them.getByRole("link", { name: "Quản lý" })).toBeVisible();
    await them.getByRole("link", { name: "Giữ hàng" }).click();
    await expect(page).toHaveURL(/\/nhan-vien\?xem=giu-hang$/);
    // Ở Giữ hàng, nút Thêm sáng (mục đang chọn nằm trong Thêm)
    await expect(tab(page).getByRole("button", { name: "Thêm", exact: true })).toHaveClass(/bg-hong/);
  });
});
