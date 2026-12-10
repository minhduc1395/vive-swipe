import { test, expect, datDaKhaoSat } from "./fixtures";
import type { Browser, Page } from "@playwright/test";

const docXoay = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as {
      __lopoeXoay?: {
        bat: boolean;
        k: number | null;
        so: number;
        daNap: number;
        soMuot: number;
        daNapMuot: number;
        loaiXoay: "muot" | "vong" | null;
        kA: number;
        kB: number;
        tiLe: number;
      };
    }).__lopoeXoay ?? null,
  );

async function trangMayTinh(browser: Browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await datDaKhaoSat(page);
  return page;
}

async function denP(page: Page, p: number) {
  await page.evaluate((v) => {
    const s = document.querySelector("#lopoe");
    if (!s) return;
    const r = s.getBoundingClientRect();
    scrollTo(0, scrollY + r.top + v * (r.height - innerHeight));
    dispatchEvent(new Event("scroll"));
  }, p);
}

test.describe("W083 · Ampoule LOPOE xoay mượt", () => {
  test.beforeEach(() => test.setTimeout(180_000));

  test("máy tính 1440px: nạp đủ 141 khung mượt, cuộn chậm qua đoạn công dụng có nhiều bước + tỷ lệ trộn lẻ", async ({ browser }) => {
    const page = await trangMayTinh(browser);
    await page.goto("/?fps=1", { waitUntil: "load" });
    await page.waitForSelector("#lopoe");
    if ((await page.locator("#lopoe canvas").count()) === 0) {
      await page.context().close();
      return;
    }

    await denP(page, 0.02);
    await expect.poll(async () => (await docXoay(page))?.daNapMuot ?? 0, { timeout: 60_000 }).toBe(141);
    await expect.poll(async () => (await docXoay(page))?.daNap ?? 0, { timeout: 60_000 }).toBe(48);

    const kSet = new Set<number>();
    let coTiLeLe = false;
    for (let p = 0.425; p <= 0.50; p += 0.0018) {
      await denP(page, p);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await page.waitForTimeout(60);
      const x = await docXoay(page);
      if (x && x.loaiXoay === "muot") {
        kSet.add(x.kA);
        if (x.tiLe > 0.01 && x.tiLe < 0.99) coTiLeLe = true;
      }
    }
    expect(kSet.size).toBeGreaterThanOrEqual(30);
    expect(coTiLeLe).toBe(true);
    await expect(page.locator("[data-fps]").or(page.getByText(/FPS/i)).first()).toBeVisible();
    await page.context().close();
  });

  test("?xoay=0 tắt cả xoay_anh và xoay_muot; reduced-motion về bản tĩnh", async ({ browser }) => {
    const reqs: string[] = [];
    const page = await trangMayTinh(browser);
    page.on("request", (req) => {
      if (req.url().includes("/thu-nghiem/lopoe-3d/xoay/")) reqs.push(req.url());
    });
    await page.goto("/?xoay=0", { waitUntil: "load" });
    await denP(page, 0.46);
    await page.waitForTimeout(800);
    expect(reqs).toEqual([]);
    await page.context().close();

    const ctxTinh = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
    });
    const pageTinh = await ctxTinh.newPage();
    await datDaKhaoSat(pageTinh);
    await pageTinh.goto("/", { waitUntil: "load" });
    await pageTinh.waitForSelector("#lopoe");
    await expect(pageTinh.locator("#lopoe canvas")).toHaveCount(0);
    await ctxTinh.close();
  });
});
