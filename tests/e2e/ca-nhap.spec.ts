import { test, expect, datDaKhaoSat } from "./fixtures";
import type { BrowserContext, Page } from "@playwright/test";
import { SAN_PHAM } from "@/lib/data";

/**
 * WEB-023 J3 (#194) + #207 · Nhập hàng trong màn Tồn hàng (kho tạm):
 * Đếm quầy điền sẵn; Lấy ra kệ / Nhận hàng / Hàng lỗi: gõ nhãn → chọn → nhập số → hộp xác nhận.
 * Mỗi test 1 khoang kho tạm riêng (cookie `vive_ca_dev_khoang`) nên chạy được ở cả 2 máy thử.
 * Quản trị luôn được sửa tồn hàng (không cần đang trong ca).
 */

// Ảnh PNG 2×2 hợp lệ: máy nén bằng canvas thành JPEG trước khi tải lên.
const PNG_NHO = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==",
  "base64",
);

async function datKhoang(context: BrowserContext, baseURL: string | undefined, ten: string) {
  const khoang = `${ten}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await context.addCookies([{ name: "vive_ca_dev_khoang", value: khoang, url: baseURL ?? "http://localhost:3000" }]);
}

async function dangNhap(page: Page, email: string) {
  await page.goto("/nhan-vien/ca");
  await page.locator("input#staff-email").fill(email);
  await page.locator("input#staff-password").fill("1234");
  await page.getByRole("button", { name: "Đăng nhập quầy" }).click();
  await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
}

/** Gõ nhãn, chọn sản phẩm đầu tiên khớp tên, nhập số. Trả về khối nhập. */
async function chonVaNhapSo(page: Page, go: string, ten: RegExp, so: string) {
  await page.getByLabel("Gõ tên thương hiệu hoặc sản phẩm").fill(go);
  const goiY = page.getByRole("list", { name: "Gợi ý sản phẩm" });
  await goiY.getByRole("button", { name: ten }).first().click();
  const khoi = page.getByRole("region", { name: "Khối nhập" });
  await expect(khoi).toBeVisible();
  const oSo = khoi.getByLabel("Số lượng đếm được");
  await expect(oSo).toHaveValue("");
  await expect(khoi.getByRole("button", { name: "Nhập", exact: true })).toBeDisabled();
  await oSo.fill(so);
  return khoi;
}

const dongTon = (page: Page, ten: RegExp) =>
  page.getByRole("list", { name: "Tồn từng mã" }).getByRole("listitem").filter({ hasText: ten });

test.describe("Ca làm việc · nhập hàng trong Tồn hàng", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(120_000);
    await datDaKhaoSat(page);
  });

  test("Đếm quầy: gợi ý có ảnh + barcode; mặt nạ đếm theo cái; Sửa lại không lưu; xác nhận thì cập nhật Quầy", async ({
    page,
    context,
    baseURL,
  }) => {
    await datKhoang(context, baseURL, "dem");
    await dangNhap(page, "admin@vive.vn");
    await page.getByRole("button", { name: "Tồn hàng", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Tồn hàng" })).toBeVisible();
    // #207: bỏ chip Quầy / Kho / Kiểm kê cũ
    await expect(page.getByRole("button", { name: "Kiểm kê", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Quầy", exact: true })).toHaveCount(0);

    await page.getByRole("button", { name: "Đếm quầy" }).click();
    const dem = page.locator('[data-dem-ton="quay"]');
    await dem.getByRole("button", { name: "+ Thêm sản phẩm" }).click();
    await dem.getByLabel("Gõ tên thương hiệu hoặc sản phẩm").fill("dermal");
    const goiY = dem.getByRole("list", { name: "Gợi ý sản phẩm" });
    await expect(goiY.getByRole("button")).toHaveCount(12);
    await expect(goiY.getByText(/8809647110514/)).toBeVisible(); // barcode Avocado
    await dem.getByLabel("Gõ tên thương hiệu hoặc sản phẩm").fill("dermal avo");
    await goiY.getByRole("button", { name: /Avocado/ }).click();

    const dong = dem.locator("[data-dem-sp]").filter({ hasText: /Avocado/ });
    await expect(dong).toContainText("Chưa đếm");
    await expect(dong.getByText("cái", { exact: true })).toBeVisible();
    await expect(dong).toContainText("Đếm từng miếng, hộp 4 miếng = 4 cái");
    await dong.getByRole("textbox").fill("7");
    await dong.getByRole("button", { name: /^Nhập / }).click();
    const hop = page.getByRole("dialog", { name: "Xác nhận nhập" });
    await expect(hop).toContainText("7 cái");
    await expect(hop).toContainText("8809647110514");
    await expect(hop).toContainText("Nơi: Đếm quầy");
    await hop.getByRole("button", { name: "Sửa lại" }).click();
    await expect(hop).toHaveCount(0);
    await expect(page.getByRole("list", { name: "Tồn từng mã" })).toHaveCount(0);

    await dong.getByRole("button", { name: /^Nhập / }).click();
    await hop.getByRole("button", { name: "Xác nhận lưu" }).click();
    await expect(dong).toContainText("✓ Đã xác nhận");
    await expect(dem.locator("[data-tien-do]")).toHaveText("Đã xác nhận 1/1");
    // BOD 11/12: thoát ra vào lại vẫn thấy đã xác nhận; "Đếm lần mới" thì đếm lại từ đầu, ô số trống
    await page.reload();
    await page.getByRole("button", { name: "Đếm quầy" }).click();
    await expect(dem.locator("[data-tien-do]")).toHaveText("Đã xác nhận 1/1");
    await expect(dong.getByRole("textbox")).toHaveValue("7");
    await dem.getByRole("button", { name: "Đếm lần mới" }).click();
    await expect(dem.locator("[data-tien-do]")).toHaveText("Đã xác nhận 0/1");
    await expect(dong.getByRole("textbox")).toHaveValue("");
    await dong.getByRole("textbox").fill("7");
    await dong.getByRole("button", { name: /^Nhập / }).click();
    await page.getByRole("dialog", { name: "Xác nhận nhập" }).getByRole("button", { name: "Xác nhận lưu" }).click();
    await expect(dem.locator("[data-tien-do]")).toHaveText("Đã xác nhận 1/1");
    await expect(dong).toContainText(/Lần trước: 7 · \d{2}:\d{2} \d{2}\/\d{2} · Quản trị VIVE \(thử\)/);
    const hang = dongTon(page, /Avocado/);
    await expect(hang.locator('[data-o="quay"]')).toHaveText("7");
    await expect(hang.locator('[data-o="tong"]')).toHaveText("7");
    await expect(hang).toContainText(/Cập nhật \d{2}:\d{2} \d{2}\/\d{2} · Quản trị VIVE \(thử\)/);

    // Kiểm kê kho: mã chưa có số ở kho → Thêm sản phẩm; Tổng = Quầy + Kho
    await page.getByRole("button", { name: "Kiểm kê kho" }).click();
    const kho = page.locator('[data-dem-ton="kho"]');
    await expect(kho.locator("[data-tien-do]")).toHaveText("Đã xác nhận 0/0");
    await kho.getByRole("button", { name: "+ Thêm sản phẩm" }).click();
    await kho.getByLabel("Gõ tên thương hiệu hoặc sản phẩm").fill("dermal avo");
    await kho.getByRole("list", { name: "Gợi ý sản phẩm" }).getByRole("button", { name: /Avocado/ }).click();
    await kho.locator("[data-dem-sp]").getByRole("textbox").fill("20");
    await kho.getByRole("button", { name: /^Nhập / }).click();
    await expect(hop).toContainText("Nơi: Kiểm kê kho");
    await hop.getByRole("button", { name: "Xác nhận lưu" }).click();
    await expect(hang.locator('[data-o="kho"]')).toHaveText("20");
    await expect(hang.locator('[data-o="tong"]')).toHaveText("27");

    // Lọc "Chỉ mã chưa đếm hôm nay": Avocado vừa đếm nên ẩn
    await page.getByLabel("Chỉ mã chưa đếm hôm nay").check();
    await expect(hang).toHaveCount(0);
  });

  test("Lấy ra kệ: vượt Kho thì cảnh báo + bắt ghi chú, số cập nhật ngay; Hàng lỗi loại hỏng bắt buộc ảnh", async ({
    page,
    context,
    baseURL,
  }) => {
    await datKhoang(context, baseURL, "ra-ke");
    await dangNhap(page, "admin@vive.vn");

    await page.getByRole("button", { name: "Tồn hàng", exact: true }).click();
    await page.getByRole("button", { name: "Lấy ra kệ" }).click();
    await expect(page.getByRole("heading", { name: "Tồn hàng" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Lấy ra kệ" })).toHaveAttribute("aria-pressed", "true");
    // BOD 12/12: Nhận hàng tạm khoá, vẫn thấy nút nhưng không bấm được
    const nutNhan = page.getByRole("button", { name: /^Nhận hàng/ });
    await expect(nutNhan).toBeVisible();
    await expect(nutNhan).toBeDisabled();
    await expect(nutNhan).toContainText("sắp có");
    let khoi = await chonVaNhapSo(page, "lopoe amp", /Ampoule/, "2");
    await expect(khoi.locator("[data-ton-hien-tai]")).toHaveText("Quầy: 0 · Kho: 0");
    await expect(khoi.getByText("sp", { exact: true })).toBeVisible();
    // 2 > Kho 0: cảnh báo vàng, chưa ghi chú thì chưa nhập được
    await expect(khoi.locator("[data-canh-bao-ra-ke]")).toBeVisible();
    await expect(khoi.getByRole("button", { name: "Nhập", exact: true })).toBeDisabled();
    await khoi.getByLabel(/^Ghi chú/).fill("Kho chưa kiểm kê");
    await khoi.getByRole("button", { name: "Nhập", exact: true }).click();
    const hop = page.getByRole("dialog", { name: "Xác nhận nhập" });
    await expect(hop).toContainText("Lấy ra kệ");
    await hop.getByRole("button", { name: "Xác nhận lưu" }).click();
    await expect(page.getByRole("region", { name: "Đã nhập" })).toContainText(/Ampoule/);
    // BOD 12/12: mỗi dòng Đã nhập hiện ai nhập
    await expect(page.getByRole("region", { name: "Đã nhập" }).locator("[data-nguoi-nhap]").first()).toHaveText(
      /VIVE \(thử\)$/,
    );
    const hang = dongTon(page, /Ampoule/);
    await expect(hang.locator('[data-o="quay"]')).toHaveText("2");
    await expect(hang.locator('[data-o="kho"]')).toHaveText("-2");
    await expect(hang).toContainText("Chưa đếm");

    await page.getByRole("button", { name: "Hàng lỗi" }).click();
    await page.getByRole("button", { name: "Lỗi NSX" }).click();
    khoi = await chonVaNhapSo(page, "skinfood apricot", /Apricot/, "1");
    await expect(khoi.getByText("hũ", { exact: true })).toBeVisible();
    // Chưa có ảnh: chưa nhập được
    await expect(khoi.getByRole("button", { name: "Nhập", exact: true })).toBeDisabled();
    await khoi.getByLabel("Chụp ảnh hàng lỗi").setInputFiles({
      name: "loi.png",
      mimeType: "image/png",
      buffer: PNG_NHO,
    });
    await expect(khoi.getByRole("img", { name: "Ảnh đã chụp" })).toBeVisible();
    await khoi.getByRole("button", { name: "Nhập", exact: true }).click();
    await expect(hop).toContainText("Hàng lỗi · Lỗi NSX");
    await hop.getByRole("button", { name: "Xác nhận lưu" }).click();
    const daNhap = page.getByRole("region", { name: "Đã nhập" });
    await expect(daNhap).toContainText(/Apricot/);
    // #205: ảnh hàng lỗi lưu Google Drive, mở link ở tab mới
    const xemAnh = daNhap.getByRole("link", { name: "Xem ảnh" }).first();
    await expect(xemAnh).toHaveAttribute("href", /^https:\/\/drive\.google\.com\/file\/d\//);
    await expect(xemAnh).toHaveAttribute("target", "_blank");
    await expect(dongTon(page, /Apricot/).locator('[data-o="kho"]')).toHaveText("-1");
  });
  test("Nhận hàng tạm khoá: link cũ ?m=nhan không mở khối nhận hàng", async ({ page, context, baseURL }) => {
    await datKhoang(context, baseURL, "nhan-khoa");
    await dangNhap(page, "admin@vive.vn");
    await page.goto("/nhan-vien/ca?m=nhan");
    await expect(page.getByRole("heading", { name: "Tồn hàng" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Nhận hàng/ })).toBeDisabled();
    await expect(page.getByRole("region", { name: "Nhận hàng" })).toHaveCount(0);
    await expect(page.getByLabel("Gõ tên thương hiệu hoặc sản phẩm")).toHaveCount(0);
  });

  test("BOD 12/12: sản phẩm chỉ có trên bảng san_pham (RUEM) hiện ở gợi ý Đếm quầy và Lấy ra kệ", async ({
    page,
    context,
    baseURL,
  }) => {
    const RUEM = {
      ...SAN_PHAM[0],
      id: "RUEM-TONER-110",
      barcode: "8809000000110",
      ten_hien_thi: "Nước cân bằng RUEM Vital Hydrating Toner",
      thuong_hieu: "RUEM",
    };
    await page.route(
      (url) => url.pathname.includes("/rest/v1/san_pham"),
      (route) =>
        route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([...SAN_PHAM, RUEM]) }),
    );
    await datKhoang(context, baseURL, "ruem");
    await dangNhap(page, "admin@vive.vn");
    await page.getByRole("button", { name: "Tồn hàng", exact: true }).click();
    await page.getByRole("button", { name: "Đếm quầy", exact: true }).click();
    const dem = page.locator('[data-dem-ton="quay"]');
    await dem.getByRole("button", { name: "+ Thêm sản phẩm" }).click();
    await dem.getByLabel("Gõ tên thương hiệu hoặc sản phẩm").fill("ruem");
    await expect(dem.getByRole("list", { name: "Gợi ý sản phẩm" })).toContainText("Nước cân bằng RUEM Vital Hydrating Toner");
    await dem.getByRole("list", { name: "Gợi ý sản phẩm" }).getByRole("button", { name: /RUEM/ }).click();
    await expect(dem.locator('[data-dem-sp="RUEM-TONER-110"]')).toContainText("Nước cân bằng RUEM");

    await page.getByRole("button", { name: "Lấy ra kệ" }).click();
    await page.getByLabel("Gõ tên thương hiệu hoặc sản phẩm").fill("ruem");
    await expect(page.getByRole("list", { name: "Gợi ý sản phẩm" })).toContainText("Nước cân bằng RUEM");
    // Tìm trong bảng tồn cũng ra mã RUEM (0 · Chưa đếm)
    await page.getByRole("searchbox", { name: "Tìm mã" }).fill("ruem");
    await expect(page.getByRole("list", { name: "Tồn từng mã" })).toContainText("Nước cân bằng RUEM");
  });
});
