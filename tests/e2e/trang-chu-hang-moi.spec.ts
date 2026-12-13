import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { SAN_PHAM } from "../../lib/data";

/**
 * 12/12: "Hàng mới về" trên trang chủ: sản phẩm RUEM/JEEARA đọc từ bảng san_pham,
 * chỉ hiện sản phẩm có ảnh, tối đa 6 thẻ, thứ tự ngẫu nhiên mỗi lần tải trang.
 * 13/12: không còn là khối riêng. Là dòng thứ hai của khu combo (#hang-combo), không tiêu đề,
 * 2 dòng tự chạy ngang ngược chiều nhau, lặp vô hạn (mỗi thẻ có bản sao mang data-ban-sao).
 */
const mau = SAN_PHAM[0];
const dong = (id: string, thuongHieu: string, ten: string) => ({
  ...mau,
  id,
  barcode: null,
  thuong_hieu: thuongHieu,
  ten_goc: ten,
  ten_hien_thi: ten,
  ten_en: null,
  anh: null,
  hien_thi: true,
  con_hang: "true",
});
const CO_ANH = [
  dong("RUEM-TONER-110", "RUEM", "Nước cân bằng RUEM"),
  dong("RUEM-LOTION-300", "RUEM", "Sữa dưỡng thể RUEM"),
  dong("RUEM-TXA-50", "RUEM", "Tinh chất RUEM"),
  dong("RUEM-SUN-50", "RUEM", "Kem chống nắng RUEM"),
  dong("JEEARA-SERUM-50", "JEEARA", "Tinh chất JEEARA"),
  dong("JEEARA-FOAM-120", "JEEARA", "Sữa rửa mặt JEEARA"),
];
const CHUA_CO_ANH = dong("8809722452683", "RUEM", "Dầu gội RUEM");

/** Bảng san_pham có thêm hàng mới nhập. Đăng ký sau mock chung (fixtures) nên được ưu tiên. */
async function coHangMoi(page: Page) {
  await page.route(
    (url) => url.hostname === "supabase.e2e.test" && url.pathname.endsWith("/rest/v1/san_pham"),
    (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([...SAN_PHAM, ...CO_ANH, CHUA_CO_ANH]),
      })
  );
}

/** Số đo một dòng chạy: hoạt ảnh của băng và bề rộng khung, băng, từng nửa. */
function doDong(page: Page, id: string) {
  return page.locator(id).evaluate((khung: HTMLElement) => {
    const bang = khung.querySelector<HTMLElement>(".bang")!;
    const nua = Array.from(bang.querySelectorAll<HTMLElement>(":scope > .nua"));
    const kieu = getComputedStyle(bang);
    return {
      ten: kieu.animationName,
      huong: kieu.animationDirection,
      lap: kieu.animationIterationCount,
      nhip: kieu.animationTimingFunction,
      giay: parseFloat(kieu.animationDuration),
      x: bang.getBoundingClientRect().x,
      rongKhung: khung.clientWidth,
      rongBang: bang.getBoundingClientRect().width,
      rongNua: nua.map((n) => n.getBoundingClientRect().width),
    };
  });
}

