import fs from "node:fs";
import path from "node:path";
import { test, expect, datDaKhaoSat } from "./fixtures";
import type { Page } from "@playwright/test";
import { parseCauHinhLopoe3D } from "../../lib/thu-nghiem/lopoe-3d";
import { viTriMoc } from "../../components/cuon-3d/phat-doan";

/**
 * BOD 06/12: khối LOPOE trên điện thoại phát theo ĐOẠN. Mỗi lần vuốt phát đúng 1 đoạn ngắn của chuỗi khung theo thời gian;
 * đang phát thì bỏ qua tín hiệu cuộn; phát xong, trang đứng thì vị trí cuộn được đưa về đúng chỗ của điểm nghỉ.
 * 06/12 02:30: hỏng trên iPhone thật nên công tắc TẮT mặc định; các bài dưới chạy với `/?doan=1`.
 * Trạng thái đọc từ window.__lopoeDoan (component ghi mỗi lần vẽ). `/?doan=0` chạy cách cũ (hình bám vị trí cuộn).
 */
const cfg = parseCauHinhLopoe3D(fs.readFileSync(path.join(process.cwd(), "data/thu-nghiem/lopoe-3d.yaml"), "utf8"));
const dc = cfg.khung_dien_thoai!.doan!;
const SO_MOC = dc.moc.length;

type Doan = { bat: boolean; san: boolean; k: number; so: number; dang: { tu: number; den: number } | null; vu: boolean; khung: number; moc: number[] };
const docDoan = (page: Page) => page.evaluate(() => (window as unknown as { __lopoeDoan?: Doan }).__lopoeDoan ?? null);
/** Vị trí cuộn so với đầu khối và quãng cuộn mà khối dính kín màn hình. */
const docCuon = (page: Page) =>
  page.evaluate(() => {
    const r = document.querySelector("#lopoe")!.getBoundingClientRect();
    return { trong: -r.top, quang: r.height - innerHeight };
  });
const doMo = (page: Page, chon: string) => page.locator(`#lopoe ${chon}`).evaluate((el) => Number(getComputedStyle(el).opacity));

async function moKhoi(page: Page, url = "/?doan=1") {
  await page.setViewportSize({ width: 390, height: 844 });
  await datDaKhaoSat(page);
  await page.goto(url);
  await expect(page.locator("#lopoe")).toBeAttached();
  // khối chọn xong chế độ (video / chuỗi khung / 3D) thì chiều cao khối mới chốt: chờ rồi mới cuộn theo tỉ lệ
  await expect(page.locator("#lopoe")).not.toHaveAttribute("data-che-do", "cho");
  await page.evaluate(() => document.querySelector("#lopoe")!.scrollIntoView({ behavior: "instant" }));
}
/** Chờ khối sẵn sàng nhận lần vuốt kế ở điểm nghỉ k (đã phát xong, trang đã đứng, vị trí cuộn đã về chỗ). */
async function choNghi(page: Page, k: number) {
  await expect.poll(async () => { const d = await docDoan(page); return d && d.san && !d.dang && d.vu ? d.k : -1; }, { timeout: 20_000 }).toBe(k);
}
/** Chờ khung i được vẽ (máy chậm: khung điểm nghỉ có thể giải mã xong sau khi đoạn đã phát hết). */
const choKhung = (page: Page, i: number) => expect.poll(async () => (await docDoan(page))?.khung ?? -1, { timeout: 20_000 }).toBe(i);
const cuonThem = (page: Page, dy: number) => page.evaluate((dy) => scrollBy({ top: dy, behavior: "instant" }), dy);

