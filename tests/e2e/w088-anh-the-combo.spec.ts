import { test, expect, datDaKhaoSat } from "./fixtures";
import type { Page } from "@playwright/test";

async function kiemTheCombo(page: Page, vp: { width: number; height: number }) {
  await page.setViewportSize(vp);
  await page.goto("/", { waitUntil: "load" });
  const combo = page.locator("#hang-combo");
  await expect(combo).toBeVisible({ timeout: 15_000 });
  await combo.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);

  for (const sel of ["#hang-combo", "#hang-moi"]) {
    const sec = page.locator(sel);
    if ((await sec.count()) === 0) continue;

    const ketQua = await sec.evaluate((el) => {
      const cards = [...el.querySelectorAll(".the-combo")];
      return cards
        .map((card) => {
          const imgs = [...card.querySelectorAll(".hinh-the img")];
          if (imgs.length === 0) return null;
          const cr = card.getBoundingClientRect();
          const xem = card.querySelector(".xem")?.getBoundingClientRect();
          const headerEls = [
            card.querySelector(".nhan"),
            card.querySelector(".ten"),
            card.querySelector(".gia"),
            card.querySelector(".qua"),
          ].filter(Boolean) as Element[];
          const lastHeaderBottom = headerEls.reduce(
            (m, h) => Math.max(m, h.getBoundingClientRect().bottom),
            -Infinity,
          );
          const maxImgH = imgs.reduce((m, img) => Math.max(m, img.getBoundingClientRect().height), 0);
          const maxImgBottom = imgs.reduce((m, img) => Math.max(m, img.getBoundingClientRect().bottom), -Infinity);
          const minImgTop = imgs.reduce((m, img) => Math.min(m, img.getBoundingClientRect().top), Infinity);
          return {
            ten: card.querySelector(".ten")?.textContent?.trim() ?? "",
            cardH: cr.height,
            maxImgH,
            ratio: maxImgH / cr.height,
            maxImgBottom: Math.round(maxImgBottom),
            xemTop: xem ? Math.round(xem.top) : null,
            hinhTheBottom: Math.round(card.querySelector(".hinh-the")!.getBoundingClientRect().bottom),
            chamXem: xem ? maxImgBottom > xem.top + 1 : false,
            deChu: minImgTop < lastHeaderBottom - 1,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
    });

    expect(ketQua.length, `${sel} có ít nhất 1 thẻ có ảnh`).toBeGreaterThan(0);
    for (const c of ketQua) {
      expect(c.ratio, `${sel} "${c.ten}" (${vp.width}px) cao ảnh / thẻ`).toBeGreaterThanOrEqual(0.4);
      expect(c.chamXem, `${sel} "${c.ten}" (${vp.width}px) không chạm "xem" (maxImgBottom=${c.maxImgBottom}, hinhTheBottom=${c.hinhTheBottom}, xemTop=${c.xemTop}, cardH=${Math.round(c.cardH)}, maxImgH=${Math.round(c.maxImgH)})`).toBe(false);
      expect(c.deChu, `${sel} "${c.ten}" (${vp.width}px) không đè chữ`).toBe(false);
    }
  }
}

test.describe("W088 · Ảnh sản phẩm trong thẻ combo / Hàng mới về to hơn", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(60_000);
    await datDaKhaoSat(page);
  });

  test("1440px: ảnh ≥ 40% chiều cao thẻ, không đè chữ, không chạm 'xem'", async ({ page }) => {
    await kiemTheCombo(page, { width: 1440, height: 900 });
  });

  test("390px: ảnh ≥ 40% chiều cao thẻ, không đè chữ, không chạm 'xem'", async ({ page }) => {
    await kiemTheCombo(page, { width: 390, height: 844 });
  });
});
