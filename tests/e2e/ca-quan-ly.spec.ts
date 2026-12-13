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

/** W081: trên điện thoại Quản lý/Lịch sử/Đăng xuất có thể nằm trong tấm "Thêm". */
async function bamMucCa(page: Page, role: "link" | "button", name: string) {
  const nut = page.getByRole(role, { name }).first();
  const them = page.getByRole("button", { name: "Thêm", exact: true });
  // Chờ trang vẽ xong thanh tab (một trong hai phải hiện) rồi mới chọn đường
  await expect(nut.or(them).first()).toBeVisible();
  if (await nut.isVisible()) {
    await nut.click();
    return;
  }
  await page.getByRole("button", { name: "Thêm", exact: true }).click();
  await page.getByRole("dialog", { name: "Menu thêm Ca làm việc" }).getByRole(role, { name }).first().click();
}

test.describe("Ca làm việc · #195 Quản lý + Lịch sử", () => {
  test.beforeEach(async ({ page, context, baseURL }) => {
    test.setTimeout(120_000);
    await datDaKhaoSat(page);
    await datKhoang(context, baseURL, "ql");
  });

  test("quản trị: Doanh thu → Xuất Excel tải được", async ({ page }) => {
    await dangNhap(page, "admin@vive.vn");
    await bamMucCa(page, "link", "Quản lý");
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
    await expect(page.getByRole("link", { name: "Lịch sử", exact: true }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Quản lý", exact: true })).toHaveCount(0);
    const nutThem = page.getByRole("button", { name: "Thêm", exact: true });
    if (await nutThem.isVisible()) {
      await nutThem.click();
      const menu = page.getByRole("dialog", { name: "Menu thêm Ca làm việc" });
      await expect(menu.getByRole("button", { name: "Đăng xuất", exact: true })).toBeVisible();
      await expect(menu.getByRole("link", { name: "Quản lý", exact: true })).toHaveCount(0);
    }
    await page.goto("/nhan-vien/ca/quan-ly");
    await expect(page).toHaveURL(/\/nhan-vien\/ca$/);
    await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
  });

  test("quản trị: Lịch sử gom đếm cùng người + loại + ngày, bấm mở chi tiết", async ({ page }) => {
    await dangNhap(page, "admin@vive.vn");
    await page.getByRole("button", { name: "Tồn hàng", exact: true }).click();
    await page.getByRole("button", { name: "Đếm quầy" }).click();
    const dem = page.locator('[data-dem-ton="quay"]');
    const hop = page.getByRole("dialog", { name: "Xác nhận nhập" });
    for (const [go, ten] of [
      ["dermal avo", /Avocado/],
      ["dermal blue", /Blueberry/],
    ] as const) {
      await dem.getByRole("button", { name: "+ Thêm sản phẩm" }).click();
      await dem.getByLabel("Gõ tên thương hiệu hoặc sản phẩm").fill(go);
      await dem.getByRole("list", { name: "Gợi ý sản phẩm" }).getByRole("button", { name: ten }).first().click();
      const dong = dem.locator("[data-dem-sp]").filter({ hasText: ten }).first();
      await dong.getByRole("textbox").fill("3");
      await dong.getByRole("button", { name: /^Nhập / }).click();
      await hop.getByRole("button", { name: "Xác nhận lưu" }).click();
      await expect(dong).toContainText("✓ Đã xác nhận");
    }

    await page.goto("/nhan-vien/ca/lich-su");
    await expect(page.getByRole("heading", { name: "Lịch sử" })).toBeVisible();
    const nhom = page.locator('[data-nhom-lich-su="dem"]');
    await expect(nhom).toHaveCount(1);
    await expect(nhom).toContainText("Đếm Quầy");
    await expect(nhom.locator("[data-so-dong]")).toHaveText("2 sản phẩm");
    // BOD 12/12: mỗi loại thẻ 1 màu, có chú thích
    await expect(nhom).toHaveAttribute("data-mau", "dem");
    await expect(page.getByRole("list", { name: "Chú thích màu" })).toContainText("Đếm");
    await expect(page.locator('[data-lich-su="dem"]')).toHaveCount(0);
    const nut = nhom.getByRole("button", { name: /Xem chi tiết/ });
    await expect(nut).toHaveAttribute("aria-expanded", "false");
    await nut.click();
    await expect(nhom.locator('[data-lich-su="dem"]')).toHaveCount(2);
    await nhom.getByRole("button", { name: /Thu gọn/ }).click();
    await expect(page.locator('[data-lich-su="dem"]')).toHaveCount(0);
  });

  test("staff: xem Lịch sử 7 ngày, mở xem phiếu chỉ đọc", async ({ page }) => {
    await dangNhap(page, "booth@vive.vn");
    await page.getByRole("button", { name: "Bắt đầu mở ca" }).click();
    // Chờ phiếu đã tạo (URL có ?p=) rồi mới rời trang
    await expect(page).toHaveURL(/[?&]p=/);
    await expect(page.getByRole("button", { name: "Hoàn tất mở ca" })).toBeVisible();
    await page.goto("/nhan-vien/ca");
    await bamMucCa(page, "link", "Lịch sử");
    await expect(page.getByRole("heading", { name: "Lịch sử" })).toBeVisible();
    await expect(page.locator("[data-khoang-staff]")).toContainText("7 ngày gần nhất");
    await expect(page.getByRole("form", { name: "Lọc lịch sử" })).toHaveCount(0);
    const dong = page.locator('[data-lich-su="phieu"]').first();
    await expect(dong).toContainText("Mở ca");
    await expect(dong).toHaveAttribute("data-mau", "mo_ca");
    await dong.getByRole("button", { name: "Xem phiếu" }).click();
    const xem = page.getByRole("dialog", { name: "Chi tiết phiếu" });
    await expect(xem).toBeVisible();
    await expect(xem.getByRole("region", { name: "Checklist" })).toBeVisible();
    await expect(xem.getByRole("button", { name: "Nhật ký sửa" })).toHaveCount(0);
  });
});