test.describe("Khối LOPOE điện thoại: phát theo đoạn (BOD 06/12)", () => {
  test("mỗi lần cuộn phát đúng 1 đoạn; cuộn thêm lúc đang phát bị bỏ qua; chữ hiện đủ ở điểm nghỉ; cuộn ngược lùi 1 đoạn", async ({ page }) => {
    const loi: string[] = [];
    page.on("pageerror", (e) => loi.push(String(e)));
    await moKhoi(page);
    await choNghi(page, 0);
    const d0 = (await docDoan(page))!;
    expect(d0.so).toBe(SO_MOC);
    await choKhung(page, 0);
    expect(await doMo(page, "[data-mo-dau]")).toBeGreaterThan(0.95);

    // 1 lần cuộn: đoạn 0 → 1 chạy; cuộn mạnh thêm trong lúc đang phát không làm nhảy cóc sang đoạn 2
    await cuonThem(page, 300);
    await expect.poll(async () => (await docDoan(page))?.dang ?? null, { timeout: 5_000 }).toEqual({ tu: 0, den: 1 });
    await cuonThem(page, 900);
    await cuonThem(page, 900);
    await choNghi(page, 1);
    const d1 = (await docDoan(page))!;
    await choKhung(page, d1.moc[1]);
    // vị trí cuộn đã về đúng chỗ của điểm nghỉ 1
    const c1 = await docCuon(page);
    expect(Math.abs(c1.trong - viTriMoc(1, SO_MOC, c1.quang, dc.du_cuoi))).toBeLessThanOrEqual(3);
    // chữ của điểm nghỉ 1 hiện đủ, đoạn mở đầu đã ẩn
    expect(await doMo(page, `[data-khoi="${cfg.khoi[0].id}"]`)).toBeGreaterThan(0.95);
    expect(await doMo(page, "[data-mo-dau]")).toBeLessThan(0.05);

    // lần cuộn kế: đúng 1 đoạn nữa
    await cuonThem(page, 200);
    await choNghi(page, 2);
    await choKhung(page, d1.moc[2]);
    expect(await doMo(page, `[data-khoi="${cfg.khoi[1].id}"]`)).toBeGreaterThan(0.95);
    expect(await doMo(page, `[data-khoi="${cfg.khoi[0].id}"]`)).toBeLessThan(0.05);

    // chưa đủ quãng (dưới ngưỡng) thì đứng yên
    await cuonThem(page, Math.max(1, dc.nguong - 10));
    await page.waitForTimeout(500);
    await choNghi(page, 2);

    // cuộn ngược: lùi đúng 1 đoạn
    await cuonThem(page, -200);
    await expect.poll(async () => (await docDoan(page))?.dang ?? null, { timeout: 5_000 }).toEqual({ tu: 2, den: 1 });
    await choNghi(page, 1);
    await choKhung(page, d1.moc[1]);
    expect(loi).toEqual([]);
  });

  test("vuốt bằng ngón tay (Chromium): mỗi lần vuốt đi đúng 1 điểm nghỉ dù vuốt ngắn hay dài", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "cần CDP để giả lập vuốt cảm ứng");
    await moKhoi(page);
    await choNghi(page, 0);
    const cdp = await page.context().newCDPSession(page);
    // kéo ngón tay dy px (dương = cuộn xuống) rồi nhấc; Input.synthesizeScrollGesture kiểu touch không cuộn được ở chế độ không giao diện
    const vuot = async (dy: number, buoc = 15) => {
      const y0 = dy > 0 ? 650 : 250, n = Math.ceil(Math.abs(dy) / buoc);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 195, y: y0 }] });
      for (let i = 1; i <= n; i++) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 195, y: y0 - (dy * i) / n }] });
        await page.waitForTimeout(16);
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    await vuot(180);
    await choNghi(page, 1);
    await vuot(520, 40);
    await choNghi(page, 2);
    await vuot(-300);
    await choNghi(page, 1);
    // sau mỗi lần vuốt, vị trí cuộn về đúng chỗ của điểm nghỉ (vuốt dài, ngắn không dồn lệch)
    const c = await docCuon(page);
    expect(Math.abs(c.trong - viTriMoc(1, SO_MOC, c.quang, dc.du_cuoi))).toBeLessThanOrEqual(3);
  });

  test("từ phía dưới cuộn ngược lên: đứng ở hình kết với nút Xem combo; cuộn tiếp xuống thì ra khỏi khối, không bị kéo ngược", async ({ page }) => {
    await moKhoi(page);
    await choNghi(page, 0);
    // nhảy xuống hẳn dưới khối rồi quay lại mép dưới khối
    await page.evaluate(() => { const r = document.querySelector("#lopoe")!.getBoundingClientRect(); scrollTo({ top: scrollY + r.bottom + 200, behavior: "instant" }); });
    await page.waitForTimeout(300);
    await page.evaluate(() => { const r = document.querySelector("#lopoe")!.getBoundingClientRect(); scrollTo({ top: scrollY + r.bottom - innerHeight - 40, behavior: "instant" }); });
    await choNghi(page, SO_MOC - 1);
    const d = (await docDoan(page))!;
    await choKhung(page, d.moc[SO_MOC - 1]);
    const ket = cfg.khoi[cfg.khoi.length - 1];
    expect(await doMo(page, `[data-khoi="${ket.id}"]`)).toBeGreaterThan(0.95);
    await expect(page.locator(`#lopoe [data-khoi="${ket.id}"] a`).first()).toBeVisible();
    // đang ở quãng dư sau điểm nghỉ cuối: trang đứng thì KHÔNG bị kéo ngược về điểm nghỉ (khách cuộn tiếp ra khỏi khối bình thường)
    const y = await page.evaluate(() => scrollY);
    await page.waitForTimeout(600);
    expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThanOrEqual(2);
    await cuonThem(page, 30);
    await page.waitForTimeout(400);
    expect((await docDoan(page))!.k).toBe(SO_MOC - 1);
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(y + 20);
  });

  test("mặc định (công tắc tắt): hình bám vị trí cuộn như cũ", async ({ page }) => {
    await moKhoi(page, "/");
    await page.waitForTimeout(900);
    expect(await docDoan(page)).toBeNull();
  });

  test("/?doan=0: tắt phát theo đoạn, hình bám vị trí cuộn như cũ, không tự đổi vị trí cuộn", async ({ page }) => {
    await moKhoi(page, "/?doan=0");
    await page.evaluate(() => { const r = document.querySelector("#lopoe")!.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + 0.37 * (r.height - innerHeight), behavior: "instant" }); });
    const y = await page.evaluate(() => scrollY);
    await page.waitForTimeout(900);
    expect(await docDoan(page)).toBeNull();
    expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThanOrEqual(1);
  });
});
