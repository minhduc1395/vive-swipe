import { expect, test } from "@playwright/test";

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
});
