import fs from "node:fs";
import path from "node:path";
import { test, expect, datDaKhaoSat, caiDatMockSupabase } from "./fixtures";
import type { Browser, Page } from "@playwright/test";
import { parseCauHinhLopoe3D } from "../../lib/thu-nghiem/lopoe-3d";
import { MOC_CANH_AMP, pTuCanh } from "../../components/cuon-3d/phat-khung";

/**
 * #175 (W077): thân chai ampoule là chuỗi 48 ảnh xoay dựng sẵn thay xoay mặt phẳng, máy tính. Ảnh 0000 dùng ngay, 47 ảnh còn lại nạp lười cùng chỗ GLB.
 * #180 (BOD 05/12): bộ ảnh v6, công tắc `xoay_anh` BẬT mặc định (`?xoay=0` tắt); nắp nhấc thì thân đổi sang ảnh mở nắp (không thấy 2 ống);
 * tuýp sữa rửa mặt, kem không xoay tấm ảnh quanh trục Y.
 * Không assert ngưỡng fps (GPU phần mềm trên CI, theo #169).
 */
const cfg = parseCauHinhLopoe3D(fs.readFileSync(path.join(process.cwd(), "data/thu-nghiem/lopoe-3d.yaml"), "utf8"));
const LA_XOAY = /\/thu-nghiem\/lopoe-3d\/xoay\//;
const AMP = cfg.khoi.find((k) => k.id === "amp-thanh-phan");
/** Tiến trình cuộn ứng với tiến trình cảnh (cảnh giữ mốc gốc, yaml nới đoạn 4 hoạt chất) */
const pCuon = (pc: number) => pTuCanh(pc, AMP?.a ?? MOC_CANH_AMP.a, AMP?.b ?? MOC_CANH_AMP.b);
type Xoay = { bat: boolean; k: number | null; daNap: number; mo: boolean; nhac: number; daNapNhac: number; ry: { srm: number; amp: number; kem: number } };
/** #180: ngoài 48 khung còn thân mở nắp, nắp, cổ chai bản v6 (nạp cùng lúc khung 0000) */
const NAP_NGAY = /ampoule-(than-0000|than-mo|nap|co)\.webp/;
const THAN_MO = /ampoule-than-mo\.webp/;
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
  // khối chọn xong chế độ (video / chuỗi khung / 3D) thì chiều cao khối mới chốt: chờ rồi mới cuộn theo tỉ lệ
  await expect(page.locator("#lopoe")).not.toHaveAttribute("data-che-do", "cho");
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

