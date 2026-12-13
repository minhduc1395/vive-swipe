import { test, expect, datDaKhaoSat } from "./fixtures";
import type { BrowserContext, Page } from "@playwright/test";

/**
 * WEB-023 J2 · App "Ca làm việc" /nhan-vien/ca (kho tạm).
 * Luồng đầy đủ dùng 1 khoang kho tạm riêng mỗi lần chạy (cookie `vive_ca_dev_khoang`):
 * lần thử lại trên CI bắt đầu từ kho sạch, và chạy được ở cả 2 máy thử trên máy dev.
 */

async function datKhoang(context: BrowserContext, baseURL: string | undefined, ten: string) {
  const url = baseURL ?? "http://localhost:3000";
  const khoang = `${ten}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await context.addCookies([{ name: "vive_ca_dev_khoang", value: khoang, url }]);
}

async function dangNhap(page: Page, email: string) {
  await page.locator("input#staff-email").fill(email);
  await page.locator("input#staff-password").fill("1234");
  await page.getByRole("button", { name: "Đăng nhập quầy" }).click();
  await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
}

/** PNG 2×2 hợp lệ: app nén lại thành JPEG trước khi tải. */
const ANH_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGM4kWIERAwQCgAorgV5QuEn7gAAAABJRU5ErkJggg==",
  "base64",
);
const tepAnh = (ten: string) => ({ name: ten, mimeType: "image/png", buffer: ANH_PNG });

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

  test("chưa đăng nhập thì hiện màn đăng nhập; vào được Hôm nay; nhân viên không có tab Giữ hàng", async ({ page }) => {
    await page.goto("/nhan-vien/ca");
    await expect(page.getByRole("heading", { name: "Quầy nhân viên VIVE" })).toBeVisible();
    await dangNhap(page, "booth@vive.vn");

    for (const ten of ["Mở ca", "Giao ca", "Kết ca"]) {
      await expect(page.getByRole("region", { name: ten, exact: true })).toBeVisible();
    }
    await expect(page.getByRole("link", { name: "Ca làm việc" })).toHaveAttribute("aria-current", "page");

    // BOD 12/12: nhân viên bỏ qua Giữ hàng (chỉ quản trị thấy)
    await expect(page.getByRole("navigation", { name: "Khu nhân viên" }).getByRole("link", { name: "Giữ hàng" })).toHaveCount(0);
  });

  test("#205: 3 thẻ Hôm nay cùng kích thước ở 390, 820, 1440px; không còn dòng chú thích", async ({ page }) => {
    await page.goto("/nhan-vien/ca");
    await dangNhap(page, "booth@vive.vn");
    const the = page.locator("[data-the-ca]");
    await expect(the).toHaveCount(3);
    for (const rong of [390, 820, 1440]) {
      await page.setViewportSize({ width: rong, height: 900 });
      const hop = await Promise.all((await the.all()).map((t) => t.boundingBox()));
      for (const h of hop) {
        expect(Math.abs(h!.width - hop[0]!.width), `rộng ở ${rong}px`).toBeLessThanOrEqual(1);
        expect(Math.abs(h!.height - hop[0]!.height), `cao ở ${rong}px`).toBeLessThanOrEqual(1);
      }
      // 3 cột từ tablet, 1 cột trên điện thoại
      if (rong >= 768) expect(Math.abs(hop[0]!.y - hop[2]!.y)).toBeLessThanOrEqual(1);
      else expect(hop[1]!.y).toBeGreaterThan(hop[0]!.y + hop[0]!.height - 1);
    }
    for (const chu of ["Checklist mở quầy", "đếm két", "Chốt tiền cuối ngày"]) {
      await expect(page.getByText(chu)).toHaveCount(0);
    }
  });

  test("A mở ca → giao ca gọn → B báo sai sót kèm 2 ảnh → B kết ca", async ({
    page,
    context,
    baseURL,
  }) => {
    await datKhoang(context, baseURL, "j2");
    await page.goto("/nhan-vien/ca");
    await dangNhap(page, "booth@vive.vn");

    // ===== A mở ca =====
    await page.getByRole("button", { name: "Bắt đầu mở ca" }).click();
    await expect(page.getByRole("heading", { name: "Mở ca" })).toBeVisible();
    const nutMoCa = page.getByRole("button", { name: "Hoàn tất mở ca" });
    await expect(nutMoCa).toBeDisabled();
    await tichHetChecklist(page);
    // #205: ảnh quầy tải lên Drive (kho tạm giả lập), mục có link xem ảnh
    await expect(nutMoCa).toBeDisabled();
    await page.getByLabel("Chụp ảnh", { exact: true }).setInputFiles(tepAnh("quay.png"));
    await expect(page.getByRole("link", { name: "Xem ảnh" })).toHaveAttribute(
      "href",
      /^https:\/\/drive\.google\.com\/file\/d\//,
    );
    // 3 bước đúng thứ tự: 01 Checklist (+ Vật tư) → 02 Kiểm tra số lượng → 03 Quỹ đầu ca
    const buoc = page.getByRole("region", { name: /^0[123] · / });
    await expect(buoc).toHaveCount(3);
    await expect(buoc.nth(0)).toHaveAccessibleName("01 · Checklist");
    await expect(buoc.nth(1)).toHaveAccessibleName("02 · Kiểm tra số lượng sản phẩm");
    await expect(buoc.nth(2)).toHaveAccessibleName("03 · Nhập quỹ đầu ca");
    await expect(buoc.nth(0).getByRole("heading", { name: "Vật tư" })).toBeVisible();
    await expect(buoc.nth(0).getByText("Xong")).toBeVisible();
    // #207: bước 02 = Đếm quầy điền sẵn (Thêm sản phẩm → ô số điền sẵn → Nhập → xác nhận)
    await expect(buoc.nth(1).getByRole("button", { name: "Đếm quầy" })).toBeEnabled();
    await buoc.nth(1).getByRole("button", { name: "Đếm quầy" }).click();
    const demQuay = buoc.nth(1).locator('[data-dem-ton="quay"]');
    await expect(demQuay.locator("[data-tien-do]")).toHaveText("Đã xác nhận 0/0");
    await demQuay.getByRole("button", { name: "+ Thêm sản phẩm" }).click();
    await demQuay.getByLabel("Gõ tên thương hiệu hoặc sản phẩm").fill("lopoe");
    await demQuay.getByRole("button", { name: /Cleansing Foam/ }).click();
    const dongDem = demQuay.locator("[data-dem-sp]").filter({ hasText: /Cleansing Foam/ });
    await expect(dongDem.getByRole("textbox")).toHaveValue(""); // BOD 11/12: ô số để trống, nhập từ đầu
    await dongDem.getByRole("textbox").fill("5");
    await dongDem.getByRole("button", { name: /^Nhập / }).click();
    const hopDem = page.getByRole("dialog", { name: "Xác nhận nhập" });
    await expect(hopDem).toContainText("Nơi: Đếm quầy");
    await hopDem.getByRole("button", { name: "Sửa lại" }).click();
    await expect(demQuay.locator("[data-tien-do]")).toHaveText("Đã xác nhận 0/1");
    await dongDem.getByRole("button", { name: /^Nhập / }).click();
    await hopDem.getByRole("button", { name: "Xác nhận lưu" }).click();
    await expect(demQuay.locator("[data-tien-do]")).toHaveText("Đã xác nhận 1/1");
    await expect(dongDem).toContainText("✓ Đã xác nhận");
    await expect(dongDem.getByRole("textbox")).toHaveValue("5");
    await expect(buoc.nth(1).locator("[data-tien-do-phieu]")).toHaveText("Đã xác nhận 1/1");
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
    await tichHetChecklist(page);
    // BOD 13/12: giao giữa ca không đếm sản phẩm (chỉ đếm lúc mở ca và kết ca)
    await expect(page.getByRole("heading", { name: "Đếm quầy" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Đếm quầy" })).toHaveCount(0);
    await expect(page.locator("[data-tien-do-phieu]")).toHaveCount(0);
    // #205: bỏ quỹ đầu ca, mệnh giá, chênh lệch, bill, tiền nộp
    for (const nhan of ["Quỹ đầu ca", "Số tờ 500.000", "Tiền nộp", "Số hóa đơn", "Bill từ", "Số bill hủy"]) {
      await expect(page.getByLabel(nhan)).toHaveCount(0);
    }
    for (const chu of ["Chênh lệch", "Quỹ bàn giao", "Tiền mặt theo sổ"]) {
      await expect(page.getByText(chu)).toHaveCount(0);
    }
    await page.getByLabel("Tiền mặt", { exact: true }).fill("300000");
    await page.getByLabel("Thẻ", { exact: true }).fill("1200000");
    await expect(page.getByText("Tổng doanh thu ca", { exact: true }).locator("..")).toContainText("1.500.000đ");
    // Tiền mặt hiện có khác sổ vẫn giao được, không hỏi lý do
    await page.getByLabel("Tổng tiền mặt hiện có").fill("700000");
    await page.getByLabel("Số hoá đơn đỏ cần xuất trong ca").fill("2 hoá đơn");
    await page.getByRole("button", { name: "Giao ca", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Đã giao ca");

    // ===== B nhận ca: có sai sót kèm 2 ảnh =====
    const nutDx = page.getByRole("button", { name: "Đăng xuất" });
    if (await nutDx.isVisible()) {
      await nutDx.click();
    } else {
      await page.getByRole("button", { name: "Thêm", exact: true }).click();
      await page.getByRole("dialog", { name: "Menu thêm Ca làm việc" }).getByRole("button", { name: "Đăng xuất" }).click();
    }
    await expect(page.getByRole("heading", { name: "Quầy nhân viên VIVE" })).toBeVisible();
    await page.goto("/nhan-vien/ca");
    await dangNhap(page, "kho@vive.vn");
    const theGiao = page.getByRole("region", { name: "Giao ca", exact: true });
    await expect(theGiao.getByText("Chờ nhận")).toBeVisible();
    await expect(theGiao).toHaveAttribute("data-trang-thai", "cho_nhan");
    await theGiao.getByRole("button", { name: /^Nhận ca/ }).click();
    await expect(page.getByLabel("Tổng tiền mặt hiện có")).toBeDisabled();
    await expect(page.getByLabel("Tổng tiền mặt hiện có")).toHaveValue("700.000");
    await expect(page.getByLabel("Số hoá đơn đỏ cần xuất trong ca")).toHaveValue("2 hoá đơn");
    await expect(page.getByRole("button", { name: "Xác nhận nhận ca" })).toBeVisible();
    // Chờ phiếu tải xong (checklist): phần tải sau đẩy nút Nhận ca xuống,
    // trên iphone-13 (WebKit) cú bấm rơi trượt sang nút bên cạnh nên form sai sót đóng lại.
    await expect(page.getByText("Đang tải…")).toHaveCount(0);
    // BOD 13/12: người nhận cũng không thấy khối đếm trong phiếu giao ca
    await expect(page.locator("[data-tien-do-phieu]")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Đếm quầy" })).toHaveCount(0);

    // Có sai sót mà không ghi chú: bị chặn
    await page.getByRole("button", { name: "Có sai sót" }).click();
    await page.getByRole("button", { name: "Gửi sai sót" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Có sai sót cần ghi chú" })).toBeVisible();

    await page.getByLabel("Ghi chú sai sót").fill("Thiếu 50.000đ tiền mặt");
    await expect(page.locator('input[type="file"][multiple]')).toHaveAttribute("accept", "image/*");
    await page.getByLabel("Thêm ảnh").setInputFiles([tepAnh("a.png"), tepAnh("b.png"), tepAnh("c.png")]);
    const anhChon = page.getByRole("list", { name: "Ảnh đã chọn" }).getByRole("listitem");
    await expect(anhChon).toHaveCount(3);
    // Bỏ được ảnh trước khi gửi
    await page.getByRole("button", { name: "Bỏ ảnh 3" }).click();
    await expect(anhChon).toHaveCount(2);
    await page.getByRole("button", { name: "Gửi sai sót" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Đã báo sai sót" })).toBeVisible();

    // Phiếu chuyển Lệch, có 2 link ảnh Drive mở tab mới
    await expect(page.getByText("Sai sót: Thiếu 50.000đ tiền mặt")).toBeVisible();
    const linkAnh = page.getByRole("list", { name: "Ảnh sai sót" }).getByRole("link");
    await expect(linkAnh).toHaveCount(2);
    for (const l of await linkAnh.all()) {
      await expect(l).toHaveAttribute("href", /^https:\/\/drive\.google\.com\/file\/d\//);
      await expect(l).toHaveAttribute("target", "_blank");
    }

    // ===== B kết ca =====
    await page.getByRole("button", { name: "← Hôm nay" }).click();
    await expect(theGiao).toHaveAttribute("data-trang-thai", "lech");
    await expect(theGiao).toContainText("(2 ảnh)");
    await page.getByRole("button", { name: "Bắt đầu kết ca" }).click();
    await expect(page.getByRole("heading", { name: "Kết ca" })).toBeVisible();
    await expect(page.getByLabel("Quỹ đầu ca")).toHaveCount(0);
    await expect(page.getByLabel("Số tờ 500.000")).toHaveCount(0);
    await tichHetChecklist(page);
    await page.getByLabel("Chuyển khoản / QR").fill("250000");
    await page.getByLabel("Tổng tiền mặt hiện có").fill("500000");
    await page.getByLabel("Ghi chú", { exact: true }).fill("Mai nhập thêm túi");
    await page.getByRole("button", { name: "Hoàn tất kết ca" }).click();
    await expect(page.getByRole("status")).toContainText("Đã hoàn tất kết ca");

    await page.getByRole("button", { name: "← Hôm nay" }).click();
    await expect(page.getByRole("region", { name: "Kết ca", exact: true }).getByText("Xong")).toBeVisible();
    await expect(page.getByRole("region", { name: "Kết ca", exact: true })).toHaveAttribute(
      "data-trang-thai",
      "xong",
    );
  });
});
