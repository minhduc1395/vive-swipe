import { test, expect, datDaKhaoSat } from "./fixtures";
import type { BrowserContext, Page } from "@playwright/test";

/**
 * #212 · Quản trị sửa mọi phiếu (kể cả đã khoá) + bình luận phiếu (kho tạm).
 * Mỗi test 1 khoang kho tạm riêng (cookie `vive_ca_dev_khoang`), chạy được ở cả 2 máy thử.
 * Đặt ANH_PR=1 để chụp ảnh cho PR vào docs/pr-212/ (390px và 1440px).
 */

const ANH_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGM4kWIERAwQCgAorgV5QuEn7gAAAABJRU5ErkJggg==",
  "base64",
);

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

async function doiNguoi(page: Page, email: string) {
  await bamMucCa(page, "button", "Đăng xuất");
  await expect(page.getByRole("heading", { name: "Quầy nhân viên VIVE" })).toBeVisible();
  await dangNhap(page, email);
}

const the = (page: Page, ten: string) => page.getByRole("region", { name: ten, exact: true });

async function tichHetChecklist(page: Page) {
  const o = page.locator('input[type="checkbox"]:not([data-vat-tu])');
  await expect(o.first()).toBeVisible();
  for (const c of await o.all()) await c.check();
}

/** A mở ca (đủ checklist + ảnh quầy + quỹ đầu) rồi kết ca. */
async function moCaRoiKetCa(page: Page) {
  await page.getByRole("button", { name: "Bắt đầu mở ca" }).click();
  await expect(page.getByRole("heading", { name: "Mở ca" })).toBeVisible();
  await tichHetChecklist(page);
  await page
    .getByLabel("Chụp ảnh", { exact: true })
    .setInputFiles({ name: "quay.png", mimeType: "image/png", buffer: ANH_PNG });
  await expect(page.getByRole("link", { name: "Xem ảnh" })).toBeVisible();
  await page.getByLabel("Quỹ tiền mặt đầu ca").fill("500000");
  await page.getByRole("button", { name: "Hoàn tất mở ca" }).click();
  await expect(page.getByRole("status")).toContainText("Đã hoàn tất mở ca");
  await page.getByRole("button", { name: "← Hôm nay" }).click();

  await page.getByRole("button", { name: "Bắt đầu kết ca" }).click();
  await expect(page.getByRole("heading", { name: "Kết ca" })).toBeVisible();
  await tichHetChecklist(page);
  await page.getByLabel("Tiền mặt", { exact: true }).fill("1000000");
  await page.getByLabel("Tổng tiền mặt hiện có").fill("1500000");
  await page.getByRole("button", { name: "Hoàn tất kết ca" }).click();
  await expect(page.getByRole("status")).toContainText("Đã hoàn tất kết ca");
  await page.getByRole("button", { name: "← Hôm nay" }).click();
}

async function chup(page: Page, ten: string) {
  if (!process.env.ANH_PR) return;
  for (const rong of [390, 1440]) {
    await page.setViewportSize({ width: rong, height: 900 });
    await page.screenshot({ path: `docs/pr-212/${ten}-${rong}.png`, fullPage: true });
  }
}

