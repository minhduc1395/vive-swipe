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
// 14/12: mã giả, không có ảnh trong repo (dầu gội 8809722452683 đã có ảnh từ W086, làm test lấy ngẫu nhiên 6 trong 7).
const CHUA_CO_ANH = dong("RUEM-CHUA-ANH-E2E", "RUEM", "Sản phẩm RUEM chưa có ảnh");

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

/** Vị trí ngang của băng trong một dòng. */
function xBang(page: Page, id: string) {
  return page.locator(`${id} .bang`).evaluate((el) => el.getBoundingClientRect().x);
}

/** Bề rộng một nửa băng: băng lặp lại sau đúng quãng này. */
function rongNua(page: Page, id: string) {
  return page.locator(`${id} .bang`).evaluate((el) => el.getBoundingClientRect().width / 2);
}

/** Quãng băng đã đi từ `truoc` tới `sau` (dương = sang phải), tính cả lúc băng quay vòng. Kết quả trong [-nua/2, nua/2). */
function quang(truoc: number, sau: number, nua: number) {
  const d = (((sau - truoc) % nua) + nua) % nua;
  return d >= nua / 2 ? d - nua : d;
}

/** Giả lập một ngón tay trên dòng `id`: ấn xuống, di, nhả tại toạ độ ngang `x` (giữa chiều cao dòng). */
function ngonTay(page: Page, id: string, loai: "pointerdown" | "pointermove" | "pointerup", x: number) {
  return page.locator(id).evaluate(
    (khung, [loai, x]) => {
      const r = khung.getBoundingClientRect();
      khung.dispatchEvent(
        new PointerEvent(loai, {
          pointerId: 7,
          pointerType: "touch",
          isPrimary: true,
          button: 0,
          buttons: loai === "pointerup" ? 0 : 1,
          clientX: x,
          clientY: r.top + r.height / 2,
          bubbles: true,
          cancelable: true,
        })
      );
    },
    [loai, x] as const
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
    // Cùng tốc độ, không phụ thuộc số thẻ. Điện thoại (2 máy test đều < 768px): 6 giây mỗi thẻ,
    // khoảng 37px/giây (nhanh hơn 20% so với 31px/giây lúc đầu, BOD 13/12)
    expect(tren1.giay).toBe(42);
    expect(duoi1.giay).toBe(36);
    for (const d of [tren1, duoi1]) {
      const pxMoiGiay = d.rongNua[0] / d.giay;
      expect(pxMoiGiay).toBeGreaterThan(34);
      expect(pxMoiGiay).toBeLessThan(41);
    }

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

  test("13/12: điện thoại, thẻ gọn lại để thấy trọn 2 dòng trong một màn hình", async ({ page }) => {
    await coHangMoi(page);
    await page.goto("/");
    await expect(page.locator("#hang-moi")).toBeAttached({ timeout: 30000 });
    await page.locator("#hang-combo").scrollIntoViewIfNeeded();
    const so = await page.locator("#hang-combo").evaluate((khu) => {
      const the = Array.from(khu.querySelectorAll<HTMLElement>(".dong-chay a.the-combo"));
      const tren = khu.querySelector("#dong-combo .the-combo")!.getBoundingClientRect();
      const duoi = khu.querySelector("#hang-moi .the-combo")!.getBoundingClientRect();
      return {
        caoHaiDong: duoi.bottom - tren.top,
        cao: the.map((t) => t.getBoundingClientRect().height),
        rong: the.map((t) => t.getBoundingClientRect().width),
        // thẻ cắt mất nội dung (chữ dài đẩy tràn khỏi thẻ)
        tran: the.filter((t) => t.scrollHeight > t.clientHeight + 1).map((t) => t.getAttribute("aria-label")),
        anh: Array.from(khu.querySelectorAll<HTMLElement>(".dong-chay .hinh-trong img")).map((img) => {
          const r = img.getBoundingClientRect();
          const k = img.closest(".hinh-the")!.getBoundingClientRect();
          return { cao: r.height, trongKhung: r.top >= k.top - 1 && r.bottom <= k.bottom + 1 };
        }),
        soTo: Array.from(khu.querySelectorAll<HTMLElement>(".dong-chay .so-the")).map((el) => {
          const r = el.getBoundingClientRect();
          const k = el.closest(".hinh-the")!.getBoundingClientRect();
          return r.top >= k.top - 1 && r.bottom <= k.bottom + 1;
        }),
      };
    });
    // iPhone 15 Pro (Safari còn thanh công cụ): màn 659px trừ thanh trên 52px và thanh tab 64px còn 543px
    expect(so.caoHaiDong).toBeLessThanOrEqual(530);
    const manHinh = page.viewportSize()!;
    expect(so.caoHaiDong).toBeLessThanOrEqual(manHinh.height - 52 - 64);
    for (const c of so.cao) expect(Math.round(c)).toBe(256);
    // Thẻ hẹp hơn nhiều so với 76% bề ngang trước đây: thấy gần 2 thẻ mỗi dòng
    for (const r of so.rong) {
      expect(r).toBeGreaterThanOrEqual(196);
      expect(r).toBeLessThanOrEqual(232);
      expect(r).toBeLessThan(manHinh.width * 0.6);
    }
    expect(so.tran).toEqual([]);
    // Ảnh cao đúng bằng phần ảnh của thẻ: nằm gọn trong đó và vẫn to (W088: ít nhất 40% chiều cao thẻ, 256 × 0,4 = 102,4)
    expect(so.anh.length).toBeGreaterThan(10);
    for (const a of so.anh) {
      expect(a.trongKhung).toBe(true);
      expect(a.cao).toBeGreaterThanOrEqual(103);
      expect(a.cao).toBeLessThanOrEqual(150);
    }
    expect(so.soTo.length).toBeGreaterThan(0);
    for (const trong of so.soTo) expect(trong).toBe(true);
  });

  test("13/12: ấn giữ thì dòng đó đứng yên, kéo thì đi theo tay, dòng kia vẫn chạy, thả ra chạy tiếp", async ({ page }) => {
    await coHangMoi(page);
    await page.goto("/");
    await expect(page.locator("#hang-moi")).toBeAttached({ timeout: 30000 });
    await page.locator("#dong-combo").evaluate((el) => el.scrollIntoView({ block: "center" }));
    const nuaTren = await rongNua(page, "#dong-combo");
    const nuaDuoi = await rongNua(page, "#hang-moi");

    // Ấn giữ dòng trên: dòng trên đứng yên, dòng dưới vẫn trôi sang phải
    await ngonTay(page, "#dong-combo", "pointerdown", 200);
    await expect(page.locator("#dong-combo")).toHaveAttribute("data-giu", "");
    await expect(page.locator("#hang-moi")).not.toHaveAttribute("data-giu");
    await page.waitForTimeout(200);
    const tren1 = await xBang(page, "#dong-combo");
    const duoi1 = await xBang(page, "#hang-moi");
    await page.waitForTimeout(700);
    const tren2 = await xBang(page, "#dong-combo");
    const duoi2 = await xBang(page, "#hang-moi");
    expect(Math.abs(quang(tren1, tren2, nuaTren))).toBeLessThan(1);
    expect(quang(duoi1, duoi2, nuaDuoi)).toBeGreaterThan(8);

    // Kéo: 10px đầu chỉ để nhận ra là kéo (mốc tính từ x = 190), sau đó băng đi đúng theo ngón tay, cả 2 chiều
    await ngonTay(page, "#dong-combo", "pointermove", 190);
    await ngonTay(page, "#dong-combo", "pointermove", 110);
    expect(Math.abs(quang(tren2, await xBang(page, "#dong-combo"), nuaTren) - -80)).toBeLessThan(2);
    await ngonTay(page, "#dong-combo", "pointermove", 250);
    const tren3 = await xBang(page, "#dong-combo");
    expect(Math.abs(quang(tren2, tren3, nuaTren) - 60)).toBeLessThan(2);
    // Giữ yên tay thì băng đứng yên tại chỗ vừa kéo tới
    await page.waitForTimeout(400);
    expect(Math.abs(quang(tren3, await xBang(page, "#dong-combo"), nuaTren))).toBeLessThan(1);

    // Thả tay (đã đứng yên nên không trượt thêm): cú bấm theo sau bị chặn để không mở nhầm thẻ, dòng chạy tiếp sang trái
    const biChan = await page.locator("#dong-combo").evaluate((khung) => {
      const r = khung.getBoundingClientRect();
      khung.dispatchEvent(
        new PointerEvent("pointerup", {
          pointerId: 7,
          pointerType: "touch",
          isPrimary: true,
          clientX: 250,
          clientY: r.top + r.height / 2,
          bubbles: true,
          cancelable: true,
        })
      );
      const the = khung.querySelector("a.the-combo")!;
      return !the.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });
    expect(biChan).toBe(true);
    await expect(page.locator("#dong-combo")).not.toHaveAttribute("data-giu");
    const tren4 = await xBang(page, "#dong-combo");
    await page.waitForTimeout(1000);
    const daDi = quang(tren4, await xBang(page, "#dong-combo"), nuaTren);
    expect(daDi).toBeLessThan(-15);
    expect(daDi).toBeGreaterThan(-90);
    await expect(page).toHaveURL(/\/$/);

    // Dòng dưới (chạy ngược chiều): kéo sang trái 90px thì băng cũng sang trái 90px, dòng trên không bị ảnh hưởng
    await ngonTay(page, "#hang-moi", "pointerdown", 260);
    await page.waitForTimeout(200);
    const duoi3 = await xBang(page, "#hang-moi");
    const tren5 = await xBang(page, "#dong-combo");
    await ngonTay(page, "#hang-moi", "pointermove", 250);
    await ngonTay(page, "#hang-moi", "pointermove", 160);
    expect(Math.abs(quang(duoi3, await xBang(page, "#hang-moi"), nuaDuoi) - -90)).toBeLessThan(2);
    await page.waitForTimeout(500);
    expect(quang(tren5, await xBang(page, "#dong-combo"), nuaTren)).toBeLessThan(-8);
    await ngonTay(page, "#hang-moi", "pointerup", 160);
    await expect(page.locator("#hang-moi")).not.toHaveAttribute("data-giu");
    const duoi4 = await xBang(page, "#hang-moi");
    await page.waitForTimeout(1000);
    expect(quang(duoi4, await xBang(page, "#hang-moi"), nuaDuoi)).toBeGreaterThan(15);
  });

  test("13/12: kéo dòng bằng chuột thật thì băng đi theo và không mở thẻ; bấm thường vẫn mở thẻ", async ({ page }) => {
    await coHangMoi(page);
    await page.goto("/");
    await expect(page.locator("#hang-moi")).toBeAttached({ timeout: 30000 });
    await page.locator("#dong-combo").evaluate((el) => el.scrollIntoView({ block: "center" }));
    const nua = await rongNua(page, "#dong-combo");
    const hop = (await page.locator("#dong-combo").boundingBox())!;
    const y = hop.y + hop.height / 2;

    await page.mouse.move(300, y);
    await page.mouse.down();
    await page.waitForTimeout(200);
    const x1 = await xBang(page, "#dong-combo");
    // 10 bước 10px: bước đầu nhận ra là kéo (mốc tính từ x = 290), 9 bước sau băng đi theo 90px
    await page.mouse.move(200, y, { steps: 10 });
    expect(Math.abs(quang(x1, await xBang(page, "#dong-combo"), nua) - -90)).toBeLessThan(3);
    await page.waitForTimeout(250);
    await page.mouse.up();
    await page.waitForTimeout(600);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("#dong-combo")).not.toHaveAttribute("data-giu");

    // Bấm thường (không kéo) vẫn mở thẻ
    await page.locator('#dong-combo a.the-combo:not([data-ban-sao])[href*="DC-05"]').evaluate((el: HTMLElement) => el.click());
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
      // không khoá cử chỉ vuốt ngang: dòng này cuộn tay
      expect(await page.locator(id).evaluate((el) => getComputedStyle(el).touchAction)).toBe("auto");
      await expect(page.locator(`${id} a.the-combo[data-ban-sao]`).first()).toBeHidden();
      await expect(page.locator(`${id} a.the-combo:not([data-ban-sao])`).first()).toBeVisible();
    }
  });
});
