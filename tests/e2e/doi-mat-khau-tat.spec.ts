import { test, expect, datDaKhaoSat } from "./fixtures";
import { CHO_TU_DOI_MAT_KHAU } from "../../lib/nhan-vien/auth";

/** #211 · Công tắc CHO_TU_DOI_MAT_KHAU tắt: ẩn mọi phần nhân viên tự đổi mật khẩu. */
test.describe("#211 · Tạm ẩn tự đổi mật khẩu", () => {
  test.skip(CHO_TU_DOI_MAT_KHAU, "Công tắc đang bật: xem doi-mat-khau.spec.ts và doi-mat-khau-lan-dau.spec.ts");

  test.beforeEach(async ({ page }) => {
    test.setTimeout(60_000);
    await datDaKhaoSat(page);
  });

  test("màn đăng nhập không có 'Quên mật khẩu?'; 2 tab không có nút 'Đổi mật khẩu'", async ({ page }) => {
    await page.goto("/nhan-vien/ca");
    await expect(page.getByRole("button", { name: "Đăng nhập quầy" })).toBeVisible();
    await expect(page.getByText("Quên mật khẩu")).toHaveCount(0);
    await page.locator("input#staff-email").fill("booth@vive.vn");
    await page.locator("input#staff-password").fill("1234");
    await page.getByRole("button", { name: "Đăng nhập quầy" }).click();
    await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
    // W081: trên điện thoại "Đăng xuất" nằm trong tấm "Thêm"
    const nutThem = page.getByRole("button", { name: "Thêm", exact: true });
    if (await nutThem.isVisible()) await nutThem.click();
    await expect(page.getByRole("button", { name: "Đăng xuất" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Đổi mật khẩu" })).toHaveCount(0);
    if (await page.getByRole("dialog", { name: "Menu thêm Ca làm việc" }).isVisible()) await page.keyboard.press("Escape");

    await page.getByRole("link", { name: "Giữ hàng" }).click();
    await expect(page.getByRole("heading", { name: "Giữ hàng hôm nay" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Đăng xuất" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Đổi mật khẩu" })).toHaveCount(0);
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
