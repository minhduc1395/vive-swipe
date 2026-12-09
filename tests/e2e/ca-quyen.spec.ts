import { test, expect, datDaKhaoSat } from "./fixtures";
import type { BrowserContext, Page } from "@playwright/test";

/**
 * #206 · Tài khoản thử tách riêng, bấm nhầm, lịch trực, quyền theo ca (kho tạm).
 * Mỗi test dùng 1 khoang kho tạm riêng (cookie `vive_ca_dev_khoang`) nên chạy song song được
 * ở cả 2 máy thử. Cookie `vive_ca_dev_thu` cho 1 tài khoản dev đóng vai tài khoản thử.
 */

const ANH_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGM4kWIERAwQCgAorgV5QuEn7gAAAABJRU5ErkJggg==",
  "base64",
);

async function datKhoang(context: BrowserContext, baseURL: string | undefined, ten: string, thu?: string) {
  const url = baseURL ?? "http://localhost:3000";
  const khoang = `${ten}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await context.addCookies([
    { name: "vive_ca_dev_khoang", value: khoang, url },
    ...(thu ? [{ name: "vive_ca_dev_thu", value: thu, url }] : []),
  ]);
}

async function dangNhap(page: Page, email: string) {
  await page.goto("/nhan-vien/ca");
  await page.locator("input#staff-email").fill(email);
  await page.locator("input#staff-password").fill("1234");
  await page.getByRole("button", { name: "Đăng nhập quầy" }).click();
  await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
}

async function doiNguoi(page: Page, email: string) {
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page.getByRole("heading", { name: "Quầy nhân viên VIVE" })).toBeVisible();
  await dangNhap(page, email);
}

const the = (page: Page, ten: string) => page.getByRole("region", { name: ten, exact: true });

/** Làm đủ phiếu Mở ca đang mở rồi bấm Hoàn tất. */
async function hoanTatMoCa(page: Page) {
  const o = page.locator('input[type="checkbox"]:not([data-vat-tu])');
  await expect(o.first()).toBeVisible();
  for (const c of await o.all()) await c.check();
  await page
    .getByLabel("Chụp ảnh", { exact: true })
    .setInputFiles({ name: "quay.png", mimeType: "image/png", buffer: ANH_PNG });
  await expect(page.getByRole("link", { name: "Xem ảnh" })).toBeVisible();
  const buoc2 = page.getByRole("region", { name: /^02 · / });
  await buoc2.getByRole("button", { name: "Bắt đầu đếm" }).click();
  await buoc2.getByLabel("Gõ tên thương hiệu hoặc sản phẩm").fill("lopoe");
  await buoc2.getByRole("button", { name: /Cleansing Foam/ }).click();
  await buoc2.getByLabel("Số lượng đếm được").fill("5");
  await buoc2.getByRole("button", { name: "Nhập", exact: true }).click();
  await page.getByRole("dialog", { name: "Xác nhận nhập" }).getByRole("button", { name: "Xác nhận lưu" }).click();
  await expect(buoc2).toContainText("Đã đếm 1 sản phẩm");
  await page.getByLabel("Quỹ tiền mặt đầu ca").fill("500000");
  await page.getByRole("button", { name: "Hoàn tất mở ca" }).click();
  await expect(page.getByRole("status")).toContainText("Đã hoàn tất mở ca");
}

test.describe("Ca làm việc · #206 quyền theo ca", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(120_000);
    await datDaKhaoSat(page);
  });

  test("tài khoản thử mở ca: nhân viên vẫn thấy Chưa làm và tự mở được; quản trị thấy cả 2 với chip THỬ", async ({
    page,
    context,
    baseURL,
  }) => {
    await datKhoang(context, baseURL, "thu", "dev-kho");

    // Tài khoản thử (kho@vive.vn đóng vai) mở ca
    await dangNhap(page, "kho@vive.vn");
    await expect(page.locator("[data-dang-trong-ca]")).toContainText("THỬ");
    await page.getByRole("button", { name: "Bắt đầu mở ca" }).click();
    await expect(page.getByRole("heading", { name: "Mở ca" })).toBeVisible();
    await hoanTatMoCa(page);
    await page.getByRole("button", { name: "← Hôm nay" }).click();
    await expect(page.locator("[data-dang-trong-ca]")).toContainText("Kho VIVE");

    // Nhân viên thật: không thấy gì của tài khoản thử, vẫn tự mở được
    await doiNguoi(page, "booth@vive.vn");
    await expect(the(page, "Mở ca")).toHaveAttribute("data-trang-thai", "chua_lam");
    await expect(page.getByText("THỬ", { exact: true })).toHaveCount(0);
    await expect(page.locator("[data-dang-trong-ca]")).toContainText("Không có");
    await expect(page.locator("[data-dang-trong-ca]")).not.toContainText("Kho VIVE");
    await expect(the(page, "Mở ca").getByText("Chưa có lịch trực")).toBeVisible();
    await page.getByRole("button", { name: "Bắt đầu mở ca" }).click();
    await expect(page.getByRole("heading", { name: "Mở ca" })).toBeVisible();
    await page.getByRole("button", { name: "← Hôm nay" }).click();
    await expect(the(page, "Mở ca")).toHaveAttribute("data-trang-thai", "dang_lam");

    // Quản trị: thấy cả 2 phiếu, phiếu thử có chip THỬ và không tính vào thẻ
    await doiNguoi(page, "admin@vive.vn");
    const moCa = the(page, "Mở ca");
    await expect(moCa.getByRole("listitem")).toHaveCount(2);
    await expect(moCa.getByText("THỬ", { exact: true })).toHaveCount(1);
    await expect(moCa).toHaveAttribute("data-trang-thai", "dang_lam");
    await expect(page.locator("[data-dang-trong-ca]")).toContainText("Không có");
  });

  test("bấm nhầm: B tiếp nhận phiếu nháp của A rồi hoàn tất", async ({ page, context, baseURL }) => {
    await datKhoang(context, baseURL, "tiep-nhan");
    await dangNhap(page, "booth@vive.vn");
    await page.getByRole("button", { name: "Bắt đầu mở ca" }).click();
    await expect(page.getByRole("heading", { name: "Mở ca" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Huỷ phiếu nháp" })).toBeVisible();

    await doiNguoi(page, "kho@vive.vn");
    await expect(page.getByRole("button", { name: "Bắt đầu mở ca" })).toHaveCount(0);
    await the(page, "Mở ca").getByRole("button", { name: /^Xem phiếu mở ca/ }).click();
    const hop = page.locator("[data-tiep-nhan]");
    await expect(hop).toContainText(/Bắt đầu bởi Quầy VIVE \(thử\) lúc \d{2}:\d{2}/);
    await expect(page.getByRole("button", { name: "Hoàn tất mở ca" })).toHaveCount(0);
    await hop.getByRole("button", { name: "Tiếp nhận phiếu này" }).click();
    await expect(page.getByRole("status")).toContainText("Đã tiếp nhận phiếu");
    await expect(hop).toHaveCount(0);
    await hoanTatMoCa(page);
    await page.getByRole("button", { name: "← Hôm nay" }).click();
    await expect(the(page, "Mở ca")).toHaveAttribute("data-trang-thai", "xong");
    await expect(page.locator("[data-dang-trong-ca]")).toContainText("Kho VIVE (thử)");
  });

  test("bấm nhầm: A huỷ phiếu nháp, B bắt đầu phiếu mới", async ({ page, context, baseURL }) => {
    await datKhoang(context, baseURL, "huy");
    await dangNhap(page, "booth@vive.vn");
    await page.getByRole("button", { name: "Bắt đầu mở ca" }).click();
    await page.getByRole("button", { name: "Huỷ phiếu nháp" }).click();
    await page.getByLabel("Lý do huỷ (không bắt buộc)").fill("Bấm nhầm");
    await page.getByRole("button", { name: "Xác nhận huỷ" }).click();
    await expect(page.getByRole("status")).toContainText("Đã huỷ phiếu nháp");
    await expect(page.locator("[data-phieu-huy]")).toContainText("Lý do: Bấm nhầm");
    await page.getByRole("button", { name: "← Hôm nay" }).click();
    const moCa = the(page, "Mở ca");
    await expect(moCa).toHaveAttribute("data-trang-thai", "chua_lam");
    await expect(moCa.getByRole("list", { name: "Phiếu đã huỷ" })).toContainText("Đã huỷ");

    await doiNguoi(page, "kho@vive.vn");
    await page.getByRole("button", { name: "Bắt đầu mở ca" }).click();
    await expect(page.getByRole("heading", { name: "Mở ca" })).toBeVisible();
    await expect(page.locator("[data-tiep-nhan]")).toHaveCount(0);
    await page.getByRole("button", { name: "← Hôm nay" }).click();
    await expect(the(page, "Mở ca")).toHaveAttribute("data-trang-thai", "dang_lam");
  });

  test("quản trị nhập và dán lịch trực; nhân viên ngoài lịch bị từ chối, không thấy mục Lịch trực", async ({
    page,
    context,
    baseURL,
  }) => {
    await datKhoang(context, baseURL, "lich");
    await dangNhap(page, "admin@vive.vn");
    await expect(page.locator("[data-lich-truc]")).toContainText("Mở ca: Không có · Kết ca: Không có");
    await page.getByRole("button", { name: "Lịch trực", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Lịch trực", exact: true })).toBeVisible();

    // Lưới tuần: hôm nay, ô Mở ca chọn Kho VIVE
    const homNay = page.locator("li[data-ngay]").filter({ has: page.locator("xpath=self::*[contains(@class,'bg-kem')]") });
    await expect(page.locator("li[data-ngay]")).toHaveCount(7);
    await expect(homNay).toHaveCount(1);
    const ngay = (await homNay.getAttribute("data-ngay"))!;
    await homNay.getByRole("group", { name: /^Mở ca/ }).getByRole("button", { name: "Kho VIVE (thử)" }).click();
    await homNay.getByRole("group", { name: /^Mở ca/ }).getByPlaceholder("Ghi chú").fill("Đến 8h30");
    await page.getByRole("button", { name: "Lưu cả tuần" }).click();
    await expect(page.getByRole("status")).toContainText("Đã lưu lịch cả tuần");
    await expect(
      homNay.getByRole("group", { name: /^Mở ca/ }).getByRole("button", { name: "Kho VIVE (thử)" }),
    ).toHaveAttribute("aria-pressed", "true");

    // Dán bảng: thêm Kết ca cho hôm nay, 1 tên lạ tô đỏ
    const [y, m, d] = ngay.split("-");
    await page
      .getByLabel("Bảng lịch dán")
      .fill(`Ngày\tMở ca\tKết ca\n${d}/${m}/${y}\tkho vive (thu)\tQuầy VIVE (thử), Hoa`);
    const xem = page.locator("[data-xem-truoc]");
    await expect(xem).toContainText("Mở ca: Kho VIVE (thử)");
    await expect(xem.locator("[data-ten-la]")).toHaveText("Hoa (tên lạ)");
    await expect(xem).toContainText("1 tên lạ sẽ không được lưu");
    await xem.getByRole("button", { name: "Lưu bảng dán" }).click();
    await expect(page.getByRole("status")).toContainText("Đã lưu 1 ngày từ bảng dán");
    await expect(
      homNay.getByRole("group", { name: /^Kết ca/ }).getByRole("button", { name: "Quầy VIVE (thử)" }),
    ).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: "← Hôm nay" }).click();
    await expect(page.locator("[data-lich-truc]")).toContainText(
      "Mở ca: Kho VIVE (thử) · Kết ca: Quầy VIVE (thử)",
    );

    // Nhân viên ngoài lịch mở ca: không có nút Bắt đầu, thấy người phụ trách; không có mục Lịch trực
    await doiNguoi(page, "booth@vive.vn");
    await expect(page.locator("[data-lich-truc]")).toContainText("Mở ca: Kho VIVE (thử)");
    await expect(page.getByRole("button", { name: "Bắt đầu mở ca" })).toHaveCount(0);
    await expect(page.locator('[data-ly-do-quyen="mo_ca"]')).toHaveText("Ca này do Kho VIVE (thử) phụ trách");
    await expect(page.getByRole("button", { name: "Lịch trực", exact: true })).toHaveCount(0);
    await page.goto("/nhan-vien/ca?m=lich");
    await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Lịch trực", exact: true })).toHaveCount(0);

    // Người trong lịch mở được, không có cảnh báo thiếu lịch
    await doiNguoi(page, "kho@vive.vn");
    await expect(the(page, "Mở ca").getByText("Chưa có lịch trực")).toHaveCount(0);
    await page.getByRole("button", { name: "Bắt đầu mở ca" }).click();
    await expect(page.getByRole("heading", { name: "Mở ca" })).toBeVisible();
  });
});
