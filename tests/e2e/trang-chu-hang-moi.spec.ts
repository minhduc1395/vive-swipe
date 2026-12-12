import { test, expect } from "./fixtures";
import { SAN_PHAM } from "../../lib/data";

/**
 * 12/12: khối "Hàng mới về" trên trang chủ: sản phẩm RUEM/JEEARA đọc từ bảng san_pham,
 * chỉ hiện sản phẩm có ảnh, tối đa 6 thẻ, thứ tự ngẫu nhiên mỗi lần tải trang.
 */
const mau = SAN_PHAM[0];
const dong = (id: string, thuongHieu: string, ten: string) => ({
  ...mau,
  id,
  barcode: null,
  thuong_hieu: thuongHieu,
  ten_goc: ten,
  ten_hien_thi: ten,
  ten_en: null,
  anh: null,
  hien_thi: true,
  con_hang: "true",
});
const CO_ANH = [
  dong("RUEM-TONER-110", "RUEM", "Nước cân bằng RUEM"),
  dong("RUEM-LOTION-300", "RUEM", "Sữa dưỡng thể RUEM"),
  dong("RUEM-TXA-50", "RUEM", "Tinh chất RUEM"),
  dong("RUEM-SUN-50", "RUEM", "Kem chống nắng RUEM"),
  dong("JEEARA-SERUM-50", "JEEARA", "Tinh chất JEEARA"),
  dong("JEEARA-FOAM-120", "JEEARA", "Sữa rửa mặt JEEARA"),
];
const CHUA_CO_ANH = dong("8809722452683", "RUEM", "Dầu gội RUEM");

test.describe("Trang chủ · Hàng mới về", () => {
  test.beforeEach(async () => {
    test.setTimeout(120000);
  });

  test("hiện 6 sản phẩm có ảnh, ẩn sản phẩm chưa có ảnh, thẻ mở chi tiết sản phẩm", async ({ page }) => {
    // Đăng ký sau mock chung (fixtures) nên được ưu tiên: bảng san_pham có thêm hàng mới nhập
    await page.route(
      (url) => url.hostname === "supabase.e2e.test" && url.pathname.endsWith("/rest/v1/san_pham"),
      (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify([...SAN_PHAM, ...CO_ANH, CHUA_CO_ANH]),
        })
    );
    await page.goto("/");
    const khoi = page.locator("#hang-moi");
    await expect(khoi).toBeAttached({ timeout: 30000 });
    await expect(khoi.getByRole("heading", { level: 2 })).toHaveText("Hàng mới về.");
    const the = khoi.locator("a.the-combo");
    await expect(the).toHaveCount(6);
    const ma = await the.evaluateAll((els) => els.map((e) => e.getAttribute("data-san-pham")));
    expect([...ma].sort()).toEqual(CO_ANH.map((s) => s.id).sort());
    await expect(khoi.locator(`a[data-san-pham="${CHUA_CO_ANH.id}"]`)).toHaveCount(0);
    for (const href of await the.evaluateAll((els) => els.map((e) => e.getAttribute("href")))) {
      expect(href).toMatch(/^\/danh-muc\?sp=/);
    }
  });

  test("bảng san_pham chưa có hàng mới nhập thì không hiện khối", async ({ page }) => {
    // mock chung trả dữ liệu tĩnh (chưa có RUEM/JEEARA)
    await page.goto("/");
    await expect(page.locator("#hang-combo")).toBeAttached({ timeout: 30000 });
    await page.waitForLoadState("networkidle");
    await expect(page.locator("#hang-moi")).toHaveCount(0);
  });
});
