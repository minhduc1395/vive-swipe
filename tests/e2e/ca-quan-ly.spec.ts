import { test, expect, datDaKhaoSat } from "./fixtures";
import type { BrowserContext, Page } from "@playwright/test";

/**
 * #195 J4 · Quản lý (doanh thu + Excel, cài đặt) và Lịch sử (kho tạm).
 * Mỗi test 1 khoang kho tạm riêng (cookie `vive_ca_dev_khoang`) nên chạy song song được.
 */

async function datKhoang(context: BrowserContext, baseURL: string | undefined, ten: string) {
  const url = baseURL ?? "http://localhost:3000";
  const khoang = `${ten}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await context.addCookies([{ name: "vive_ca_dev_khoang", value: khoang, url }]);
}

async function dangNhap(page: Page, email: string) {
  await page.goto("/nhan-vien/ca");
  await page.locator("input#staff-email").fill(email);
  await page.locator("input#staff-password").fill("1234");
  await page.getByRole("button", { name: "Đăng nhập quầy" }).click();
  await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
}

test.describe("Ca làm việc · #195 Quản lý + Lịch sử", () => {
  test.beforeEach(async ({ page, context, baseURL }) => {
    test.setTimeout(120_000);
    await datDaKhaoSat(page);
    await datKhoang(context, baseURL, "ql");
  });

  test("quản trị: Doanh thu → Xuất Excel tải được", async ({ page }) => {
    await dangNhap(page, "admin@vive.vn");
    await page.getByRole("link", { name: "Quản lý" }).click();
    await expect(page.getByRole("heading", { name: "Quản lý" })).toBeVisible();
    await expect(page.locator("[data-tong-doanh-thu]")).toHaveText("0đ");
    await page.getByLabel("Xem cả dữ liệu thử").check();
    await expect(page.locator("[data-tong-doanh-thu]")).toBeVisible();
    const [taiVe] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Xuất Excel" }).click(),
    ]);
    expect(taiVe.suggestedFilename()).toMatch(/^VIVE-doanh-thu-\d{4}-\d{2}-\d{2}-\d{4}-\d{2}-\d{2}\.xlsx$/);
    await expect(page.getByRole("status")).toContainText("Đã xuất");
  });

  test("quản trị: Cài đặt thêm 1 mục checklist, phiếu Mở ca mới có ngay", async ({ page }) => {
    await dangNhap(page, "admin@vive.vn");
    await page.goto("/nhan-vien/ca/quan-ly?tab=cai-dat");
    await expect(page.getByRole("region", { name: "Checklist" })).toBeVisible();
    await page.getByLabel("Nội dung mục mới").fill("Kiểm máy lạnh e2e");
    await page.getByRole("button", { name: "Thêm mục" }).click();
    await expect(page.getByRole("status")).toContainText("Đã thêm mục vào Mở ca");
    await expect(page.getByLabel("Nội dung mục Kiểm máy lạnh e2e")).toBeVisible();
    await expect(page.getByRole("link", { name: "Mở lịch trực" })).toBeVisible();

    await page.goto("/nhan-vien/ca");
    await page.getByRole("button", { name: "Bắt đầu mở ca" }).click();
    await expect(page.getByRole("heading", { name: "Mở ca" })).toBeVisible();
    await expect(page.getByText("Kiểm máy lạnh e2e")).toBeVisible();
  });

  test("staff: không thấy liên kết Quản lý, vào URL bị chuyển về Hôm nay", async ({ page }) => {
    await dangNhap(page, "booth@vive.vn");
    await expect(page.getByRole("link", { name: "Lịch sử" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Quản lý" })).toHaveCount(0);
    await page.goto("/nhan-vien/ca/quan-ly");
    await expect(page).toHaveURL(/\/nhan-vien\/ca$/);
    await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
  });

  test("staff: xem Lịch sử 7 ngày, mở xem phiếu chỉ đọc", async ({ page }) => {
    await dangNhap(page, "booth@vive.vn");
    await page.getByRole("button", { name: "Bắt đầu mở ca" }).click();
    // Chờ phiếu đã tạo (URL có ?p=) rồi mới rời trang
    await expect(page).toHaveURL(/[?&]p=/);
    await expect(page.getByRole("button", { name: "Hoàn tất mở ca" })).toBeVisible();
    await page.goto("/nhan-vien/ca");
    await page.getByRole("link", { name: "Lịch sử" }).click();
    await expect(page.getByRole("heading", { name: "Lịch sử" })).toBeVisible();
    await expect(page.locator("[data-khoang-staff]")).toContainText("7 ngày gần nhất");
    await expect(page.getByRole("form", { name: "Lọc lịch sử" })).toHaveCount(0);
    const dong = page.locator('[data-lich-su="phieu"]').first();
    await expect(dong).toContainText("Mở ca");
    await dong.getByRole("button", { name: "Xem phiếu" }).click();
    const xem = page.getByRole("dialog", { name: "Chi tiết phiếu" });
    await expect(xem).toBeVisible();
    await expect(xem.getByRole("region", { name: "Checklist" })).toBeVisible();
    await expect(xem.getByRole("button", { name: "Nhật ký sửa" })).toHaveCount(0);
  });
});