test.describe("#175 #180 · Ampoule LOPOE: chuỗi 48 ảnh xoay", () => {
  test.beforeEach(() => test.setTimeout(180_000));

  test("?xoay=0 (tắt để so bản cũ): cuộn qua cả khối không tải ảnh nào trong xoay/", async ({ browser }) => {
    const page = await trangMayTinh(browser);
    const ds = batRequestXoay(page);
    await moTrang(page, "/?xoay=0");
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

  test("mặc định máy tính 1440: ảnh 0000 dùng ngay, 47 ảnh nạp lười, chai xoay thì k đổi ≥ 3 giá trị, không nhấc nắp nhỏ giọt (BOD 06/12), 2 tuýp không xoay phẳng, không lỗi console", async ({ browser }) => {
    const page = await trangMayTinh(browser);
    const ds = batRequestXoay(page);
    const loi = batLoi(page);
    await moTrang(page, "/");
    if (!(await coBanDinh(page))) return; // không WebGL: bản tĩnh

    // Chưa cuộn tới khối: chỉ (nhiều nhất) ảnh 0000, chưa nạp 47 ảnh còn lại
    await page.waitForTimeout(5000);
    expect(ds.filter((u) => !NAP_NGAY.test(u)), "ảnh xoay nạp khi chưa cuộn gần khối").toEqual([]);

    await denP(page, pCuon(0.02));
    await expect.poll(async () => (await docXoay(page))?.bat ?? false, { timeout: 60_000 }).toBe(true);
    expect(ds.some((u) => /ampoule-than-0000\.webp/.test(u))).toBe(true);
    await expect.poll(async () => (await docXoay(page))?.daNap ?? 0, { timeout: 60_000 }).toBe(cfg.xoay_anh!.so);
    expect(new Set(ds.filter((u) => /ampoule-than-\d{4}\.webp/.test(u))).size).toBe(cfg.xoay_anh!.so);
    for (const f of [cfg.xoay_anh!.nap!, cfg.xoay_anh!.co!]) expect(ds.some((u) => u.endsWith(f)), f).toBe(true);

    // #180: 2 tuýp còn là ảnh phẳng thì không xoay tấm ảnh quanh trục Y (trước đây bị kẹp ±0,32 rad: nhãn bóp, mép xiên)
    for (const pc of [0.11, 0.15, 0.33]) {
      await denP(page, pCuon(pc));
      await page.waitForTimeout(400);
      const x = await docXoay(page);
      expect(x?.ry.srm, `ry tuýp sữa rửa mặt tại ${pc}`).toBe(0);
      expect(x?.ry.kem, `ry tuýp kem tại ${pc}`).toBe(0);
      expect(x?.ry.amp, `ry chai ampoule tại ${pc}`).toBe(0);
    }

    // BOD 06/12 (bỏ nhấc nắp, nhỏ giọt): qua cảnh 0,42 → 0,5 chai đóng nắp xoay chậm qua mặt trước; thân không đổi sang ảnh mở nắp,
    // không tải ảnh mở nắp
    const thayCongDung = new Set<number>();
    for (let pc = 0.425; pc <= 0.5; pc += 0.0075) {
      await denP(page, pCuon(pc));
      await page.waitForTimeout(150);
      const x = await docXoay(page);
      expect(x?.mo, `thân mở nắp tại ${pc.toFixed(3)}`).toBe(false);
      expect(x?.nhac, `bước rút nắp tại ${pc.toFixed(3)}`).toBe(0);
      if (x?.k !== null && x?.k !== undefined) thayCongDung.add(x.k);
    }
    console.log(`BOD 06/12 k khi cuộn qua đoạn công dụng: ${[...thayCongDung].join(",")}`);
    expect(thayCongDung.size).toBeGreaterThanOrEqual(4);
    expect(ds.filter((u) => THAN_MO.test(u)), "ảnh thân mở nắp không còn dùng").toEqual([]);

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

  test("?nho-giot=1 (kịch bản cũ, để xem lại): nắp nhấc thì thân là ảnh mở nắp, nắp đóng thì quay lại chuỗi khung", async ({ browser }) => {
    const page = await trangMayTinh(browser);
    const ds = batRequestXoay(page);
    await moTrang(page, "/?nho-giot=1");
    if (!(await coBanDinh(page))) return;
    await denP(page, pCuon(0.02));
    await expect.poll(async () => (await docXoay(page))?.daNap ?? 0, { timeout: 60_000 }).toBe(cfg.xoay_anh!.so);
    expect(ds.some((u) => u.endsWith(cfg.xoay_anh!.than_mo!))).toBe(true);
    // #180: nắp đang nhấc (cảnh 0,43 → 0,525) thì thân là ảnh mở nắp; nắp đóng thì quay lại chuỗi khung
    await denP(page, pCuon(0.47));
    await expect.poll(async () => (await docXoay(page))?.mo ?? false, { timeout: 10_000 }).toBe(true);
    expect((await docXoay(page))?.k).toBe(0);
    await denP(page, pCuon(0.56));
    await expect.poll(async () => (await docXoay(page))?.mo ?? true, { timeout: 10_000 }).toBe(false);
    await page.context().close();
  });

  test("?nho-giot=1&nhac=1 (bộ rút nắp v6b, không dùng nữa từ BOD 06/12): nắp nhấc thì thân đi theo 24 bước, nắp đóng thì về chuỗi khung; mặc định không tải ảnh rút nắp", async ({ browser }) => {
    const nh = cfg.xoay_anh!.nhac!;
    const LA_NHAC = /ampoule-(than-nhac-\d{2}|nap-nhac)\.webp/;
    // Công tắc nhac tắt (chỉ ?nho-giot=1): cuộn qua đoạn nhấc nắp không tải ảnh rút nắp nào, thân dùng ảnh mở nắp như cũ
    const p0 = await trangMayTinh(browser);
    const ds0 = batRequestXoay(p0);
    await moTrang(p0, "/?nho-giot=1");
    if (await coBanDinh(p0)) {
      await denP(p0, pCuon(0.02));
      await expect.poll(async () => (await docXoay(p0))?.daNap ?? 0, { timeout: 60_000 }).toBe(cfg.xoay_anh!.so);
      await denP(p0, pCuon(0.47));
      await expect.poll(async () => (await docXoay(p0))?.mo ?? false, { timeout: 10_000 }).toBe(true);
      expect((await docXoay(p0))?.nhac).toBe(0);
    }
    expect(ds0.filter((u) => LA_NHAC.test(u))).toEqual([]);
    await p0.context().close();

    const page = await trangMayTinh(browser);
    const ds = batRequestXoay(page);
    const loi = batLoi(page);
    await moTrang(page, "/?nho-giot=1&nhac=1");
    if (!(await coBanDinh(page))) return;
    await denP(page, pCuon(0.02));
    await expect.poll(async () => (await docXoay(page))?.daNapNhac ?? 0, { timeout: 60_000 }).toBe(nh.so);
    expect(new Set(ds.filter((u) => /ampoule-than-nhac-\d{2}\.webp/.test(u))).size).toBe(nh.so);
    expect(ds.some((u) => u.endsWith(nh.nap))).toBe(true);
    // Nhấc hết (cảnh 0,455 → 0,5): bước cuối, thân không còn là ảnh mở nắp cũ
    await denP(page, pCuon(0.47));
    await expect.poll(async () => (await docXoay(page))?.nhac ?? 0, { timeout: 10_000 }).toBe(nh.so);
    expect((await docXoay(page))?.mo).toBe(false);
    // Đang nhấc (cảnh 0,43 → 0,455): bước ở giữa
    const thay = new Set<number>();
    for (let pc = 0.431; pc < 0.455; pc += 0.003) {
      await denP(page, pCuon(pc));
      await page.waitForTimeout(150);
      thay.add((await docXoay(page))?.nhac ?? 0);
    }
    expect([...thay].filter((j) => j > 0 && j < nh.so).length).toBeGreaterThanOrEqual(3);
    // Nắp đóng lại: về chuỗi khung xoay
    await denP(page, pCuon(0.56));
    await expect.poll(async () => (await docXoay(page))?.nhac ?? -1, { timeout: 10_000 }).toBe(0);
    expect(loi).toEqual([]);
    await page.context().close();
  });

  test("điện thoại 390×844: chạy chuỗi khung chụp sẵn, không tải ảnh xoay", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const ds = batRequestXoay(page);
    await moTrang(page, "/");
    if (!(await coBanDinh(page))) return;
    for (const pc of [0.02, 0.66, 0.7, 0.97]) {
      await denP(page, pCuon(pc));
      await page.waitForTimeout(1000);
    }
    expect(ds).toEqual([]);
  });
});
