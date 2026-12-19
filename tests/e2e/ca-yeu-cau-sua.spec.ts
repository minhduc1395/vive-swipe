import { test, expect, datDaKhaoSat } from "./fixtures";
import type { BrowserContext, Page } from "@playwright/test";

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

const ANH_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGM4kWIERAwQCgAorgV5QuEn7gAAAABJRU5ErkJggg==",
  "base64",
);

async function hoanTatMoCa(page: Page) {
  await page.getByRole("button", { name: "Bắt đầu mở ca" }).click();
  await expect(page.getByRole("heading", { name: "Mở ca" })).toBeVisible();
  const o = page.locator('input[type="checkbox"]:not([data-vat-tu])');
  await expect(o.first()).toBeVisible();
  for (const c of await o.all()) await c.check();
  await page.getByLabel("Chụp ảnh", { exact: true }).setInputFiles({
    name: "quay.png",
    mimeType: "image/png",
    buffer: ANH_PNG,
  });
  await expect(page.getByRole("link", { name: "Xem ảnh" })).toBeVisible();
  const nut = page.getByRole("button", { name: "Hoàn tất mở ca" });
  await expect(nut).toBeEnabled();
  await nut.click();
  await expect(page.getByTestId("khoi-yeu-cau-sua")).toBeVisible();
}

test.describe("W097 · Yêu cầu sửa phiếu sau ca", () => {
  test.beforeEach(async ({ page, context, baseURL }) => {
    test.setTimeout(120_000);
    await datDaKhaoSat(page);
    await datKhoang(context, baseURL, "w097");
  });

  test("người lập gửi yêu cầu; người khác không thấy nút; quản trị duyệt Đồng ý / Từ chối", async ({
    page,
  }) => {
    // 1. Nhân viên A hoàn tất Mở ca và gửi 2 yêu cầu sửa
    await dangNhap(page, "booth@vive.vn");
    await hoanTatMoCa(page);

    const khoi = page.getByTestId("khoi-yeu-cau-sua");
    await khoi.getByRole("button", { name: "Gửi yêu cầu sửa" }).click();
    await khoi.getByLabel(/Nội dung cần sửa/).fill("Thiếu 1 đơn chuyển khoản 480.000đ lúc 20:48");
    await khoi.getByRole("button", { name: "Gửi", exact: true }).click();
    await expect(khoi.getByTestId("ds-yeu-cau-sua")).toContainText("Chờ duyệt");
    await expect(khoi.getByTestId("ds-yeu-cau-sua")).toContainText("480.000đ");

    await khoi.getByRole("button", { name: "Gửi yêu cầu sửa" }).click();
    await khoi.getByLabel(/Nội dung cần sửa/).fill("Cần bổ sung ghi chú bàn giao");
    await khoi.getByRole("button", { name: "Gửi", exact: true }).click();
    await expect(khoi.getByTestId("ds-yeu-cau-sua")).toContainText("Cần bổ sung ghi chú bàn giao");

    // 2. Nhân viên khác (kho@vive.vn) mở phiếu Mở ca -> KHÔNG thấy nút Gửi yêu cầu sửa
    await page.context().clearCookies({ name: /sb-|vive_nv/ });
    await page.goto("/nhan-vien/ca");
    await page.evaluate(() => localStorage.clear());
    await dangNhap(page, "kho@vive.vn");
    await page.getByRole("region", { name: "Mở ca", exact: true }).getByRole("button", { name: /Xem/ }).click();
    await expect(page).toHaveURL(/\?p=/);
    await expect(page.getByRole("heading", { name: "Mở ca" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Gửi yêu cầu sửa" })).toHaveCount(0);

    // 3. Quản trị vào tab Yêu cầu sửa -> thấy badge 2 -> Đồng ý 1, Từ chối 1 kèm lời nhắn
    await page.evaluate(() => localStorage.clear());
    await dangNhap(page, "admin@vive.vn");
    await page.goto("/nhan-vien/ca/quan-ly?tab=yeu-cau-sua");
    await expect(page.getByTestId("badge-ycs-cho")).toHaveText("2");
    const cho = page.getByTestId("ds-ycs-cho-duyet");
    await expect(cho).toContainText("480.000đ");
    await expect(cho).toContainText("Cần bổ sung ghi chú bàn giao");

    const the1 = cho.locator("li", { hasText: "480.000đ" });
    await the1.getByRole("button", { name: "Đồng ý" }).click();
    await expect(page.getByTestId("ds-ycs-lich-su")).toContainText("Đã đồng ý (chờ sửa 12h trưa)");

    const the2 = cho.locator("li", { hasText: "Cần bổ sung ghi chú bàn giao" });
    await the2.getByLabel(/Lời nhắn/).fill("Không cần sửa ghi chú này");
    await the2.getByRole("button", { name: "Từ chối" }).click();
    await expect(page.getByTestId("ds-ycs-lich-su")).toContainText("Từ chối");
    await expect(page.getByTestId("ds-ycs-lich-su")).toContainText("Không cần sửa ghi chú này");

    // 4. Nhân viên A mở lại phiếu -> thấy trạng thái mới
    await page.evaluate(() => localStorage.clear());
    await dangNhap(page, "booth@vive.vn");
    await page.getByRole("region", { name: "Mở ca", exact: true }).getByRole("button", { name: /Xem/ }).click();
    await expect(page).toHaveURL(/\?p=/);
    await expect(page.getByRole("heading", { name: "Mở ca" })).toBeVisible();
    const ds = page.getByTestId("ds-yeu-cau-sua");
    await expect(ds).toContainText("Đã đồng ý (chờ sửa 12h trưa)");
    await expect(ds).toContainText("Từ chối");
    await expect(ds).toContainText("Không cần sửa ghi chú này");

    // 5. Ca đã qua thì mở từ Lịch sử: người lập vẫn thấy nút và gửi được
    await page.goto("/nhan-vien/ca/lich-su");
    await page.getByRole("button", { name: "Xem phiếu" }).first().click();
    const khoiLs = page.getByTestId("khoi-yeu-cau-sua");
    await expect(khoiLs.getByRole("button", { name: "Gửi yêu cầu sửa" })).toBeVisible();
    await expect(khoiLs.getByTestId("ds-yeu-cau-sua")).toContainText("480.000đ");
  });
});
