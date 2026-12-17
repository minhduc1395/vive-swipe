import { test, expect, datDaKhaoSat } from "./fixtures";
import type { BrowserContext, Page } from "@playwright/test";

/**
 * #207 · Kho chung "Tồn hàng" (kho tạm, 1 khoang riêng mỗi test → chạy ở cả pixel-7 và iphone-13):
 * A mở ca đếm 2 mã → lấy ra kệ 1 mã → giao ca cho B → B Đếm quầy thấy số đã cộng → sửa 1 dòng,
 * xác nhận; người không trong ca (A sau khi giao) xem được, không sửa được.
 */

const ANH_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGM4kWIERAwQCgAorgV5QuEn7gAAAABJRU5ErkJggg==",
  "base64",
);

async function datKhoang(context: BrowserContext, baseURL: string | undefined) {
  const khoang = `ton-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await context.addCookies([{ name: "vive_ca_dev_khoang", value: khoang, url: baseURL ?? "http://localhost:3000" }]);
}

async function dangNhap(page: Page, email: string) {
  await page.goto("/nhan-vien/ca");
  await page.locator("input#staff-email").fill(email);
  await page.locator("input#staff-password").fill("1234");
  await page.getByRole("button", { name: "Đăng nhập quầy" }).click();
  await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
}

async function doiNguoi(page: Page, email: string) {
  const nut = page.getByRole("button", { name: "Đăng xuất" });
  if (await nut.isVisible()) {
    await nut.click();
  } else {
    await page.getByRole("button", { name: "Thêm", exact: true }).click();
    await page.getByRole("dialog", { name: "Menu thêm Ca làm việc" }).getByRole("button", { name: "Đăng xuất" }).click();
  }
  await expect(page.getByRole("heading", { name: "Quầy nhân viên VIVE" })).toBeVisible();
  await dangNhap(page, email);
}

async function tichHetChecklist(page: Page) {
  const o = page.locator('input[type="checkbox"]:not([data-vat-tu])');
  await expect(o.first()).toBeVisible();
  for (const c of await o.all()) await c.check();
}

/** Đếm quầy trong khối đang mở: thêm mã (nếu chưa có), điền số, Nhập → Xác nhận lưu. */
async function demMa(page: Page, khoi: ReturnType<Page["locator"]>, go: string, ten: RegExp, so: string, them = true) {
  if (them) {
    await khoi.getByRole("button", { name: "+ Thêm sản phẩm" }).click();
    await khoi.getByLabel("Gõ tên thương hiệu hoặc sản phẩm").fill(go);
    await khoi.getByRole("list", { name: "Gợi ý sản phẩm" }).getByRole("button", { name: ten }).first().click();
  }
  const dong = khoi.locator("[data-dem-sp]").filter({ hasText: ten });
  await dong.getByRole("textbox").fill(so);
  await dong.getByRole("button", { name: /^Nhập / }).click();
  await page.getByRole("dialog", { name: "Xác nhận nhập" }).getByRole("button", { name: "Xác nhận lưu" }).click();
  await expect(dong).toContainText("✓ Đã xác nhận");
  return dong;
}

const dongTon = (page: Page, ten: RegExp) =>
  page.getByRole("list", { name: "Tồn từng mã" }).getByRole("listitem").filter({ hasText: ten });

test.describe("Ca làm việc · #207 Tồn hàng", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(150_000);
    await datDaKhaoSat(page);
  });

  test("A mở ca đếm 2 mã → ra kệ → giao ca cho B → B đếm quầy điền sẵn; A chỉ xem", async ({
    page,
    context,
    baseURL,
  }) => {
    await datKhoang(context, baseURL);

    // ===== A mở ca, đếm 2 mã ở bước 02 =====
    await dangNhap(page, "booth@vive.vn");
    await page.getByRole("button", { name: "Bắt đầu mở ca" }).click();
    await expect(page.getByRole("heading", { name: "Mở ca" })).toBeVisible();
    await tichHetChecklist(page);
    await page
      .getByLabel("Chụp ảnh", { exact: true })
      .setInputFiles({ name: "quay.png", mimeType: "image/png", buffer: ANH_PNG });
    await expect(page.getByRole("link", { name: "Xem ảnh" })).toBeVisible();
    const buoc2 = page.getByRole("region", { name: /^02 · / });
    await buoc2.getByRole("button", { name: "Đếm quầy" }).click();
    const demMo = buoc2.locator('[data-dem-ton="quay"]');
    await demMa(page, demMo, "lopoe", /Cleansing Foam/, "4");
    await demMa(page, demMo, "lopoe amp", /Ampoule/, "2");
    await expect(buoc2.locator("[data-tien-do-phieu]")).toHaveText("Đã xác nhận 2/2");
    await page.getByLabel("Quỹ tiền mặt đầu ca").fill("500000");
    await page.getByRole("button", { name: "Hoàn tất mở ca" }).click();
    await expect(page.getByRole("status")).toContainText("Đã hoàn tất mở ca");

    // ===== A lấy ra kệ 1 Ampoule: Quầy +1, Kho −1 ngay trên màn =====
    await page.getByRole("button", { name: "← Hôm nay" }).click();
    await page.getByRole("button", { name: "Tồn hàng", exact: true }).click();
    await expect(page.locator("[data-dang-trong-ca]")).toContainText("Quầy VIVE (thử)");
    await expect(page.locator("[data-chi-doc]")).toHaveCount(0);
    const amp = dongTon(page, /Ampoule/);
    await expect(amp.locator('[data-o="quay"]')).toHaveText("2");
    await page.getByRole("button", { name: "Lấy ra kệ" }).click();
    await page.getByLabel("Gõ tên thương hiệu hoặc sản phẩm").fill("lopoe amp");
    await page.getByRole("list", { name: "Gợi ý sản phẩm" }).getByRole("button", { name: /Ampoule/ }).first().click();
    const khoi = page.getByRole("region", { name: "Khối nhập" });
    await expect(khoi.locator("[data-ton-hien-tai]")).toHaveText("Quầy: 2 · Kho: 0");
    await khoi.getByLabel("Số lượng đếm được").fill("1");
    await khoi.getByLabel(/^Ghi chú/).fill("Kho chưa kiểm kê");
    await khoi.getByRole("button", { name: "Nhập", exact: true }).click();
    await page.getByRole("dialog", { name: "Xác nhận nhập" }).getByRole("button", { name: "Xác nhận lưu" }).click();
    await expect(amp.locator('[data-o="quay"]')).toHaveText("3");
    await expect(amp.locator('[data-o="kho"]')).toHaveText("-1");

    // ===== A giao ca =====
    await page.getByRole("button", { name: "Hôm nay", exact: true }).click({ position: { x: 64, y: 20 } });
    await page.getByRole("button", { name: "Bắt đầu giao ca" }).click();
    await expect(page.getByRole("heading", { name: "Giao ca" })).toBeVisible();
    await tichHetChecklist(page);
    await page.getByRole("button", { name: "Giao ca", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Đã giao ca");

    // ===== B nhận ca, Đếm quầy: điền sẵn = số đầu ca + ra kệ =====
    await doiNguoi(page, "kho@vive.vn");
    await page.getByRole("region", { name: "Giao ca", exact: true }).getByRole("button", { name: /^Nhận ca/ }).click();
    await page.getByRole("button", { name: "Xác nhận nhận ca" }).click();
    await page.getByRole("button", { name: "← Hôm nay" }).click();
    await expect(page.locator("[data-dang-trong-ca]")).toContainText("Kho VIVE (thử)");
    await page.getByRole("button", { name: "Tồn hàng", exact: true }).click();
    await page.getByRole("button", { name: "Đếm quầy" }).click();
    const demB = page.locator('[data-dem-ton="quay"]');
    await expect(demB.locator("[data-tien-do]")).toHaveText("Đã xác nhận 0/2");
    const dongAmp = demB.locator("[data-dem-sp]").filter({ hasText: /Ampoule/ });
    // BOD 11/12: thứ tự như lần A đã nhập (Cleansing Foam trước, Ampoule sau), ô số để trống
    await expect(demB.locator("[data-dem-sp]").nth(0)).toContainText("Cleansing Foam");
    await expect(demB.locator("[data-dem-sp]").nth(1)).toContainText("Ampoule");
    await expect(dongAmp.getByRole("textbox")).toHaveValue("");
    await expect(dongAmp.getByRole("button", { name: /^Nhập / })).toBeDisabled();
    await expect(dongAmp).toContainText(/Lần trước: 2 · \d{2}:\d{2} \d{2}\/\d{2} · Quầy VIVE \(thử\)/);
    await expect(dongAmp).toContainText("+1 ra kệ");
    const dongCf = demB.locator("[data-dem-sp]").filter({ hasText: /Cleansing Foam/ });
    await expect(dongCf.getByRole("textbox")).toHaveValue("");

    // Lưu tạm: gõ số chưa bấm Nhập, thêm 1 mã, tải lại trang → vào lại vẫn còn
    await dongAmp.getByRole("textbox").fill("9");
    await demB.getByRole("button", { name: "+ Thêm sản phẩm" }).click();
    await demB.getByLabel("Gõ tên thương hiệu hoặc sản phẩm").fill("dermal avo");
    await demB.getByRole("list", { name: "Gợi ý sản phẩm" }).getByRole("button", { name: /Avocado/ }).click();
    await expect(demB.locator("[data-dem-sp]")).toHaveCount(3);
    await page.reload();
    await page.getByRole("button", { name: "Đếm quầy" }).click();
    await expect(demB.locator("[data-dem-sp]")).toHaveCount(3);
    await expect(demB.locator("[data-dem-sp]").nth(2)).toContainText("Avocado");
    await expect(dongAmp.getByRole("textbox")).toHaveValue("9");

    // Thêm mã đã có trong danh sách: nhắc sửa ở dòng đã có, không thêm dòng trùng
    await demB.getByRole("button", { name: "+ Thêm sản phẩm" }).click();
    await demB.getByLabel("Gõ tên thương hiệu hoặc sản phẩm").fill("lopoe amp");
    const goiYTrung = demB.getByRole("list", { name: "Gợi ý sản phẩm" }).getByRole("button", { name: /Ampoule/ }).first();
    await expect(goiYTrung).toContainText("Đã có trong danh sách");
    await goiYTrung.click();
    await expect(demB.locator("[data-dem-sp]")).toHaveCount(3);
    await expect(dongAmp.locator("[data-nhac-trung]")).toContainText("đang là 9");
    await expect(dongAmp.getByRole("textbox")).toBeFocused();

    // Bớt mã khỏi lần đếm này
    await demB.getByRole("button", { name: /^Bỏ .*Avocado/ }).click();
    await expect(demB.locator("[data-dem-sp]")).toHaveCount(2);
    await expect(demB.locator("[data-tien-do]")).toHaveText("Đã xác nhận 0/2");

    // Sửa 1 dòng (đếm thấy 2), dòng còn lại nhập số rồi xác nhận
    await demMa(page, demB, "", /Ampoule/, "2", false);
    await expect(dongAmp.locator("[data-nhac-trung]")).toHaveCount(0);
    await expect(dongAmp.getByRole("textbox")).toHaveValue("2");
    await expect(demB.locator("[data-tien-do]")).toHaveText("Đã xác nhận 1/2");
    await dongCf.getByRole("textbox").fill("4");
    await dongCf.getByRole("button", { name: /^Nhập / }).click();
    await page.getByRole("dialog", { name: "Xác nhận nhập" }).getByRole("button", { name: "Xác nhận lưu" }).click();
    await expect(demB.locator("[data-tien-do]")).toHaveText("Đã xác nhận 2/2");
    await expect(amp.locator('[data-o="quay"]')).toHaveText("2");
    await expect(amp).toContainText("Kho VIVE (thử)");

    // ===== A (không còn trong ca): xem được, không sửa được =====
    await doiNguoi(page, "booth@vive.vn");
    await page.getByRole("button", { name: "Tồn hàng", exact: true }).click();
    await expect(page.locator("[data-dang-trong-ca]")).toContainText("Kho VIVE (thử)");
    await expect(page.locator("[data-chi-doc]")).toHaveText("Chỉ người đang trong ca được sửa.");
    // BOD 12/12: nút Đếm quầy thành nút Xem; các việc khác ẩn
    const nhomViec = page.getByRole("group", { name: "Việc tồn hàng" });
    await expect(nhomViec.getByRole("button")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Đếm quầy", exact: true })).toHaveCount(0);
    await expect(amp.locator('[data-o="quay"]')).toHaveText("2");
    await expect(dongTon(page, /Cleansing Foam/).locator('[data-o="quay"]')).toHaveText("4");
    await nhomViec.getByRole("button", { name: "Xem đếm quầy" }).click();
    const xem = page.locator('[data-xem-dem="quay"]');
    await expect(xem.locator("[data-so-ma-xem]")).toHaveText("Đã đếm 2 mã hôm nay");
    await expect(xem.locator("[data-xem-sp]").nth(0)).toContainText("Ampoule");
    await expect(xem.locator("[data-xem-sp]").nth(0).locator("[data-so-xem]")).toHaveText("2");
    await expect(xem.locator("[data-xem-sp]").nth(0)).toContainText("Kho VIVE (thử)");
    await expect(xem.locator("[data-xem-sp]").nth(1)).toContainText("Cleansing Foam");
    await expect(xem.locator("[data-xem-sp]").nth(1).locator("[data-so-xem]")).toHaveText("4");
    // Chỉ xem: không có ô số, nút Nhập, Bỏ, Thêm sản phẩm
    await expect(xem.getByRole("textbox")).toHaveCount(0);
    await expect(xem.getByRole("button")).toHaveCount(0);
    await expect(page.locator("[data-dem-ton]")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "+ Thêm sản phẩm" })).toHaveCount(0);
    // Lối tắt mở thẳng việc: người xem vẫn chỉ thấy bảng
    await page.goto("/nhan-vien/ca?m=ra-ke");
    await expect(page.getByRole("heading", { name: "Tồn hàng" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Khối nhập" })).toHaveCount(0);
    await expect(page.getByLabel("Gõ tên thương hiệu hoặc sản phẩm")).toHaveCount(0);

    // ===== BOD 12/12: quản trị đếm lại Ampoule → B (trong ca) chỉ xem dòng đó, dòng mình đếm vẫn sửa =====
    await doiNguoi(page, "admin@vive.vn");
    await page.getByRole("button", { name: "Tồn hàng", exact: true }).click();
    await page.getByRole("button", { name: "Đếm quầy", exact: true }).click();
    const demQt = page.locator('[data-dem-ton="quay"]');
    await expect(demQt.locator("[data-chi-xem]")).toHaveCount(0);
    await demMa(page, demQt, "", /Ampoule/, "3", false);
    await expect(amp.locator('[data-o="quay"]')).toHaveText("3");

    await doiNguoi(page, "kho@vive.vn");
    await page.getByRole("button", { name: "Tồn hàng", exact: true }).click();
    await page.getByRole("button", { name: "Đếm quầy", exact: true }).click();
    const demB2 = page.locator('[data-dem-ton="quay"]');
    const ampB2 = demB2.locator("[data-dem-sp]").filter({ hasText: /Ampoule/ });
    await expect(ampB2.locator("[data-chi-xem]")).toContainText("3");
    await expect(ampB2.locator("[data-chi-xem]")).toContainText("chỉ xem");
    await expect(ampB2.getByRole("textbox")).toHaveCount(0);
    await expect(ampB2.getByRole("button")).toHaveCount(0);
    const cfB2 = demB2.locator("[data-dem-sp]").filter({ hasText: /Cleansing Foam/ });
    await expect(cfB2.getByRole("textbox")).toBeVisible();
    await expect(demB2.locator("[data-tien-do]")).toHaveText(/\/1$/);
  });

  test("BOD 12/12: Mở ca đã đếm đủ → người khác đếm lại sau → Mở ca vẫn đủ; quản trị xem được số", async ({
    page,
    context,
    baseURL,
  }) => {
    await datKhoang(context, baseURL);

    // A mở ca, đếm 2 mã, hoàn tất
    await dangNhap(page, "booth@vive.vn");
    await page.getByRole("button", { name: "Bắt đầu mở ca" }).click();
    await tichHetChecklist(page);
    await page
      .getByLabel("Chụp ảnh", { exact: true })
      .setInputFiles({ name: "quay.png", mimeType: "image/png", buffer: ANH_PNG });
    await expect(page.getByRole("link", { name: "Xem ảnh" })).toBeVisible();
    const buoc2 = page.getByRole("region", { name: /^02 · / });
    await buoc2.getByRole("button", { name: "Đếm quầy" }).click();
    const demMo = buoc2.locator('[data-dem-ton="quay"]');
    await demMa(page, demMo, "lopoe", /Cleansing Foam/, "4");
    await demMa(page, demMo, "lopoe amp", /Ampoule/, "2");
    await page.getByLabel("Quỹ tiền mặt đầu ca").fill("500000");
    await page.getByRole("button", { name: "Hoàn tất mở ca" }).click();
    await expect(page.getByRole("status")).toContainText("Đã hoàn tất mở ca");

    // Quản trị đếm lại cả 2 mã ngoài phiếu (lần đếm mới nhất không còn thuộc phiếu Mở ca)
    await doiNguoi(page, "admin@vive.vn");
    await page.getByRole("button", { name: "Tồn hàng", exact: true }).click();
    await page.getByRole("button", { name: "Đếm quầy", exact: true }).click();
    const demQt = page.locator('[data-dem-ton="quay"]');
    await demMa(page, demQt, "", /Ampoule/, "3", false);
    await demMa(page, demQt, "", /Cleansing Foam/, "5", false);

    // Quản trị mở phiếu Mở ca của A: tiến độ vẫn 2/2, xem được số A đã đếm (không phải số mới)
    await page.getByRole("button", { name: "Hôm nay", exact: true }).click({ position: { x: 64, y: 20 } });
    await page.getByRole("region", { name: "Mở ca", exact: true }).getByRole("button", { name: /^Xem phiếu mở ca/ }).click();
    await expect(page.getByRole("heading", { name: "Mở ca" })).toBeVisible();
    const b2 = page.getByRole("region", { name: /^02 · / });
    await expect(b2.locator("[data-tien-do-phieu]")).toHaveText("Đã xác nhận 2/2");
    await expect(b2.getByRole("button", { name: "Đếm quầy" })).toHaveCount(0);
    await b2.getByText("Xem số đã đếm").click();
    const xem = b2.locator("[data-xem-dem-phieu]");
    await expect(xem.locator("[data-xem-sp]")).toHaveCount(2);
    const cf = xem.locator("[data-xem-sp]").filter({ hasText: /Cleansing Foam/ });
    await expect(cf.locator("[data-so-xem]")).toHaveText("4");
    await expect(cf).toContainText("Quầy VIVE (thử)");
    await expect(xem.locator("[data-xem-sp]").filter({ hasText: /Ampoule/ }).locator("[data-so-xem]")).toHaveText("2");
    await expect(xem.getByRole("textbox")).toHaveCount(0);

    // A mở lại phiếu của mình: vẫn 2/2, ô số giữ số đã đếm trong phiếu
    await doiNguoi(page, "booth@vive.vn");
    await page.getByRole("region", { name: "Mở ca", exact: true }).getByRole("button", { name: /^Xem phiếu mở ca/ }).click();
    const b2A = page.getByRole("region", { name: /^02 · / });
    await expect(b2A.locator("[data-tien-do-phieu]")).toHaveText("Đã xác nhận 2/2");
  });
  test("BOD 17/12: Mở ca đã quá 15 phút, người lập còn trong ca vẫn sửa cả phiếu (số đếm, quỹ, checklist)", async ({
    page,
    context,
    baseURL,
  }) => {
    await datKhoang(context, baseURL);
    await dangNhap(page, "booth@vive.vn");
    await page.getByRole("button", { name: "Bắt đầu mở ca" }).click();
    await tichHetChecklist(page);
    await page
      .getByLabel("Chụp ảnh", { exact: true })
      .setInputFiles({ name: "quay.png", mimeType: "image/png", buffer: ANH_PNG });
    await expect(page.getByRole("link", { name: "Xem ảnh" })).toBeVisible();
    const buoc2 = page.getByRole("region", { name: /^02 · / });
    await buoc2.getByRole("button", { name: "Đếm quầy" }).click();
    await demMa(page, buoc2.locator('[data-dem-ton="quay"]'), "lopoe", /Cleansing Foam/, "4");
    await page.getByLabel("Quỹ tiền mặt đầu ca").fill("500000");
    await page.getByRole("button", { name: "Hoàn tất mở ca" }).click();
    await expect(page.getByRole("status")).toContainText("Đã hoàn tất mở ca");

    // 20 phút sau (đồng hồ máy): phiếu đã khoá 15 phút, A vẫn đang trong ca
    await page.clock.setFixedTime(new Date(Date.now() + 20 * 60 * 1000));
    await page.reload(); // vẫn ở phiếu Mở ca (địa chỉ giữ phiếu đang mở)
    await expect(page.getByRole("heading", { name: "Mở ca", level: 1 })).toBeVisible();
    await expect(page.locator("[data-sua-trong-ca]")).toContainText("vẫn sửa được phiếu này");
    await expect(page.getByLabel("Quỹ tiền mặt đầu ca")).toBeEnabled();
    await expect(page.getByRole("region", { name: /^01 · / }).getByRole("checkbox").first()).toBeEnabled();
    const b2 = page.getByRole("region", { name: /^02 · / });
    await b2.getByRole("button", { name: "Đếm quầy" }).click();
    const dem = b2.locator('[data-dem-ton="quay"]');
    const cf = dem.locator("[data-dem-sp]").filter({ hasText: /Cleansing Foam/ });
    await expect(cf.getByRole("textbox")).toHaveValue("4");
    await demMa(page, dem, "", /Cleansing Foam/, "6", false);
    await expect(cf.getByRole("textbox")).toHaveValue("6");
    await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(0);
  });
});
