import { test, expect, datDaKhaoSat, bamTrongThemNv } from "./fixtures";
import { CHO_DOI_MAT_KHAU } from "../../lib/nhan-vien/auth";
import type { Page } from "@playwright/test";

/** #198 · Nút Đổi mật khẩu ở /nhan-vien (tab Giữ hàng và tab Ca làm việc), chế độ thử. */

async function dangNhap(page: Page, duong: string) {
  await page.goto(duong);
  await page.locator("input#staff-email").fill("booth@vive.vn");
  await page.locator("input#staff-password").fill("1234");
  await page.getByRole("button", { name: "Đăng nhập quầy" }).click();
  await expect(
    page.getByRole("heading", { name: duong.startsWith("/nhan-vien?") ? "Giữ hàng hôm nay" : "Hôm nay" }),
  ).toBeVisible({ timeout: 15_000 });
}

test.describe("#198 · Đổi mật khẩu nhân viên", () => {
  test.skip(!CHO_DOI_MAT_KHAU, "Công tắc CHO_DOI_MAT_KHAU đang tắt");

  test.beforeEach(async ({ page }) => {
    test.setTimeout(60_000);
    await datDaKhaoSat(page);
  });

  test("chưa đăng nhập thì không có nút", async ({ page }) => {
    await page.goto("/nhan-vien");
    await expect(page.getByRole("heading", { name: "Quầy nhân viên VIVE" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Đổi mật khẩu" })).toHaveCount(0);
  });

  test("tab Ca làm việc: chặn lỗi nhập, lưu được, thấy 'Đã đổi mật khẩu', vẫn đăng nhập", async ({ page }) => {
    await dangNhap(page, "/nhan-vien/ca");
    // BOD 18/12: điện thoại để Đổi mật khẩu trong tấm "Thêm" của thanh dưới
    await bamTrongThemNv(page, "Đổi mật khẩu");
    const hop = page.getByRole("dialog", { name: "Đổi mật khẩu" });
    await expect(hop).toBeVisible();
    await expect(hop.getByLabel("Mật khẩu hiện tại")).toBeFocused();

    const cu = hop.getByLabel("Mật khẩu hiện tại");
    const moi = hop.getByLabel("Mật khẩu mới", { exact: true });
    const nhapLai = hop.getByLabel("Nhập lại mật khẩu mới");
    const luu = hop.getByRole("button", { name: "Lưu" });

    await cu.fill("matkhaucu1");
    await moi.fill("ngan1");
    await nhapLai.fill("ngan1");
    await luu.click();
    await expect(hop.getByText("Mật khẩu mới cần ít nhất 8 ký tự.")).toBeVisible();

    await moi.fill("khongcoso");
    await nhapLai.fill("khongcoso");
    await luu.click();
    await expect(hop.getByText("Mật khẩu mới cần có cả chữ và số.")).toBeVisible();

    await moi.fill("matkhaucu1");
    await nhapLai.fill("matkhaucu1");
    await luu.click();
    await expect(hop.getByText("Mật khẩu mới phải khác mật khẩu hiện tại.")).toBeVisible();

    // 2 ô không khớp: bị chặn
    await moi.fill("matkhaumoi2");
    await nhapLai.fill("matkhaumoi3");
    await luu.click();
    await expect(hop.getByText("Hai ô mật khẩu mới chưa khớp.")).toBeVisible();
    await expect(hop).toBeVisible();

    // Hiện / ẩn mật khẩu
    await expect(moi).toHaveAttribute("type", "password");
    await hop.getByRole("button", { name: "Hiện mật khẩu" }).click();
    await expect(moi).toHaveAttribute("type", "text");
    await hop.getByRole("button", { name: "Ẩn mật khẩu" }).click();

    await nhapLai.fill("matkhaumoi2");
    await luu.click();
    await expect(hop).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "Đã đổi mật khẩu" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
    // Mật khẩu không nằm trong URL hay localStorage
    expect(page.url()).not.toContain("matkhau");
    const luuTru = await page.evaluate(() => JSON.stringify({ ...window.localStorage }));
    expect(luuTru).not.toContain("matkhau");
  });

  test("tab Giữ hàng: có nút, đóng hộp thoại bằng Esc và nút Hủy", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await dangNhap(page, "/nhan-vien?xem=giu-hang");
    await expect(page.getByRole("heading", { name: "Giữ hàng hôm nay" })).toBeVisible();
    await page.getByRole("button", { name: "Đổi mật khẩu" }).click();
    const hop = page.getByRole("dialog", { name: "Đổi mật khẩu" });
    await expect(hop.getByLabel("Mật khẩu hiện tại")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(hop).toHaveCount(0);

    await page.getByRole("button", { name: "Đổi mật khẩu" }).click();
    await hop.getByRole("button", { name: "Hủy" }).click();
    await expect(hop).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "Đã đổi mật khẩu" })).toHaveCount(0);
  });
});
