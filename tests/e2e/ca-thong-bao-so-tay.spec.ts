import { expect, test } from "./fixtures";
import type { BrowserContext, Page } from "@playwright/test";

async function datKhoang(context: BrowserContext, baseURL: string | undefined) {
  const khoang = `tbst-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await context.addCookies([
    {
      name: "vive_ca_dev_khoang",
      value: khoang,
      url: baseURL ?? "http://localhost:3000",
    },
  ]);
}

async function dangNhap(page: Page, email: string) {
  await page.goto("/nhan-vien/ca");
  await page.locator("input#staff-email").fill(email);
  await page.locator("input#staff-password").fill("1234");
  await page.getByRole("button", { name: "Đăng nhập quầy" }).click();
  await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
}

async function dangXuat(page: Page) {
  const nut = page.getByRole("button", { name: "Đăng xuất" });
  if (await nut.isVisible()) {
    await nut.click();
  } else {
    await page.getByRole("button", { name: "Thêm", exact: true }).click();
    await page.getByRole("dialog", { name: "Menu thêm Ca làm việc" }).getByRole("button", { name: "Đăng xuất" }).click();
  }
  await expect(page.getByRole("heading", { name: "Quầy nhân viên VIVE" })).toBeVisible();
}

async function moTab(page: Page, ten: "Hôm nay" | "Thông báo" | "Tồn hàng" | "Lịch trực" | "Sổ tay") {
  const tren = page.getByRole("navigation", { name: "Khu nhân viên" });
  // BOD 12/12: Thông báo là tab trên cùng; tab con của Ca chỉ hiện khi ở Ca làm việc
  if (ten === "Thông báo") {
    await tren.getByRole("link", { name: /^Thông báo/ }).click();
    return;
  }
  const caDesktop = page.getByRole("navigation", { name: "Điều hướng Ca làm việc" });
  const caDuoi = page.getByRole("navigation", { name: "Thanh dưới Ca làm việc" });
  if (!(await caDesktop.isVisible()) && !(await caDuoi.isVisible())) {
    await tren.getByRole("link", { name: "Ca làm việc" }).click();
    await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
    // Vào Ca làm việc là đã ở Hôm nay; không bấm lại nút ở thanh dưới (badge dev của Next che góc trái)
    if (ten === "Hôm nay") return;
  }
  if (ten === "Lịch trực" || ten === "Sổ tay") {
    const nutChinh = caDesktop.getByRole("button", { name: ten, exact: true });
    if (await nutChinh.isVisible()) {
      await nutChinh.click();
      return;
    }
    await page.getByRole("button", { name: "Thêm", exact: true }).click();
    await page
      .getByRole("dialog", { name: "Menu thêm Ca làm việc" })
      .getByRole("button", { name: ten, exact: true })
      .click();
    return;
  }
  const nav = (await caDesktop.isVisible()) ? caDesktop : caDuoi;
  await nav.getByRole("button", { name: new RegExp(`^${ten}`) }).click();
}

test.describe("W081 · Tab chính, Bảng thông báo, Sổ tay", () => {
  test("quản trị đăng thông báo ghim -> staff thấy ở Hôm nay + Thông báo, mở đọc hết chấm đỏ; staff đọc Sổ tay & điều hướng Back đúng tab", async ({
    page,
    context,
    baseURL,
  }) => {
    await datKhoang(context, baseURL);

    // 1. Quản trị đăng thông báo ghim
    await dangNhap(page, "admin@vive.vn");
    await expect(page.getByRole("region", { name: "Lối tắt" })).toHaveCount(0);

    await moTab(page, "Thông báo");
    await expect(page.getByRole("heading", { name: "Bảng thông báo" })).toBeVisible();
    await page.getByRole("button", { name: "Đăng thông báo" }).click();
    await page.getByLabel("Tiêu đề", { exact: true }).fill("Sự kiện LOPOE cuối tuần");
    await page.getByLabel("Loại").selectOption("su_kien");
    await page.getByLabel(/Nội dung/).fill("- Chuẩn bị **mẫu thử**.\n<script>alert(1)</script>");
    await page.getByLabel("Ghim lên đầu bảng").check();
    await page.getByRole("button", { name: "Lưu thông báo" }).click();
    await expect(page.getByText("Sự kiện LOPOE cuối tuần")).toBeVisible();

    // 2. Staff đăng nhập thấy thông báo ghim ở Hôm nay + chấm đỏ chưa đọc
    await dangXuat(page);
    await dangNhap(page, "booth@vive.vn");
    await expect(page.getByRole("region", { name: "Thông báo mới" })).toContainText(
      "Sự kiện LOPOE cuối tuần",
    );

    // Mở Thông báo -> bấm mở bài -> hết chấm chưa đọc
    await moTab(page, "Thông báo");
    await expect(page.getByRole("heading", { name: "Bảng thông báo" })).toBeVisible();
    await page.getByRole("button", { name: /Sự kiện LOPOE cuối tuần/ }).click();
    await expect(page.getByText("mẫu thử")).toBeVisible();
    await expect(page.locator('[aria-label="Chưa đọc"]')).toHaveCount(0);

    // 3. Mở Sổ tay -> tìm không dấu & đọc 1 bài
    await moTab(page, "Sổ tay");
    await expect(page.getByRole("heading", { name: "Sổ tay nhân viên" })).toBeVisible();
    await page.getByPlaceholder(/Tìm theo từ khóa/).fill("hoa don do");
    await page.getByRole("button", { name: /Quy định hóa đơn đỏ/ }).click();
    await expect(page.getByText(/thông tin công ty/i)).toBeVisible();

    // 4. Back trình duyệt quay về tab trước (Hôm nay của Ca), Back lần nữa về Thông báo
    await page.goBack();
    await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("heading", { name: "Bảng thông báo" })).toBeVisible();
    await moTab(page, "Hôm nay");

    // 5. Nếu trên mobile (< 768px): kiểm tấm Thêm mở và đóng bằng Esc
    const nutThem = page.getByRole("button", { name: "Thêm" });
    if (await nutThem.isVisible()) {
      await nutThem.click();
      await expect(page.getByRole("dialog", { name: "Menu thêm Ca làm việc" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog", { name: "Menu thêm Ca làm việc" })).toHaveCount(0);
    }

    // Kiểm tra không tràn ngang
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
  });
  test("quản trị soạn bằng thanh công cụ (đậm, gạch chân, màu) có xem trước; đổi nhãn Quan trọng, ghim ngay trên bảng -> staff thấy nhãn", async ({
    page,
    context,
    baseURL,
  }) => {
    await datKhoang(context, baseURL);
    await dangNhap(page, "admin@vive.vn");
    await moTab(page, "Thông báo");
    await page.getByRole("button", { name: "Đăng thông báo" }).click();
    await page.getByLabel("Tiêu đề", { exact: true }).fill("Kiểm kho cuối ngày");

    const o = page.getByLabel(/Nội dung/);
    await o.fill("Gấp");
    const chonHet = () =>
      o.evaluate((el) => {
        const t = el as HTMLTextAreaElement;
        t.setSelectionRange(0, t.value.length);
      });
    const thanh = page.getByRole("toolbar", { name: "Định dạng nội dung" });
    await chonHet();
    await thanh.getByRole("button", { name: "In đậm" }).click();
    await expect(o).toHaveValue("**Gấp**");
    await thanh.getByRole("button", { name: "Gạch chân" }).click();
    await expect(o).toHaveValue("**++Gấp++**");
    await chonHet();
    await thanh.getByRole("button", { name: "Màu chữ" }).click();
    await thanh.getByRole("button", { name: "Đỏ" }).click();
    await expect(o).toHaveValue("[**++Gấp++**]{do}");

    const xemTruoc = page.getByTestId("xem-truoc-thong-bao");
    await expect(xemTruoc.locator("span strong u")).toHaveText("Gấp");
    await expect(xemTruoc).not.toContainText("**");

    await page.getByRole("button", { name: "Lưu thông báo" }).click();
    const bai = page.getByRole("listitem").filter({ hasText: "Kiểm kho cuối ngày" });
    await expect(bai.locator('[data-nhan="moi"]')).toHaveText("Mới");

    await bai.getByLabel("Đổi nhãn: Kiểm kho cuối ngày").selectOption("quan_trong");
    await expect(bai.locator('[data-nhan="quan_trong"]')).toHaveText("Quan trọng");
    await bai.getByRole("button", { name: "Ghim lên đầu" }).click();
    await expect(bai.getByRole("button", { name: "Bỏ ghim" })).toBeVisible();

    await dangXuat(page);
    await dangNhap(page, "booth@vive.vn");
    await moTab(page, "Thông báo");
    const baiNv = page.getByRole("listitem").filter({ hasText: "Kiểm kho cuối ngày" });
    await expect(baiNv.locator('[data-nhan="quan_trong"]')).toHaveText("Quan trọng");
    await expect(baiNv.getByText("Ghim", { exact: true })).toBeVisible();
    await expect(baiNv.getByRole("button", { name: "Ghim lên đầu" })).toHaveCount(0);
    await expect(baiNv.getByRole("button", { name: "Bỏ ghim" })).toHaveCount(0);
  });
});
