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

  test("nhân viên: mặc định Thông báo, không có Giữ hàng, có đường gạch", async ({ page }) => {
    await dangNhap(page, "booth@vive.vn");
    await expect(page).toHaveURL(/\/nhan-vien\/ca\?tab=thong-bao$/);
    await expect(tab(page).getByRole("link")).toHaveText(["Thông báo", "Khuyến mãi", "Ca làm việc"]);
    await expect(tab(page).getByRole("link", { name: "Thông báo" })).toHaveAttribute("aria-current", "page");
    const vien = await tab(page).evaluate((el) => getComputedStyle(el).borderBottomWidth);
    expect(vien).toBe("2px");
    // Vào lại /nhan-vien vẫn bỏ qua Giữ hàng
    await page.goto("/nhan-vien");
    await expect(page).toHaveURL(/tab=thong-bao$/);
    await tab(page).getByRole("link", { name: "Ca làm việc" }).click();
    await expect(tab(page).getByRole("link", { name: "Ca làm việc" })).toHaveAttribute("aria-current", "page");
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
