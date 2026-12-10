import { test, expect, datDaKhaoSat } from "./fixtures";
import { BAT_DOI_LAN_DAU, CHO_QUEN_MAT_KHAU } from "../../lib/nhan-vien/auth";

/** W084 · Khi CHO_QUEN_MAT_KHAU và BAT_DOI_LAN_DAU tắt: ẩn quên mật khẩu & đổi lần đầu, giữ Đổi mật khẩu. */
test.describe("W084 · Tắt Quên mật khẩu & Đổi lần đầu", () => {
  test.skip(CHO_QUEN_MAT_KHAU || BAT_DOI_LAN_DAU, "Công tắc Quên mật khẩu / Lần đầu đang bật");

  test.beforeEach(async ({ page }) => {
    test.setTimeout(60_000);
    await datDaKhaoSat(page);
  });

  test("màn đăng nhập không có nút 'Quên mật khẩu?', có dòng nhắn quản lý", async ({ page }) => {
    await page.goto("/nhan-vien/ca");
    await expect(page.getByRole("button", { name: "Đăng nhập quầy" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Quên mật khẩu?" })).toHaveCount(0);
    await expect(page.getByText("Quên mật khẩu? Nhắn quản lý để đặt lại.")).toBeVisible();
  });

  test("tài khoản có cờ phải đổi mật khẩu vẫn vào thẳng app, tải lại vẫn còn phiên", async ({ page }) => {
    await page.goto("/nhan-vien/ca");
    await page.locator("input#staff-email").fill("moi@vive.vn");
    await page.locator("input#staff-password").fill("matkhaubod1");
    await page.getByRole("button", { name: "Đăng nhập quầy" }).click();
    await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
  });

  test("/nhan-vien/dat-lai-mat-khau trả 404", async ({ page }) => {
    const res = await page.goto("/nhan-vien/dat-lai-mat-khau#thu-recovery");
    expect(res?.status()).toBe(404);
    await expect(page.getByLabel("Mật khẩu mới", { exact: true })).toHaveCount(0);
  });
});
