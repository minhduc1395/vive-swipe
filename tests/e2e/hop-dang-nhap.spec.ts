import type { Page } from "@playwright/test";
import { test, expect, datDaKhaoSat, giaLapAuthEmail } from "./fixtures";

/** BOD 18/12: nút "Đăng nhập" trên thanh trên mở hộp đăng nhập / đăng ký ngay tại trang. */
const CO_BAT = (process.env.NEXT_PUBLIC_DANG_NHAP_EMAIL ?? "1") === "1";

const thanhDienThoai = (page: Page) =>
  page.locator("header", { has: page.getByRole("link", { name: "Trang chủ VIVE" }) });

test.describe("Hộp đăng nhập từ thanh trên", () => {
  test.skip(!CO_BAT, "Chạy khi NEXT_PUBLIC_DANG_NHAP_EMAIL=1");
  test.beforeEach(async ({ page }) => {
    await datDaKhaoSat(page);
  });

  test("máy tính: bấm Đăng nhập mở hộp, URL không đổi, Esc và nút Đóng đóng hộp", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/deal");
    const nut = page.locator('div[role="banner"]').getByRole("link", { name: "Đăng nhập" });
    await nut.click();
    const hop = page.getByRole("dialog", { name: "Đăng nhập hoặc tạo tài khoản" });
    await expect(hop).toBeVisible();
    await expect(hop.getByRole("textbox", { name: "Email" })).toBeVisible();
    await expect(page).toHaveURL(/\/deal$/);
    await page.keyboard.press("Escape");
    await expect(hop).toHaveCount(0);

    await nut.click();
    await expect(hop).toBeVisible();
    await hop.getByRole("button", { name: "Đóng" }).click();
    await expect(hop).toHaveCount(0);
    await nut.click();
    await hop.getByRole("button", { name: "Để sau" }).click();
    await expect(hop).toHaveCount(0);
    await expect(page).toHaveURL(/\/deal$/);
  });

  test("điện thoại 390px: đăng nhập trong hộp, hồ sơ chưa đủ thì sang hồ sơ rồi quay về trang cũ", async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await giaLapAuthEmail(page, `hop-${testInfo.project.name}`, "hop@vive.vn");
    await page.goto("/deal");
    await thanhDienThoai(page).getByRole("link", { name: "Đăng nhập" }).click();
    const hop = page.getByRole("dialog", { name: "Đăng nhập hoặc tạo tài khoản" });
    await expect(hop).toBeVisible();
    const box = await hop.locator('[data-testid="hop-dang-nhap"]').boundingBox();
    expect(box?.width ?? 0).toBeLessThanOrEqual(390);
    await hop.getByRole("textbox", { name: "Email" }).fill("hop@vive.vn");
    await hop.getByRole("button", { name: "Gửi mã" }).click();
    await hop.getByLabel("Mã 6 số").fill("123456");
    await hop.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await page.waitForURL(/\/tai-khoan\/ho-so\?tiep=%2Fdeal$/);
    await expect(hop).toHaveCount(0);
  });
});
