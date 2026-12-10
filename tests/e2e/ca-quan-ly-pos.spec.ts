import { test, expect, datDaKhaoSat } from "./fixtures";
import type { BrowserContext, Page } from "@playwright/test";
import ExcelJS from "exceljs";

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

test.describe("Ca làm việc · W082 Quản lý Đối chiếu POS", () => {
  test.beforeEach(async ({ page, context, baseURL }) => {
    test.setTimeout(120_000);
    await datDaKhaoSat(page);
    await datKhoang(context, baseURL, "qlpos");
  });

  test("quản trị: tải CSV + XLSX tồn POS, lọc chỉ mã lệch, xuất Excel", async ({ page }) => {
    await dangNhap(page, "admin@vive.vn");
    await page.goto("/nhan-vien/ca/quan-ly?tab=doi-chieu-pos");
    await expect(page.getByRole("heading", { name: "Quản lý" })).toBeVisible();
    await expect(page.getByText("Chưa có file tồn POS nào được tải lên")).toBeVisible();

    const fileInput = page.getByLabel("Chọn file tồn POS KiotViet");
    const csv = [
      "Mã hàng,Tên hàng,Tồn kho",
      "8800274071278,Uniura Cica Mask,3",
      "MA_CHUA_KHOP_999,Hàng ngoài danh mục,7",
    ].join("\n");

    await fileInput.setInputFiles({
      name: "kiotviet-ton.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(csv, "utf-8"),
    });

    await expect(page.getByRole("status")).toContainText("Đã tải kiotviet-ton.csv: 1 mã khớp, 1 mã chưa khớp");
    await expect(page.getByText("Mặt nạ Cica Calming Melting Mask")).toBeVisible();
    await expect(page.locator('[data-lech="8800274071278"]')).toHaveText("-3");
    await expect(page.getByText("Chưa đếm").first()).toBeVisible();
    await expect(page.getByRole("region", { name: "Mã POS chưa khớp sản phẩm" })).toContainText("MA_CHUA_KHOP_999");

    // Upload XLSX batch
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("TonKho");
    ws.addRow(["Mã hàng", "Tên hàng", "Tồn kho"]);
    ws.addRow(["8809557517892", "Magic Snow Cushion #21", 5]);
    const xlsxBuf = Buffer.from(await wb.xlsx.writeBuffer());

    await fileInput.setInputFiles({
      name: "kiotviet-ton.xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: xlsxBuf,
    });

    await expect(page.getByRole("status")).toContainText("Đã tải kiotviet-ton.xlsx: 1 mã khớp");
    await expect(page.getByText("Phấn nước Magic Snow Cushion #21 Light Beige")).toBeVisible();
    await expect(page.locator('[data-lech="8809557517892"]')).toHaveText("-5");

    // Filter Chỉ mã lệch
    await page.getByLabel("Chỉ mã lệch").check();
    await expect(page.getByText("Phấn nước Magic Snow Cushion #21 Light Beige")).toBeVisible();

    // Download Excel
    const [taiVe] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Xuất Excel" }).click(),
    ]);
    expect(taiVe.suggestedFilename()).toMatch(/^VIVE-doi-chieu-pos-\d{4}-\d{2}-\d{2}\.xlsx$/);
    await expect(page.getByRole("status")).toContainText("Đã xuất");
  });

  test("staff: bị chuyển khỏi tab Đối chiếu POS về Hôm nay", async ({ page }) => {
    await dangNhap(page, "booth@vive.vn");
    await page.goto("/nhan-vien/ca/quan-ly?tab=doi-chieu-pos");
    await expect(page).toHaveURL(/\/nhan-vien\/ca$/);
    await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
  });
});
