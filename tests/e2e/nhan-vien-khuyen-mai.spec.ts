import type { Page } from "@playwright/test";
import { SAN_PHAM } from "@/lib/data";
import { test, expect, datDaKhaoSat, MOCK_DEALS_SUPABASE } from "./fixtures";

/**
 * BOD 12/12: tab Khuyến mãi của khu nhân viên. Đọc bảng deal + san_pham (giả lập Supabase);
 * thẻ đóng chỉ tên + tóm tắt + mã POS, bấm mới mở chi tiết; quản lý sửa deal thì tab báo thay đổi.
 */
const RUEM = { ...SAN_PHAM[0], id: "RUEM-TONER-110", barcode: null, ten_hien_thi: "Nước thần RUEM", thuong_hieu: "RUEM" };

async function giaLapSupabase(page: Page, giaSrm: number) {
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.route(
    (url) => url.pathname.includes("/rest/v1/deal"),
    (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(
          MOCK_DEALS_SUPABASE.map((d) =>
            d.id === "LP-SRM-2T1"
              ? { ...d, du_lieu: { ...d.du_lieu, gia_combo: giaSrm, ma_pos: "CB_LOPOE_L1" } }
              : d,
          ),
        ),
      }),
  );
  await page.route(
    (url) => url.pathname.includes("/rest/v1/san_pham"),
    (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([...SAN_PHAM, RUEM]) }),
  );
}

test.describe("Nhân viên · tab Khuyến mãi", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(90_000);
    await page.clock.setFixedTime(new Date("2026-12-12T03:00:00Z"));
    await datDaKhaoSat(page);
  });

  test("thẻ gọn bấm mở chi tiết, mã POS riêng; quản lý sửa giá thì báo thay đổi, Đã nắm thì ẩn", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await giaLapSupabase(page, 249000);
    await page.goto("/nhan-vien/ca");
    await page.locator("input#staff-email").fill("booth@vive.vn");
    await page.locator("input#staff-password").fill("1234");
    await page.getByRole("button", { name: "Đăng nhập quầy" }).click();
    await page.getByRole("navigation", { name: "Khu nhân viên" }).getByRole("link", { name: "Khuyến mãi" }).click();

    await expect(page.getByRole("heading", { name: "Khuyến mãi hôm nay · 12/12" })).toBeVisible();
    await expect(page.locator("[data-du-phong]")).toHaveCount(0);
    // BOD 12/12: không nhắc ngày đợt ở đầu tab
    await expect(page.locator("[data-tom-tat]")).not.toContainText("Đợt");
    await expect(page.locator("[data-tom-tat]")).not.toContainText("–");
    const srm = page.locator('[data-the-km="LP-SRM-2T1"]');
    // Thẻ đóng: tên + tóm tắt + mã POS, chưa có chi tiết
    await expect(srm.locator("[data-tom-tat-km]")).toHaveText("249.000đ / 2 sp");
    await expect(srm.locator("[data-ma-pos]")).toHaveText("CB_LOPOE_L1");
    await expect(srm.locator("[data-chi-tiet-km]")).toHaveCount(0);
    await expect(page.locator('[data-the-km="LP-AMP-2T1"] [data-ma-pos]')).toHaveText("CB_LOPOE_L2");
    // BOD 12/12: mã combo Mind và Uniura
    await expect(page.locator('[data-the-km="MIND-CB1"] [data-ma-pos]')).toHaveText("MIND-CB1");
    await expect(page.locator('[data-the-km="MIND-CB2"] [data-ma-pos]')).toHaveText("MIND-CB2");
    await expect(page.locator('[data-the-km="MIND-CB3"] [data-ma-pos]')).toHaveText("MIND-CB3");
    await expect(page.locator('[data-the-km="DC-05"] [data-ma-pos]')).toHaveText("CB01–CB04");
    await expect(page.locator('[data-the-km="HAN-TIELA-600"] [data-ma-pos]')).toHaveCount(0);
    await expect(page.locator('[data-the-km="LOPOE-25"]')).toHaveCount(0); // đợt 1 đã hết
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    // Bấm mở chi tiết
    const nut = srm.getByRole("button");
    await nut.click();
    await expect(nut).toHaveAttribute("aria-expanded", "true");
    await expect(srm.locator("[data-chi-tiet-km]")).toContainText("11/12 – 03/01");
    await expect(srm.locator('[data-dong="gia"]')).toContainText("249.000đ cho 2 sản phẩm");
    await nut.click();
    await expect(srm.locator("[data-chi-tiet-km]")).toHaveCount(0);

    // Combo RUEM: tên sản phẩm lấy từ bảng san_pham (không hiện mã)
    const ruem = page.locator('[data-the-km="MIND-CB2"]');
    await ruem.getByRole("button").click();
    await expect(ruem.locator('[data-dong="apDung"]')).toContainText("Nước thần RUEM");
    await expect(page.getByRole("region", { name: "Thay đổi so với lần trước" })).toHaveCount(0);

    // Quản lý sửa giá trên Supabase → mở lại tab thấy thay đổi
    await giaLapSupabase(page, 259000);
    await page.reload();
    const bao = page.getByRole("region", { name: "Thay đổi so với lần trước" });
    await expect(bao).toContainText("Có 1 thay đổi");
    // Ghi rõ đổi từ gì sang gì, phần mới nổi bật, phần cũ gạch ngang
    const dongGia = bao.locator('[data-doi-km="LP-SRM-2T1"] [data-dong-doi="gia"]');
    await expect(bao.locator('[data-doi-km="LP-SRM-2T1"]')).toContainText("Đổi: Sữa rửa mặt LOPOE");
    await expect(dongGia.locator("[data-cu]")).toHaveText("249.000đ cho 2 sản phẩm");
    await expect(dongGia.locator("[data-moi]")).toHaveText("259.000đ cho 2 sản phẩm");
    expect(await dongGia.locator("[data-cu]").evaluate((el) => getComputedStyle(el).textDecorationLine)).toContain(
      "line-through",
    );
    await bao.screenshot({ path: test.info().outputPath("tom-tat-thay-doi.png") });
    await expect(srm.locator("[data-nhan-doi]")).toBeVisible();
    await expect(srm.locator("[data-tom-tat-km]")).toHaveText("259.000đ / 2 sp");
    await srm.getByRole("button").click();
    await expect(srm.locator("[data-truoc]")).toHaveText("Trước: 249.000đ cho 2 sản phẩm");

    await bao.getByRole("button", { name: "Đã nắm" }).click();
    await expect(bao).toHaveCount(0);
    await expect(srm.locator("[data-nhan-doi]")).toHaveCount(0);
    await page.reload();
    await expect(srm).toBeVisible();
    await expect(page.getByRole("region", { name: "Thay đổi so với lần trước" })).toHaveCount(0);
  });
});
