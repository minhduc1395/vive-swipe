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

  test("nhân viên: mặc định Thông báo, không có Giữ hàng, có đường gạch", async ({ page }) => {
    await dangNhap(page, "booth@vive.vn");
    await expect(page).toHaveURL(/\/nhan-vien\/ca\?tab=thong-bao$/);
    await expect(tab(page).getByRole("link")).toHaveText(["Thông báo", "Khuyến mãi", "Ca làm việc"]);
    await expect(tab(page).getByRole("link", { name: "Thông báo" })).toHaveAttribute("aria-current", "page");
    const hang = page.locator("[data-tab-nhan-vien]");
    const vien = await hang.evaluate((el) => getComputedStyle(el).borderBottomWidth);
    expect(vien).toBe("2px");

    // BOD 12/12: ở Thông báo không còn hàng tab con của Ca (không trùng 2 tab Thông báo)
    await expect(page.getByRole("heading", { name: "Bảng thông báo" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Thanh dưới Ca làm việc" })).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Điều hướng Ca làm việc" })).toHaveCount(0);
    // Tên, Đổi mật khẩu, Đăng xuất nằm trong hàng tab, căn phải; chỉ 1 nút Đăng xuất
    const nguoi = hang.locator("[data-nguoi-dung]");
    await expect(nguoi.getByRole("button", { name: "Đăng xuất" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Đăng xuất" })).toHaveCount(1);
    const oHang = await hang.boundingBox();
    const oNguoi = await nguoi.boundingBox();
    expect(oHang && oNguoi && Math.abs(oHang.x + oHang.width - (oNguoi.x + oNguoi.width))).toBeLessThan(12);
    // Nội dung căn trái thẳng mép tab trên cùng
    const oTab = await tab(page).getByRole("link", { name: "Thông báo" }).boundingBox();
    const oTieuDe = await page.getByRole("heading", { name: "Bảng thông báo" }).boundingBox();
    expect(oTab && oTieuDe && Math.abs(oTab.x - oTieuDe.x)).toBeLessThan(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      await page.evaluate(() => window.innerWidth),
    );
    await page.screenshot({ path: test.info().outputPath("thong-bao.png") });
    // Vào lại /nhan-vien vẫn bỏ qua Giữ hàng
    await page.goto("/nhan-vien");
    await expect(page).toHaveURL(/tab=thong-bao$/);
    await tab(page).getByRole("link", { name: "Ca làm việc" }).click();
    await expect(tab(page).getByRole("link", { name: "Ca làm việc" })).toHaveAttribute("aria-current", "page");
    // Tab con của Ca chỉ hiện ở Ca làm việc, không có Thông báo
    const thanhCa = page.getByRole("navigation", { name: "Thanh dưới Ca làm việc" });
    await expect(thanhCa).toBeVisible();
    await expect(thanhCa.getByRole("button", { name: /Thông báo/ })).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath("ca-lam-viec.png") });
  });

  test("quản trị: Giữ hàng ở cuối, bấm vào được", async ({ page }) => {
    await dangNhap(page, "admin@vive.vn");
    await expect(page).toHaveURL(/tab=thong-bao$/);
    await expect(tab(page).getByRole("link")).toHaveText(["Thông báo", "Khuyến mãi", "Ca làm việc", "Giữ hàng"]);
    await tab(page).getByRole("link", { name: "Giữ hàng" }).click();
    await expect(page).toHaveURL(/\/nhan-vien\?xem=giu-hang$/);
    await expect(tab(page).getByRole("link", { name: "Giữ hàng" })).toHaveAttribute("aria-current", "page");
  });
});
