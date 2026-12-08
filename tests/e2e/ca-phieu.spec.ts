import { test, expect, datDaKhaoSat } from "./fixtures";
import type { Page } from "@playwright/test";

/**
 * WEB-023 J2 · App "Ca làm việc" /nhan-vien/ca (kho tạm).
 * CI: mỗi máy thử có server riêng, luồng chạy ở cả pixel-7 và iphone-13.
 * Máy dev: 2 máy thử dùng chung kho tạm nên luồng đầy đủ chỉ chạy ở iphone-13.
 */

async function dangNhap(page: Page, email: string) {
  await page.locator("input#staff-email").fill(email);
  await page.locator("input#staff-password").fill("1234");
  await page.getByRole("button", { name: "Đăng nhập quầy" }).click();
  await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
}

async function tichHetChecklist(page: Page) {
  // Bỏ ô "Có món khác sắp hết" của vật tư (tích thì bắt buộc ghi chú)
  const o = page.locator('input[type="checkbox"]:not([data-vat-tu])');
  await expect(o.first()).toBeVisible();
  for (const c of await o.all()) await c.check();
}

test.describe("Ca làm việc · J2", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(120_000);
    await datDaKhaoSat(page);
  });

  test("chưa đăng nhập thì hiện màn đăng nhập; vào được Hôm nay; tab Giữ hàng như cũ", async ({ page }) => {
    await page.goto("/nhan-vien/ca");
    await expect(page.getByRole("heading", { name: "Quầy nhân viên VIVE" })).toBeVisible();
    await dangNhap(page, "booth@vive.vn");

    for (const ten of ["Mở ca", "Giao ca", "Kết ca"]) {
      await expect(page.getByRole("region", { name: ten, exact: true })).toBeVisible();
    }
    await expect(page.getByRole("link", { name: "Ca làm việc" })).toHaveAttribute("aria-current", "page");

    await page.getByRole("link", { name: "Giữ hàng" }).click();
    await expect(page).toHaveURL(/\/nhan-vien$/);
    await expect(page.getByRole("heading", { name: "Giữ hàng hôm nay" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ca làm việc" })).toBeVisible();
  });

  test("A mở ca → giao ca → B nhận ca → B kết ca; chặn lệch két và báo lệch thiếu lý do", async ({
    page,
  }, testInfo) => {
    // CI chạy mỗi máy thử trên 1 server riêng nên chạy cả 2; máy dev dùng chung server thì chạy 1.
    test.skip(
      !process.env.CI && testInfo.project.name !== "iphone-13",
      "Kho tạm dùng chung server: chạy luồng ở 1 máy thử",
    );

    await page.goto("/nhan-vien/ca");
    await dangNhap(page, "booth@vive.vn");

    // ===== A mở ca =====
    await page.getByRole("button", { name: "Bắt đầu mở ca" }).click();
    await expect(page.getByRole("heading", { name: "Mở ca" })).toBeVisible();
    const nutMoCa = page.getByRole("button", { name: "Hoàn tất mở ca" });
    await expect(nutMoCa).toBeDisabled();
    await tichHetChecklist(page);
    // 3 bước đúng thứ tự: 01 Checklist (+ Vật tư) → 02 Kiểm tra số lượng → 03 Quỹ đầu ca
    const buoc = page.getByRole("region", { name: /^0[123] · / });
    await expect(buoc).toHaveCount(3);
    await expect(buoc.nth(0)).toHaveAccessibleName("01 · Checklist");
    await expect(buoc.nth(1)).toHaveAccessibleName("02 · Kiểm tra số lượng sản phẩm");
    await expect(buoc.nth(2)).toHaveAccessibleName("03 · Nhập quỹ đầu ca");
    await expect(buoc.nth(0).getByRole("heading", { name: "Vật tư" })).toBeVisible();
    await expect(buoc.nth(0).getByText("Xong")).toBeVisible();
    // #194: bước 02 mở màn đếm (gõ nhãn → chọn → nhập số → xác nhận)
    await expect(buoc.nth(1).getByRole("button", { name: "Bắt đầu đếm" })).toBeEnabled();
    await buoc.nth(1).getByRole("button", { name: "Bắt đầu đếm" }).click();
    await buoc.nth(1).getByLabel("Gõ tên thương hiệu hoặc sản phẩm").fill("lopoe");
    await buoc.nth(1).getByRole("button", { name: /Cleansing Foam/ }).click();
    await expect(buoc.nth(1).getByLabel("Số lượng đếm được")).toHaveValue("");
    await buoc.nth(1).getByLabel("Số lượng đếm được").fill("5");
    await buoc.nth(1).getByRole("button", { name: "Nhập", exact: true }).click();
    const hopDem = page.getByRole("dialog", { name: "Xác nhận nhập" });
    await hopDem.getByRole("button", { name: "Sửa lại" }).click();
    await expect(buoc.nth(1)).toContainText("Đã đếm 0 sản phẩm");
    await buoc.nth(1).getByRole("button", { name: "Nhập", exact: true }).click();
    await hopDem.getByRole("button", { name: "Xác nhận lưu" }).click();
    await expect(buoc.nth(1)).toContainText("Đã đếm 1 sản phẩm");
    await expect(buoc.nth(1).getByRole("region", { name: "Đã nhập" })).toContainText("5 sp");
    await buoc.nth(1).getByRole("button", { name: "Thu gọn" }).click();
    await expect(buoc.nth(1).getByText("Xong")).toBeVisible();
    await expect(buoc.nth(2).getByText("Chưa làm")).toBeVisible();

    await page.getByLabel("Quỹ tiền mặt đầu ca").fill("500000");
    await expect(page.getByLabel("Quỹ tiền mặt đầu ca")).toHaveValue("500.000");
    await expect(buoc.nth(2).getByText("Xong")).toBeVisible();
    await expect(nutMoCa).toBeEnabled();

    // Sample còn ít mà chưa ghi loại nào: bị chặn
    await page.getByRole("group", { name: "Bông tẩy trang" }).getByRole("button", { name: "Hết" }).click();
    await expect(page.getByLabel("Loại nào sắp hết?")).toHaveCount(0);
    await page.getByRole("group", { name: "Sample" }).getByRole("button", { name: "Còn ít" }).click();
    await expect(buoc.nth(0).getByText("Chưa làm")).toBeVisible();
    await nutMoCa.click();
    await expect(page.getByRole("alert").filter({ hasText: "Sample: ghi loại nào sắp hết" })).toBeVisible();
    await page.getByLabel("Loại nào sắp hết?").fill("Sample mặt nạ");

    // "Khác" có tích mà chưa ghi món: bị chặn
    await page.getByLabel("Có món khác sắp hết").check();
    await nutMoCa.click();
    await expect(page.getByRole("alert").filter({ hasText: "Vật tư khác: ghi món nào sắp hết" })).toBeVisible();
    await page.getByLabel("Ghi món nào sắp hết").fill("Ống hút");
    await expect(buoc.nth(0).getByText("Xong")).toBeVisible();
    await nutMoCa.click();
    await expect(page.getByRole("status")).toContainText("Đã hoàn tất mở ca");
    await expect(page.getByRole("timer")).toContainText("Còn sửa được");

    // ===== A giao ca =====
    await page.getByRole("button", { name: "← Hôm nay" }).click();
    await expect(page.getByRole("region", { name: "Mở ca", exact: true }).getByText("Xong")).toBeVisible();
    await page.getByRole("button", { name: "Bắt đầu giao ca" }).click();
    await expect(page.getByRole("heading", { name: "Giao ca" })).toBeVisible();
    await expect(page.getByLabel("Quỹ đầu ca")).toHaveValue("500.000");
    await tichHetChecklist(page);
    await page.getByLabel("Tiền mặt", { exact: true }).fill("300000");
    await page.getByLabel("Thẻ", { exact: true }).fill("1200000");
    await expect(page.getByText("Tổng doanh thu ca", { exact: true }).locator("..")).toContainText("1.500.000đ");
    await page.getByLabel("Số tờ 500.000").fill("1");
    await page.getByLabel("Số tờ 100.000").fill("2");

    // Két lệch −100.000, chưa ghi lý do: bị chặn
    await page.getByRole("button", { name: "Giao ca", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Két lệch, cần ghi lý do" })).toBeVisible();
    await expect(page.getByLabel("Lý do chênh lệch")).toBeVisible();

    await page.getByLabel("Số tờ 100.000").fill("3");
    await expect(page.getByLabel("Lý do chênh lệch")).toHaveCount(0);
    await page.getByLabel("Tiền nộp").fill("300000");
    await expect(page.getByText("Quỹ bàn giao", { exact: true }).locator("..")).toContainText("500.000đ");
    await page.getByRole("button", { name: "Giao ca", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Đã giao ca");

    // ===== B nhận ca =====
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await expect(page.getByRole("heading", { name: "Quầy nhân viên VIVE" })).toBeVisible();
    await page.goto("/nhan-vien/ca");
    await dangNhap(page, "kho@vive.vn");
    const theGiao = page.getByRole("region", { name: "Giao ca", exact: true });
    await expect(theGiao.getByText("Chờ nhận")).toBeVisible();
    await theGiao.getByRole("button", { name: /^Nhận ca/ }).click();
    await expect(page.getByLabel("Tiền nộp")).toBeDisabled();

    // Báo lệch không lý do: bị chặn
    await page.getByRole("button", { name: "Báo lệch" }).click();
    await page.getByRole("button", { name: "Gửi báo lệch" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Báo lệch cần ghi lý do" })).toBeVisible();
    await page.getByRole("button", { name: "Thôi" }).click();

    await page.getByRole("button", { name: "Nhận ca", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Đã nhận ca");

    // ===== B kết ca =====
    await page.getByRole("button", { name: "← Hôm nay" }).click();
    await expect(page.getByText("Đang trực: Kho VIVE (thử)")).toBeVisible();
    await page.getByRole("button", { name: "Bắt đầu kết ca" }).click();
    await expect(page.getByRole("heading", { name: "Kết ca" })).toBeVisible();
    // Quỹ đầu ca mới = quỹ bàn giao
    await expect(page.getByLabel("Quỹ đầu ca")).toHaveValue("500.000");
    await tichHetChecklist(page);
    await page.getByLabel("Chuyển khoản / QR").fill("250000");
    await page.getByLabel("Số tờ 500.000").fill("1");
    await page.getByLabel("Ghi chú", { exact: true }).fill("Mai nhập thêm túi");
    await page.getByRole("button", { name: "Hoàn tất kết ca" }).click();
    await expect(page.getByRole("status")).toContainText("Đã hoàn tất kết ca");

    await page.getByRole("button", { name: "← Hôm nay" }).click();
    await expect(page.getByRole("region", { name: "Kết ca", exact: true }).getByText("Xong")).toBeVisible();
    await expect(page.getByText("Đang trực: chưa có")).toBeVisible();
  });
});
