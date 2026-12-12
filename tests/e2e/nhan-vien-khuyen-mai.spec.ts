import { test, expect, datDaKhaoSat } from "./fixtures";

/** BOD 12/12: tab Khuyến mãi của khu nhân viên (đọc bảng deal, mẫu thẻ cố định, báo thay đổi). */
test.describe("Nhân viên · tab Khuyến mãi", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(90_000);
    await page.clock.setFixedTime(new Date("2026-12-12T03:00:00Z"));
    await datDaKhaoSat(page);
  });

  test("mở từ tab trên, thấy deal hôm nay theo nhãn; đổi dữ liệu thì báo thay đổi, Đã nắm thì ẩn", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/nhan-vien/ca");
    await page.locator("input#staff-email").fill("booth@vive.vn");
    await page.locator("input#staff-password").fill("1234");
    await page.getByRole("button", { name: "Đăng nhập quầy" }).click();
    await page.getByRole("navigation", { name: "Khu nhân viên" }).getByRole("link", { name: "Khuyến mãi" }).click();

    await expect(page.getByRole("heading", { name: "Khuyến mãi hôm nay · 12/12" })).toBeVisible();
    const lopoe = page.locator('[data-the-km="LP-SRM-2T1"]');
    await expect(lopoe).toContainText("249.000đ cho 2 sản phẩm");
    await expect(lopoe).toContainText("11/12 – 03/01");
    await expect(page.getByRole("region", { name: "LOPOE" })).toBeVisible();
    await expect(page.locator('[data-the-km="LOPOE-25"]')).toHaveCount(0); // đợt 1 đã hết
    // Lần đầu: không báo thay đổi
    await expect(page.getByRole("region", { name: "Thay đổi so với lần trước" })).toHaveCount(0);
    // Không tràn ngang
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    // Giả lập lần trước giá khác + 1 deal đã hết
    await page.evaluate(() => {
      const k = "vive_khuyen_mai_da_nam";
      const b = JSON.parse(localStorage.getItem(k) ?? "{}");
      b["LP-SRM-2T1"].dong.gia = "299.000đ";
      b["CU"] = { ten: "Deal đợt 1", dong: b["LP-SRM-2T1"].dong };
      localStorage.setItem(k, JSON.stringify(b));
    });
    await page.reload();
    const bao = page.getByRole("region", { name: "Thay đổi so với lần trước" });
    await expect(bao).toContainText("Có 2 thay đổi");
    await expect(bao).toContainText("Đổi giá: Sữa rửa mặt LOPOE");
    await expect(bao.locator("[data-da-het]")).toHaveText("Đã kết thúc: Deal đợt 1");
    await expect(lopoe.locator("[data-nhan-doi]")).toBeVisible();
    await expect(lopoe.locator("[data-truoc]")).toHaveText("Trước: 299.000đ");

    await bao.getByRole("button", { name: "Đã nắm" }).click();
    await expect(bao).toHaveCount(0);
    await expect(lopoe.locator("[data-nhan-doi]")).toHaveCount(0);
    await page.reload();
    await expect(lopoe).toBeVisible();
    await expect(page.getByRole("region", { name: "Thay đổi so với lần trước" })).toHaveCount(0);
  });
});
