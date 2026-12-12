import { test, expect, datDaKhaoSat } from "./fixtures";
import { BAT_DOI_LAN_DAU, CHO_QUEN_MAT_KHAU } from "../../lib/nhan-vien/auth";

/** #208 · Bắt đổi mật khẩu lần đầu + Quên mật khẩu (chế độ thử: moi@vive.vn có cờ, link `#thu-recovery`). */

test.describe("#208 · Mật khẩu lần đầu và quên mật khẩu", () => {
  test.skip(!BAT_DOI_LAN_DAU, "Công tắc BAT_DOI_LAN_DAU đang tắt");

  test.beforeEach(async ({ page }) => {
    test.setTimeout(60_000);
    await datDaKhaoSat(page);
  });

  test("tài khoản có cờ: chỉ thấy hộp đổi mật khẩu, đổi xong vào app, lần sau không hỏi nữa", async ({ page }) => {
    await page.goto("/nhan-vien/ca");
    await page.locator("input#staff-email").fill("moi@vive.vn");
    await page.locator("input#staff-password").fill("matkhaubod1");
    await page.getByRole("button", { name: "Đăng nhập quầy" }).click();

    const hop = page.getByRole("dialog", { name: "Lần đầu đăng nhập: hãy đặt mật khẩu riêng" });
    await expect(hop).toBeVisible();
    // Chưa vào app, không có nút Hủy, Esc không đóng, không hỏi lại mật khẩu hiện tại
    await expect(page.getByRole("heading", { name: "Hôm nay" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Đăng xuất" })).toHaveCount(0);
    await expect(hop.getByRole("button", { name: "Hủy" })).toHaveCount(0);
    await expect(hop.getByLabel("Mật khẩu hiện tại")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(hop).toBeVisible();
    // Tải lại trang: vẫn chưa vào được app
    await page.reload();
    await expect(page.getByRole("heading", { name: "Quầy nhân viên VIVE" })).toBeVisible();
    await page.goto("/nhan-vien?xem=giu-hang");
    await expect(page.getByRole("heading", { name: "Giữ hàng hôm nay" })).toHaveCount(0);

    await page.goto("/nhan-vien/ca");
    await page.locator("input#staff-email").fill("moi@vive.vn");
    await page.locator("input#staff-password").fill("matkhaubod1");
    await page.getByRole("button", { name: "Đăng nhập quầy" }).click();
    await expect(hop).toBeVisible();

    // Trùng mật khẩu được cấp: bị chặn
    await hop.getByLabel("Mật khẩu mới", { exact: true }).fill("matkhaubod1");
    await hop.getByLabel("Nhập lại mật khẩu mới").fill("matkhaubod1");
    await hop.getByRole("button", { name: "Lưu" }).click();
    await expect(hop.getByRole("alert")).toContainText("phải khác mật khẩu hiện tại");

    await hop.getByLabel("Mật khẩu mới", { exact: true }).fill("rieng12345");
    await hop.getByLabel("Nhập lại mật khẩu mới").fill("rieng12345");
    await hop.getByRole("button", { name: "Lưu" }).click();
    await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
    await expect(hop).toHaveCount(0);

    // Cờ đã tắt: đăng nhập lại vào thẳng app
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await page.locator("input#staff-email").fill("moi@vive.vn");
    await page.locator("input#staff-password").fill("rieng12345");
    await page.getByRole("button", { name: "Đăng nhập quầy" }).click();
    await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("tài khoản không có cờ: đăng nhập như cũ", async ({ page }) => {
    await page.goto("/nhan-vien?xem=giu-hang");
    await page.locator("input#staff-email").fill("booth@vive.vn");
    await page.locator("input#staff-password").fill("1234");
    await page.getByRole("button", { name: "Đăng nhập quầy" }).click();
    await expect(page.getByRole("button", { name: "Đăng xuất" })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("Quên mật khẩu: cùng một câu báo cho mọi email, chặn gửi lại 60 giây", async ({ page }) => {
    test.skip(!CHO_QUEN_MAT_KHAU, "Công tắc CHO_QUEN_MAT_KHAU đang tắt");
    await page.goto("/nhan-vien/ca");
    await page.locator("input#staff-email").fill("khong-co-that@vive.vn");
    await page.getByRole("button", { name: "Quên mật khẩu?" }).click();
    await expect(page.getByRole("heading", { name: "Quên mật khẩu" })).toBeVisible();
    // Email đã gõ ở màn đăng nhập được mang sang
    await expect(page.getByLabel("Email nhân viên")).toHaveValue("khong-co-that@vive.vn");
    await page.getByRole("button", { name: "Gửi link đặt lại" }).click();
    await expect(page.getByRole("status")).toContainText("Nếu email có tài khoản, link đặt lại đã được gửi");
    const nutGui = page.getByRole("button", { name: /Gửi lại sau \d+ giây/ });
    await expect(nutGui).toBeDisabled();

    await page.getByRole("button", { name: "← Quay lại đăng nhập" }).click();
    await expect(page.getByRole("button", { name: "Đăng nhập quầy" })).toBeVisible();
  });

  test("trang đặt lại: link sai thì báo và cho gửi lại; link đúng thì đặt mật khẩu rồi vào app Ca", async ({ page }) => {
    test.skip(!CHO_QUEN_MAT_KHAU, "Công tắc CHO_QUEN_MAT_KHAU đang tắt");
    await page.goto("/nhan-vien/dat-lai-mat-khau");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.getByRole("alert").filter({ hasText: "Link đã hết hạn hoặc không đúng" })).toBeVisible();
    await page.getByLabel("Email nhân viên").fill("booth@vive.vn");
    await page.getByRole("button", { name: "Gửi link đặt lại" }).click();
    await expect(page.getByRole("status")).toContainText("Nếu email có tài khoản, link đặt lại đã được gửi");

    await page.goto("/nhan-vien/dat-lai-mat-khau#error=access_denied&error_code=otp_expired");
    await page.reload();
    await expect(page.getByRole("alert").filter({ hasText: "Link đã hết hạn hoặc không đúng" })).toBeVisible();

    await page.goto("/nhan-vien?xem=giu-hang");
    await page.goto("/nhan-vien/dat-lai-mat-khau#thu-recovery");
    await expect(page.getByLabel("Mật khẩu mới", { exact: true })).toBeVisible();
    // Dấu trên link bị xoá khỏi thanh địa chỉ
    await expect(page).toHaveURL(/\/nhan-vien\/dat-lai-mat-khau$/);
    await expect(page.getByLabel("Mật khẩu hiện tại")).toHaveCount(0);

    await page.getByLabel("Mật khẩu mới", { exact: true }).fill("ngan1");
    await page.getByLabel("Nhập lại mật khẩu mới").fill("ngan1");
    await page.getByRole("button", { name: "Lưu mật khẩu mới" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "ít nhất 8 ký tự" })).toBeVisible();
    await page.getByLabel("Mật khẩu mới", { exact: true }).fill("moi12345");
    await page.getByLabel("Nhập lại mật khẩu mới").fill("moi12346");
    await page.getByRole("button", { name: "Lưu mật khẩu mới" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "chưa khớp" })).toBeVisible();
    await page.getByLabel("Nhập lại mật khẩu mới").fill("moi12345");
    await page.getByRole("button", { name: "Lưu mật khẩu mới" }).click();

    await expect(page).toHaveURL(/\/nhan-vien\/ca$/);
    await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
  });
});
