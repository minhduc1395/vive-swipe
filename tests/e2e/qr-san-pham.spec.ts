import { expect, test } from "@playwright/test";
import giaCt from "../../data/qr-gia-chuong-trinh.json";
import quaTang from "../../data/qr-qua-tang.json";

test.describe("W080 · Trang sản phẩm QR công khai /q/<ma_qr>", () => {
  test("QR để bàn (/q/thu-ngan, /q/lopoe, /q/khong-co) vẫn chuyển hướng đúng như cũ", async ({
    page,
  }) => {
    await page.goto("/q/thu-ngan");
    await expect(page).toHaveURL(/\/bat-dau\?nguon=qr-thu-ngan$/);

    await page.goto("/q/lopoe");
    await expect(page).toHaveURL(/\/bat-dau\?nguon=qr-lopoe$/);

    await page.goto("/q/khong-co");
    await expect(page).toHaveURL(/\/bat-dau$/);
  });

  test("/q/sp0001 hiện đủ khối dữ liệu ở VI và EN, không tràn ngang ở 390 và 1440", async ({
    page,
  }) => {
    for (const vp of [
      { width: 390, height: 844 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/q/sp0001?lang=vi");
      await expect(page.locator("h1")).toBeVisible();
      await expect(page.getByText("Điểm nổi bật")).toBeVisible();
      await expect(page.getByText("Cách dùng")).toBeVisible();
      await expect(page.getByText("Nguồn thông tin:")).toBeVisible();

      const overflowVi = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflowVi).toBe(false);

      await page.goto("/q/sp0001?lang=en");
      await expect(page.getByText("Key highlights")).toBeVisible();
      await expect(page.getByText("How to use")).toBeVisible();
      await expect(page.getByText("Information source:")).toBeVisible();

      const overflowEn = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflowEn).toBe(false);
    }
  });

  test("/q/sp9999 (hien_thi = false) mở được trang tạm ngừng + gợi ý cùng nhóm, không 404", async ({
    page,
  }) => {
    const res = await page.goto("/q/sp9999");
    expect(res?.status()).toBe(200);
    await expect(page.getByText("Sản phẩm tạm ngừng")).toBeVisible();
    await expect(page.getByText("Gợi ý cùng nhóm")).toBeVisible();
  });

  test("QD-SALE-018: LOPOE-CF (/q/sp0080) hiện 1 dòng giá VI và EN, không tràn ngang 360px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const ct = giaCt.san_pham["LOPOE-CF"];

    await page.goto("/q/sp0080?lang=vi");
    await expect(page.getByText(ct.chi_mua.vi)).toBeVisible();
    await expect(page.getByText("186.000đ")).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      ),
    ).toBe(false);

    await page.goto("/q/sp0080?lang=en");
    await expect(page.getByText(ct.chi_mua.en)).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      ),
    ).toBe(false);
  });

  test("QD-BOD-106: sản phẩm chỉ có tên (/q/sp9998) mở được, ẩn khối trống, không tràn ngang 360px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const res = await page.goto("/q/sp9998?lang=vi");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveText("San pham mau chi co ten");
    await expect(page.locator("main img, main video")).toHaveCount(0);
    for (const chu of [
      "Điểm nổi bật",
      "Cách dùng",
      "Thành phần chính",
      "Nguồn thông tin",
      "Chưa có ảnh",
      "cập nhật",
      "Mô tả",
      "Khuyên dùng",
      "Thông tin sản phẩm",
      "Số công bố",
    ]) {
      await expect(page.getByText(chu)).toHaveCount(0);
    }
    // W085: HSD luôn hiện "xem trên bao bì".
    await expect(page.getByText("Hạn sử dụng: xem trên bao bì")).toBeVisible();
    await expect(page.getByText(/\d[.,]\d{3}/)).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      ),
    ).toBe(false);
  });

  test("QD-SALE-016/017: quà tặng chỉ hiện khi file có dữ liệu, không tràn ngang 360px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const co = Object.keys(quaTang.san_pham).length > 0;

    // Sản phẩm không có quà: trang giữ như cũ, không có nhãn "Quà tặng".
    await page.goto("/q/sp0001?lang=vi");

    if (!co)
      await expect(page.getByText("Quà tặng", { exact: true })).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      ),
    ).toBe(false);

    // LOPOE vẫn hiện câu chương trình như cũ.
    await page.goto("/q/sp0080?lang=vi");
    await expect(
      page.getByText(giaCt.san_pham["LOPOE-CF"].chi_mua.vi),
    ).toBeVisible();
  });
});
