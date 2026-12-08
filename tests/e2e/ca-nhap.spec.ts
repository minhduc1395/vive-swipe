import { test, expect, datDaKhaoSat } from "./fixtures";
import type { Page } from "@playwright/test";

/**
 * WEB-023 J3 (#194) · Màn nhập hàng của app Ca (kho tạm):
 * gõ nhãn → chọn sản phẩm → tự nhập số (ô trống) → hộp xác nhận → mới lưu.
 */

// Ảnh PNG 2×2 hợp lệ: máy nén bằng canvas thành JPEG trước khi tải lên.
const PNG_NHO = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==",
  "base64",
);

async function dangNhap(page: Page, email: string) {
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
  // Ô số để trống, chưa nhập thì không bấm Nhập được
  await expect(oSo).toHaveValue("");
  await expect(khoi.getByRole("button", { name: "Nhập", exact: true })).toBeDisabled();
  await oSo.fill(so);
  return khoi;
}

test.describe("Ca làm việc · J3 nhập hàng", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(120_000);
    await datDaKhaoSat(page);
  });

  test("Đếm hàng: gợi ý có ảnh + barcode; mặt nạ đếm theo cái; Sửa lại không lưu; xác nhận thì vào Đã nhập", async ({
    page,
  }, testInfo) => {
    // Kho tạm dùng chung server ở máy dev: chạy ở 1 máy thử (CI mỗi máy 1 server, chạy cả 2)
    test.skip(
      !process.env.CI && testInfo.project.name !== "iphone-13",
      "Kho tạm dùng chung server: chạy luồng ở 1 máy thử",
    );
    await page.goto("/nhan-vien/ca");
    await dangNhap(page, "booth@vive.vn");
    await page.getByRole("button", { name: "Đếm hàng", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Đếm hàng" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Quầy" })).toHaveAttribute("aria-pressed", "true");
    // Nhân viên không thấy Kiểm kê (chỉ quản trị)
    await expect(page.getByRole("button", { name: "Kiểm kê" })).toHaveCount(0);

    await page.getByLabel("Gõ tên thương hiệu hoặc sản phẩm").fill("dermal");
    const goiY = page.getByRole("list", { name: "Gợi ý sản phẩm" });
    await expect(goiY.getByRole("button")).toHaveCount(12);
    await expect(goiY.getByText("8809647110514")).toBeVisible(); // barcode Avocado

    const khoi = await chonVaNhapSo(page, "dermal avo", /Avocado/, "0");
    await expect(khoi.getByText("cái", { exact: true })).toBeVisible();
    await expect(khoi.getByText("Đếm từng miếng, hộp 4 miếng = 4 cái")).toBeVisible();
    await expect(khoi.getByLabel("Barcode")).toHaveText("8809647110514");
    // 0 hợp lệ (hết hàng)
    await khoi.getByLabel("Số lượng đếm được").fill("7");
    await khoi.getByRole("button", { name: "Nhập", exact: true }).click();

    const hop = page.getByRole("dialog", { name: "Xác nhận nhập" });
    await expect(hop).toContainText("7 cái");
    await expect(hop).toContainText("Đếm hàng · Quầy");
    await hop.getByRole("button", { name: "Sửa lại" }).click();
    await expect(hop).toHaveCount(0);
    const daNhap = page.getByRole("region", { name: "Đã nhập" });
    await expect(daNhap).not.toContainText("Avocado");

    await khoi.getByRole("button", { name: "Nhập", exact: true }).click();
    await hop.getByRole("button", { name: "Xác nhận lưu" }).click();
    await expect(hop).toHaveCount(0);
    await expect(daNhap.getByText(/Avocado/).first()).toBeVisible();
    await expect(daNhap).toContainText("7 cái");
    await expect(daNhap).toContainText("Còn sửa được");
    // Ô tìm được xóa và focus lại
    await expect(page.getByLabel("Gõ tên thương hiệu hoặc sản phẩm")).toHaveValue("");
    await expect(page.getByLabel("Gõ tên thương hiệu hoặc sản phẩm")).toBeFocused();
    // Gợi ý có chip "Đã đếm hh:mm · 7"
    await page.getByLabel("Gõ tên thương hiệu hoặc sản phẩm").fill("dermal avo");
    await expect(goiY).toContainText(/Đã đếm \d{2}:\d{2} · 7/);

    // Sửa trong 15 phút: cập nhật đúng dòng đó (không thêm dòng)
    await page.getByRole("button", { name: /^Sửa .*Avocado/ }).first().click();
    await expect(page.getByLabel("Số lượng đếm được")).toHaveValue("7");
    await page.getByLabel("Số lượng đếm được").fill("8");
    await page.getByRole("button", { name: "Nhập", exact: true }).click();
    await hop.getByRole("button", { name: "Xác nhận lưu" }).click();
    await expect(daNhap).toContainText("8 cái");
  });

  test("Lấy ra kệ 1 mã; Hàng lỗi loại hỏng bắt buộc ảnh", async ({ page }) => {
    await page.goto("/nhan-vien/ca");
    await dangNhap(page, "booth@vive.vn");

    await page.getByRole("button", { name: "Lấy ra kệ" }).click();
    await expect(page.getByRole("heading", { name: "Lấy ra kệ" })).toBeVisible();
    let khoi = await chonVaNhapSo(page, "lopoe amp", /Ampoule/, "2");
    await expect(khoi.getByText("sp", { exact: true })).toBeVisible();
    await khoi.getByRole("button", { name: "Nhập", exact: true }).click();
    const hop = page.getByRole("dialog", { name: "Xác nhận nhập" });
    await expect(hop).toContainText("Lấy ra kệ");
    await hop.getByRole("button", { name: "Xác nhận lưu" }).click();
    await expect(page.getByRole("region", { name: "Đã nhập" })).toContainText(/Ampoule/);

    await page.getByRole("button", { name: "← Hôm nay" }).click();
    await page.getByRole("button", { name: "Hàng lỗi" }).click();
    await expect(page.getByRole("heading", { name: "Hàng lỗi" })).toBeVisible();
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
  });
});
