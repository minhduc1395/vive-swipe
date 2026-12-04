import fs from "node:fs";
import path from "node:path";
import { test, expect, datDaKhaoSat, caiDatMockSupabase } from "./fixtures";
import type { Browser, Page } from "@playwright/test";
import { parseCauHinhLopoe3D } from "../../lib/thu-nghiem/lopoe-3d";
import { MOC_CANH_AMP, pTuCanh } from "../../components/cuon-3d/phat-khung";

/**
 * #175 (W077): thân chai ampoule là chuỗi 48 ảnh xoay dựng sẵn (Cycles v5f) thay xoay mặt phẳng, máy tính,
 * sau công tắc `xoay_anh` (mặc định tắt) / `?xoay=1`. Ảnh 0000 dùng ngay, 47 ảnh còn lại nạp lười cùng chỗ GLB.
 * Không assert ngưỡng fps (GPU phần mềm trên CI, theo #169).
 */
const cfg = parseCauHinhLopoe3D(fs.readFileSync(path.join(process.cwd(), "data/thu-nghiem/lopoe-3d.yaml"), "utf8"));
const LA_XOAY = /\/thu-nghiem\/lopoe-3d\/xoay\//;
const AMP = cfg.khoi.find((k) => k.id === "amp-thanh-phan");
/** Tiến trình cuộn ứng với tiến trình cảnh (cảnh giữ mốc gốc, yaml nới đoạn 4 hoạt chất) */
const pCuon = (pc: number) => pTuCanh(pc, AMP?.a ?? MOC_CANH_AMP.a, AMP?.b ?? MOC_CANH_AMP.b);
type Xoay = { bat: boolean; k: number | null; daNap: number };
const docXoay = (page: Page) => page.evaluate(() => (window as unknown as { __lopoeXoay?: Xoay }).__lopoeXoay ?? null);

async function trangMayTinh(browser: Browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: "vi-VN" });
  const page = await ctx.newPage();
  await caiDatMockSupabase(page);
  return page;
}

function batRequestXoay(page: Page) {
  const ds: string[] = [];
  page.on("request", (r) => { if (LA_XOAY.test(r.url())) ds.push(r.url()); });
  return ds;
}

function batLoi(page: Page) {
  const loi: string[] = [];
  page.on("pageerror", (e) => loi.push(String(e)));
  page.on("console", (m) => {
    // bỏ lỗi mạng Supabase giả của e2e (không liên quan khối LOPOE)
    if (m.type() === "error" && !/Failed to load resource|Supabase|supabase/i.test(m.text())) loi.push(m.text());
  });
  return loi;
}

async function moTrang(page: Page, url: string) {
  await datDaKhaoSat(page);
  await page.goto(url);
  await expect(page.locator("#lopoe")).toBeAttached();
}

/** Cuộn tới tiến trình p của khối LOPOE và ghim p cho cảnh (window.__p, chỉ dùng khi kiểm thử). */
async function denP(page: Page, p: number) {
  await page.evaluate((p) => {
    const s = document.querySelector("#lopoe")!;
    const r = s.getBoundingClientRect();
    scrollTo(0, scrollY + r.top + p * (r.height - innerHeight));
    dispatchEvent(new Event("scroll"));
    (window as unknown as { __p?: number }).__p = p;
  }, p);
}

const coBanDinh = async (page: Page) => (await page.locator("#lopoe canvas").count()) > 0;

test.describe("#175 · Ampoule LOPOE: chuỗi 48 ảnh xoay sau công tắc", () => {
  test.beforeEach(() => test.setTimeout(180_000));

  test("mặc định (công tắc tắt, không ?xoay): cuộn qua cả khối không tải ảnh nào trong xoay/", async ({ browser }) => {
    const page = await trangMayTinh(browser);
    const ds = batRequestXoay(page);
    await moTrang(page, "/");
    if (await coBanDinh(page)) {
      for (const pc of [0.02, 0.45, 0.66, 0.69, 0.71, 0.97]) {
        await denP(page, pCuon(pc));
        await page.waitForTimeout(1200);
      }
      const x = await docXoay(page);
      if (x) expect(x.bat).toBe(false);
    }
    expect(ds).toEqual([]);
    await page.context().close();
  });

  test("?xoay=1 máy tính 1440: ảnh 0000 dùng ngay, 47 ảnh nạp lười, cuộn qua đoạn chai xoay thì k đổi ≥ 3 giá trị, không lỗi console", async ({ browser }) => {
    const page = await trangMayTinh(browser);
    const ds = batRequestXoay(page);
    const loi = batLoi(page);
    await moTrang(page, "/?xoay=1");
    if (!(await coBanDinh(page))) return; // không WebGL: bản tĩnh

    // Chưa cuộn tới khối: chỉ (nhiều nhất) ảnh 0000, chưa nạp 47 ảnh còn lại
    await page.waitForTimeout(5000);
    expect(ds.filter((u) => !/ampoule-than-0000\.webp/.test(u)), "ảnh xoay nạp khi chưa cuộn gần khối").toEqual([]);

    await denP(page, pCuon(0.02));
    await expect.poll(async () => (await docXoay(page))?.bat ?? false, { timeout: 60_000 }).toBe(true);
    expect(ds.some((u) => /ampoule-than-0000\.webp/.test(u))).toBe(true);
    await expect.poll(async () => (await docXoay(page))?.daNap ?? 0, { timeout: 60_000 }).toBe(cfg.xoay_anh!.so);
    expect(new Set(ds).size).toBe(cfg.xoay_anh!.so);

    // Đoạn chai xoay 1 vòng (cảnh 0,65 → 0,72): k đổi qua nhiều giá trị
    const thay = new Set<number>();
    for (let pc = 0.65; pc <= 0.72; pc += 0.005) {
      await denP(page, pCuon(pc));
      await page.waitForTimeout(120);
      const x = await docXoay(page);
      if (x?.k !== null && x?.k !== undefined) thay.add(x.k);
    }
    console.log(`#175 k khi cuộn qua đoạn xoay: ${[...thay].sort((a, b) => a - b).join(",")}`);
    expect(thay.size).toBeGreaterThanOrEqual(3);
    expect(loi).toEqual([]);
    await page.context().close();
  });

  test("điện thoại 390×844 với ?xoay=1: vẫn chuỗi khung cũ, không tải ảnh xoay", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const ds = batRequestXoay(page);
    await moTrang(page, "/?xoay=1");
    if (!(await coBanDinh(page))) return;
    for (const pc of [0.02, 0.66, 0.7, 0.97]) {
      await denP(page, pCuon(pc));
      await page.waitForTimeout(1000);
    }
    expect(ds).toEqual([]);
  });
});