test.describe("Ca làm việc · #212 quản trị sửa + bình luận", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(150_000);
    await datDaKhaoSat(page);
  });

  test("A kết ca → quản trị sửa tổng tiền mặt + bình luận → A thấy bình luận và trả lời", async ({
    page,
    context,
    baseURL,
  }) => {
    await datKhoang(context, baseURL, "qt-sua");
    await dangNhap(page, "booth@vive.vn");
    await moCaRoiKetCa(page);

    // ===== Quản trị mở phiếu kết ca của A =====
    await doiNguoi(page, "admin@vive.vn");
    await the(page, "Kết ca").getByRole("button", { name: /^Xem phiếu kết ca/ }).click();
    await expect(page.getByRole("heading", { name: "Kết ca" })).toBeVisible();
    const oTienMat = page.getByLabel("Tổng tiền mặt hiện có");
    await expect(oTienMat).toBeDisabled();
    await page.getByRole("button", { name: "Sửa (quản trị)" }).click();
    await expect(page.locator("[data-che-do-quan-tri]")).toContainText("Quầy VIVE (thử)");
    await expect(oTienMat).toBeEnabled();
    await oTienMat.fill("1450000");
    await chup(page, "che-do-sua-quan-tri");
    await page.getByRole("button", { name: "Lưu (quản trị)" }).click();
    const hop = page.getByRole("dialog", { name: "Xác nhận sửa phiếu" });
    await expect(hop).toContainText("Sửa phiếu của Quầy VIVE (thử)?");
    await hop.getByRole("button", { name: "Xác nhận sửa" }).click();
    await expect(page.getByRole("status")).toContainText("Đã lưu sửa của quản trị");
    await expect(oTienMat).toBeDisabled();
    await expect(oTienMat).toHaveValue("1.450.000");

    // Dòng "Quản trị sửa lúc" → nhật ký cũ → mới
    const dongSua = page.locator("[data-quan-tri-sua]");
    await dongSua.getByRole("button", { name: /^Quản trị sửa lúc \d{2}:\d{2} \d{2}\/\d{2}$/ }).click();
    const nhatKy = page.getByRole("list", { name: "Nhật ký quản trị sửa" });
    await expect(nhatKy).toContainText("Tổng tiền mặt hiện có");
    await expect(nhatKy).toContainText("1.500.000");
    await expect(nhatKy).toContainText("1.450.000");

    // Bình luận
    const bl = page.getByRole("region", { name: "Bình luận" });
    await expect(bl).toContainText("Chưa có bình luận.");
    await bl.getByLabel("Viết bình luận").fill("Sao két thiếu 50k?");
    await bl.getByRole("button", { name: "Gửi bình luận" }).click();
    await expect(bl.getByRole("listitem")).toHaveCount(1);
    await expect(bl.getByRole("listitem").first()).toContainText("Quản trị VIVE (thử) · Quản trị");
    await expect(bl.getByRole("listitem").first()).toContainText("Sao két thiếu 50k?");

    // ===== Nhân viên khác chỉ xem =====
    await doiNguoi(page, "kho@vive.vn");
    await the(page, "Kết ca").getByRole("button", { name: /^Xem phiếu kết ca/ }).click();
    const blKho = page.getByRole("region", { name: "Bình luận" });
    await expect(blKho).toContainText("Sao két thiếu 50k?");
    await expect(blKho.getByRole("button", { name: "Gửi bình luận" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Sửa (quản trị)" })).toHaveCount(0);

    // ===== A thấy bình luận (chấm Mới) và trả lời =====
    await doiNguoi(page, "booth@vive.vn");
    await the(page, "Kết ca").getByRole("button", { name: /^Xem phiếu kết ca/ }).click();
    await expect(page.getByLabel("Tổng tiền mặt hiện có")).toHaveValue("1.450.000");
    const blA = page.getByRole("region", { name: "Bình luận" });
    await expect(blA.locator("[data-binh-luan-moi]")).toBeVisible();
    await blA.getByLabel("Trả lời").fill("Em thối nhầm cho khách, đã gọi lại.");
    await blA.getByRole("button", { name: "Gửi bình luận" }).click();
    await expect(blA.getByRole("listitem")).toHaveCount(2);
    await expect(blA.getByRole("listitem").nth(1)).toContainText("Em thối nhầm cho khách");
    await blA.scrollIntoViewIfNeeded();
    await chup(page, "khoi-binh-luan");

    // Mở lại: đã xem nên không còn chấm Mới
    await page.getByRole("button", { name: "← Hôm nay" }).click();
    await the(page, "Kết ca").getByRole("button", { name: /^Xem phiếu kết ca/ }).click();
    await expect(page.getByRole("region", { name: "Bình luận" }).getByRole("listitem")).toHaveCount(2);
    await expect(page.locator("[data-binh-luan-moi]")).toHaveCount(0);
  });
});