test.describe("Trang chủ · Hàng mới về", () => {
  test.beforeEach(async () => {
    test.setTimeout(120000);
  });

  test("hiện 6 sản phẩm có ảnh, ẩn sản phẩm chưa có ảnh, thẻ mở chi tiết sản phẩm", async ({ page }) => {
    await coHangMoi(page);
    await page.goto("/");
    const dong = page.locator("#hang-moi");
    await expect(dong).toBeAttached({ timeout: 30000 });
    const the = dong.locator("a.the-combo:not([data-ban-sao])");
    await expect(the).toHaveCount(6);
    const ma = await the.evaluateAll((els) => els.map((e) => e.getAttribute("data-san-pham")));
    expect([...ma].sort()).toEqual(CO_ANH.map((s) => s.id).sort());
    await expect(dong.locator(`a[data-san-pham="${CHUA_CO_ANH.id}"]`)).toHaveCount(0);
    for (const href of await the.evaluateAll((els) => els.map((e) => e.getAttribute("href")))) {
      expect(href).toMatch(/^\/danh-muc\?sp=/);
    }
  });

  test("bảng san_pham chưa có hàng mới nhập thì không hiện dòng hàng mới", async ({ page }) => {
    // mock chung trả dữ liệu tĩnh (chưa có RUEM/JEEARA)
    await page.goto("/");
    await expect(page.locator("#hang-combo")).toBeAttached({ timeout: 30000 });
    await page.waitForLoadState("networkidle");
    await expect(page.locator("#hang-moi")).toHaveCount(0);
    await expect(page.locator("#hang-combo .dong-chay")).toHaveCount(1);
  });

  test("13/12: khu combo là một khối, một tiêu đề, 2 dòng không ngăn cách", async ({ page }) => {
    await coHangMoi(page);
    await page.goto("/");
    const khu = page.locator("#hang-combo");
    await expect(khu.locator("#hang-moi")).toBeAttached({ timeout: 30000 });
    // Một tiêu đề cho cả khu, không còn tiêu đề "Hàng mới về." và mũi tên trượt
    await expect(khu.getByRole("heading", { level: 2 })).toHaveCount(1);
    await expect(khu.getByRole("heading", { level: 2 })).toHaveText("Thêm combo.");
    await expect(page.getByRole("heading", { name: "Hàng mới về." })).toHaveCount(0);
    await expect(khu.locator("button.mui")).toHaveCount(0);
    // Hai nút cũ của 2 khối vẫn còn, nằm chung đầu khu
    await expect(khu.locator('.dieu-khien a[href="/deal"]')).toHaveCount(1);
    await expect(khu.locator('.dieu-khien a[href="/danh-muc"]')).toHaveCount(1);
    // Đúng 2 dòng, dòng combo ngay trên dòng hàng mới, cách nhau đúng khe 12px
    await expect(khu.locator(".dong-chay")).toHaveCount(2);
    await khu.scrollIntoViewIfNeeded();
    const khe = await khu.evaluate((el) => {
      const tren = el.querySelector("#dong-combo .the-combo")!.getBoundingClientRect();
      const duoi = el.querySelector("#hang-moi .the-combo")!.getBoundingClientRect();
      return duoi.top - tren.bottom;
    });
    expect(Math.round(khe)).toBe(12);
  });

  test("13/12: 2 dòng chạy đều, ngược chiều nhau, lặp vô hạn và nối liền mạch", async ({ page }) => {
    await coHangMoi(page);
    await page.goto("/");
    await expect(page.locator("#hang-moi")).toBeAttached({ timeout: 30000 });
    await page.locator("#hang-combo").scrollIntoViewIfNeeded();

    const tren1 = await doDong(page, "#dong-combo");
    const duoi1 = await doDong(page, "#hang-moi");
    for (const d of [tren1, duoi1]) {
      expect(d.ten).toBe("tc-chay");
      expect(d.lap).toBe("infinite");
      expect(d.nhip).toBe("linear");
      // Nối liền mạch: băng gồm đúng 2 nửa bằng nhau (kéo -50% là về đúng hình ban đầu), mỗi nửa kín bề ngang khung
      expect(d.rongNua).toHaveLength(2);
      expect(Math.abs(d.rongNua[0] - d.rongNua[1])).toBeLessThan(0.5);
      expect(Math.abs(d.rongBang - 2 * d.rongNua[0])).toBeLessThan(1);
      expect(d.rongNua[0]).toBeGreaterThanOrEqual(d.rongKhung);
    }
    expect(tren1.huong).toBe("normal");
    expect(duoi1.huong).toBe("reverse");
    // Chậm và cùng tốc độ: 10 giây mỗi thẻ
    expect(tren1.giay).toBe(70);
    expect(duoi1.giay).toBe(60);

    // Đang chạy thật: dòng trên trôi sang trái, dòng dưới trôi sang phải
    await page.waitForTimeout(1200);
    const tren2 = await doDong(page, "#dong-combo");
    const duoi2 = await doDong(page, "#hang-moi");
    expect(tren2.x).toBeLessThan(tren1.x - 5);
    expect(duoi2.x).toBeGreaterThan(duoi1.x + 5);

    // Bản sao: ẩn với trình đọc màn hình, không nhận Tab, vẫn bấm được
    const banSao = page.locator("#dong-combo a.the-combo[data-ban-sao]");
    await expect(banSao).toHaveCount(7);
    for (const [hidden, tab] of await banSao.evaluateAll((els) =>
      els.map((e) => [e.getAttribute("aria-hidden"), e.getAttribute("tabindex")])
    )) {
      expect(hidden).toBe("true");
      expect(tab).toBe("-1");
    }
    await page.locator('#dong-combo a.the-combo[data-ban-sao][href*="DC-05"]').evaluate((el: HTMLElement) => el.click());
    await expect(page).toHaveURL(/\/deal\?id=DC-05/, { timeout: 15000 });
  });

  test("13/12: giảm chuyển động thì 2 dòng đứng yên, bỏ bản sao, cuộn tay được", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await coHangMoi(page);
    await page.goto("/");
    await expect(page.locator("#hang-moi")).toBeAttached({ timeout: 30000 });
    await page.locator("#hang-combo").scrollIntoViewIfNeeded();
    for (const id of ["#dong-combo", "#hang-moi"]) {
      expect((await doDong(page, id)).ten).toBe("none");
      expect(await page.locator(id).evaluate((el) => getComputedStyle(el).overflowX)).toBe("auto");
      await expect(page.locator(`${id} a.the-combo[data-ban-sao]`).first()).toBeHidden();
      await expect(page.locator(`${id} a.the-combo:not([data-ban-sao])`).first()).toBeVisible();
    }
  });
});
