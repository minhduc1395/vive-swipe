import { expect, test } from "./fixtures";

test.describe("Deck quẹt sản phẩm (W011)", () => {
  test.beforeEach(async ({ page }) => {
    // Làm sạch storage trước mỗi test
    await page.addInitScript(() => {
      localStorage.clear();
      localStorage.setItem("vive_da_khao_sat", "true");
    });
  });

  test("quẹt phải 3, trái 2, lên 1, hoàn tác 1 cho kết quả đúng ở Đã thích và Giỏ", async ({
    page,
  }) => {
    await page.goto("/quet");

    const nutThich = page.getByRole("button", { name: "Thích" });
    const nutBoQua = page.getByRole("button", { name: "Bỏ qua" });
    const nutVaoGio = page.getByRole("button", { name: "Thêm vào giỏ" });
    const nutHoanTac = page.getByRole("button", { name: "Hoàn tác" });

    await expect(nutThich).toBeVisible();

    // 1. Quẹt phải 3 lần (Thích)
    await nutThich.click();
    // W091: lần thích đầu khi chưa đăng nhập hiện lời mời (đè nút quẹt, BOD 18/12 chấp nhận); khách bấm "Để sau".
    const deSau = page.getByRole("button", { name: "Để sau" });
    await deSau.click();
    await expect(deSau).toBeHidden();
    await nutThich.click();
    await nutThich.click();

    // Kiểm tra badge Đã thích = 3 món
    const linkDaThich = page.getByRole("link", { name: "Đã thích" });
    await expect(linkDaThich.getByLabel("3 món")).toBeVisible();

    // 2. Quẹt trái 2 lần (Bỏ qua)
    await nutBoQua.click();
    await nutBoQua.click();

    // Đã thích vẫn là 3
    await expect(linkDaThich.getByLabel("3 món")).toBeVisible();

    // 3. Quẹt lên 1 lần (Thêm vào giỏ)
    await nutVaoGio.click();

    // Giỏ = 1 món
    const linkGio = page.getByRole("link", { name: "Giỏ" });
    await expect(linkGio.getByLabel("1 món")).toBeVisible();
    // Đã thích = 4 món
    await expect(linkDaThich.getByLabel("4 món")).toBeVisible();

    // 4. Hoàn tác 1 lần (gỡ bỏ bước vào giỏ vừa rồi)
    await nutHoanTac.click();

    // Kết quả sau hoàn tác: Giỏ quay lại 0, Đã thích quay lại 3
    await expect(linkGio.getByLabel("1 món")).not.toBeVisible();
    await expect(linkDaThich.getByLabel("3 món")).toBeVisible();

    // Kiểm tra lưu trữ trong localStorage
    const daThich = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("vive_da_thich") || "[]")
    );
    expect(daThich).toHaveLength(3);

    const gioHang = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("vive_gio_hang") || "[]")
    );
    expect(gioHang).toHaveLength(0);
  });

  test("mở và đóng bảng chi tiết sản phẩm", async ({ page }) => {
    await page.goto("/quet");

    // Click nút icon (i) chi tiết
    const nutChiTiet = page.getByRole("button", { name: /Xem chi tiết/ });
    await expect(nutChiTiet).toBeVisible();
    await nutChiTiet.click();

    // Dialog chi tiết hiện lên
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Còn hàng")).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Thêm vào giỏ" })).toBeVisible();

    // Đóng dialog bằng nút đóng
    const nutDong = dialog.getByLabel("Đóng chi tiết");
    await nutDong.click();
    await expect(dialog).not.toBeVisible();
  });

  test("W057: chạm vào thẻ mở chi tiết, có phần Giới thiệu, nền sau bị khóa cuộn", async ({ page }) => {
    await page.goto("/quet");
    const the = page.getByRole("article").first();
    await expect(the).toBeVisible();
    const box = (await the.boundingBox())!;
    // Chạm nhẹ giữa thẻ (không kéo)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.up();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading", { name: "Giới thiệu" })).toBeVisible();
    await expect(dialog.locator("[data-mo-ta] p")).not.toHaveText("");
    // Trang nền bị khóa cuộn khi khung chi tiết mở, mở lại khi đóng
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe("hidden");
    await dialog.getByLabel("Đóng chi tiết").click();
    await expect(dialog).not.toBeVisible();
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).not.toBe("hidden");
  });

  test("điều khiển quẹt bằng phím mũi tên", async ({ page }) => {
    await page.goto("/quet");
    await expect(page.getByRole("article")).toBeVisible();
    await page.evaluate(() => window.focus());
    await page.waitForTimeout(600);

    const linkDaThich = page.getByRole("link", { name: "Đã thích" });
    const linkGio = page.getByRole("link", { name: "Giỏ" });

    // Nhấn ArrowRight để thích
    await page.keyboard.press("ArrowRight");
    await expect(linkDaThich.getByLabel("1 món")).toBeVisible();
    await page.waitForTimeout(400);

    // Nhấn ArrowUp để vào giỏ
    await page.keyboard.press("ArrowUp");
    await expect(linkGio.getByLabel("1 món")).toBeVisible();
    await expect(linkDaThich.getByLabel("2 món")).toBeVisible();
    await page.waitForTimeout(400);

    // Nhấn z để hoàn tác
    await page.keyboard.press("z");
    await expect(linkGio.getByLabel("1 món")).not.toBeVisible();
    await expect(linkDaThich.getByLabel("1 món")).toBeVisible();
  });

  test("thanh điều hướng 5 tab nằm gọn trong viewport ở các kích thước màn hình nhỏ", async ({
    page,
  }) => {
    const viewports = [
      { width: 360, height: 640 },
      { width: 390, height: 664 },
      { width: 412, height: 839 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      await page.goto("/quet");

      const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
      await expect(nav).toBeVisible();

      const box = await nav.boundingBox();
      expect(
        box,
        `Không tìm thấy boundingBox của thanh tab ở ${vp.width}x${vp.height}`
      ).not.toBeNull();
      if (box) {
        expect(
          box.y + box.height,
          `Thanh tab bị tràn đáy màn hình ở ${vp.width}x${vp.height} (y=${box.y}, h=${box.height}, tổng=${box.y + box.height}, max=${vp.height})`
        ).toBeLessThanOrEqual(vp.height + 2);
        expect(
          box.y,
          `Thanh tab nằm ngoài viewport ở ${vp.width}x${vp.height}`
        ).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
