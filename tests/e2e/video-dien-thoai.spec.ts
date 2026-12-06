import fs from "node:fs";
import path from "node:path";
import { test, expect, datDaKhaoSat } from "./fixtures";
import type { Page } from "@playwright/test";
import { parseCauHinhLopoe3D } from "../../lib/thu-nghiem/lopoe-3d";

/**
 * BOD 06/12: khối LOPOE trên điện thoại phát VIDEO ngắn giữa các điểm nghỉ (thay chuỗi khung WebP bị giật trên iPhone).
 * Trang cuộn tự nhiên, code không đổi vị trí cuộn và không nghe cảm ứng để cuộn. Vị trí cuộn chọn điểm nghỉ (có độ trễ);
 * sang điểm nghỉ liền kề thì phát 1 video ngắn, nhảy xa hoặc máy không phát được video thì chuyển mờ giữa 2 ảnh tĩnh.
 * Trạng thái đọc từ window.__lopoeVideo (component ghi mỗi lần vẽ). `/?video=0` chạy chuỗi khung cũ.
 */
const cfg = parseCauHinhLopoe3D(fs.readFileSync(path.join(process.cwd(), "data/thu-nghiem/lopoe-3d.yaml"), "utf8"));
const vd = cfg.video_dien_thoai!;
const SO_MOC = vd.so_moc;

type Video = {
  bat: boolean; san: boolean; c: number; so: number; dang: { tu: number; den: number; kieu: "video" | "mo" } | null;
  dinhDang: "mp4" | "webm" | null; daTai: number; loiPhat: number; tatVideo: boolean; moKhoa: number;
};
const docVideo = (page: Page) => page.evaluate(() => (window as unknown as { __lopoeVideo?: Video }).__lopoeVideo ?? null);
const doMo = (page: Page, chon: string) => page.locator(`#lopoe ${chon}`).evaluate((el) => Number(getComputedStyle(el).opacity));
const anhNen = (page: Page) => page.locator("#lopoe [data-video-nen]").evaluate((el) => (el.getAttribute("src") ?? "").split("/").pop());

async function moKhoi(page: Page, url = "/") {
  await page.setViewportSize({ width: 390, height: 844 });
  await datDaKhaoSat(page);
  await page.goto(url);
  await expect(page.locator("#lopoe")).toBeAttached();
  // khối chọn xong chế độ (video / chuỗi khung / 3D) thì chiều cao khối mới chốt: chờ rồi mới cuộn theo tỉ lệ
  await expect(page.locator("#lopoe")).not.toHaveAttribute("data-che-do", "cho");
  await page.evaluate(() => document.querySelector("#lopoe")!.scrollIntoView({ behavior: "instant" }));
}
/** Cuộn tới bước s của khối (s = 3 là đúng chỗ của điểm nghỉ 3; s = 3,6 là quá nửa đường sang điểm nghỉ 4). */
const toiBuoc = (page: Page, s: number) =>
  page.evaluate(
    ({ s, n, du }) => {
      const r = document.querySelector("#lopoe")!.getBoundingClientRect();
      scrollTo({ top: scrollY + r.top + (s / (n - 1 + du)) * (r.height - innerHeight), behavior: "instant" });
    },
    { s, n: SO_MOC, du: vd.du_cuoi },
  );
/** Chờ khối đứng yên ở điểm nghỉ k (đã chuyển xong). */
async function choNghi(page: Page, k: number) {
  await expect.poll(async () => { const d = await docVideo(page); return d && d.san && !d.dang ? d.c : -1; }, { timeout: 25_000 }).toBe(k);
}
/** Chờ tải xong các đoạn video (máy phát được video); máy không phát được thì không tải gì. */
async function choTaiVideo(page: Page) {
  const d = (await docVideo(page))!;
  if (!d.dinhDang) return false;
  await expect.poll(async () => (await docVideo(page))!.daTai, { timeout: 45_000 }).toBe((SO_MOC - 1) * 2);
  return true;
}

test.describe("Khối LOPOE điện thoại: video ngắn giữa các điểm nghỉ (BOD 06/12)", () => {
  test("cuộn qua nửa đường thì sang đúng 1 điểm nghỉ; trang không bị đổi vị trí cuộn; chữ hiện đủ; cuộn ngược thì lùi", async ({ page, browserName }) => {
    const loi: string[] = [];
    page.on("pageerror", (e) => loi.push(String(e)));
    await moKhoi(page);
    await expect(page.locator("#lopoe")).toHaveAttribute("data-che-do", "video");
    await choNghi(page, 0);
    expect((await docVideo(page))!.so).toBe(SO_MOC);
    await expect.poll(() => doMo(page, "[data-video-nen]"), { timeout: 10_000 }).toBeGreaterThan(0.95);
    expect(await anhNen(page)).toBe("moc-0.jpg");
    expect(await doMo(page, "[data-mo-dau]")).toBeGreaterThan(0.95);
    const coVideo = await choTaiVideo(page);

    // chưa qua nửa đường: đứng yên
    await toiBuoc(page, 0.4);
    await page.waitForTimeout(500);
    await choNghi(page, 0);

    // qua nửa đường: sang điểm nghỉ 1 (Chromium: bằng video)
    await toiBuoc(page, 0.6);
    await expect.poll(async () => { const d = await docVideo(page); return d!.dang ? `${d!.dang.tu}>${d!.dang.den}` : `nghi ${d!.c}`; }, { timeout: 5_000 }).toMatch(/^(0>1|nghi 1)$/);
    if (coVideo && browserName === "chromium") {
      const d = (await docVideo(page))!;
      if (d.dang) expect(d.dang.kieu).toBe("video");
    }
    const y = await page.evaluate(() => scrollY);
    await choNghi(page, 1);
    // trang không tự cuộn: vị trí cuộn vẫn đúng chỗ khách để
    expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThanOrEqual(1);
    await expect.poll(() => doMo(page, "[data-video-nen]"), { timeout: 5_000 }).toBeGreaterThan(0.95);
    expect(await anhNen(page)).toBe("moc-1.jpg");
    expect(await doMo(page, `[data-khoi="${cfg.khoi[0].id}"]`)).toBeGreaterThan(0.95);
    expect(await doMo(page, "[data-mo-dau]")).toBeLessThan(0.05);

    // có độ trễ: đứng ở 1, cuộn tới 1,5 chưa đi; tới 1,6 mới sang 2
    await toiBuoc(page, 1.5);
    await page.waitForTimeout(500);
    await choNghi(page, 1);
    await toiBuoc(page, 1.6);
    await choNghi(page, 2);
    expect(await doMo(page, `[data-khoi="${cfg.khoi[1].id}"]`)).toBeGreaterThan(0.95);
    expect(await doMo(page, `[data-khoi="${cfg.khoi[0].id}"]`)).toBeLessThan(0.05);

    // cuộn ngược: lùi về 1
    await toiBuoc(page, 1.2);
    await choNghi(page, 1);
    expect(await anhNen(page)).toBe("moc-1.jpg");
    expect(await doMo(page, `[data-khoi="${cfg.khoi[0].id}"]`)).toBeGreaterThan(0.95);
    expect(loi).toEqual([]);
  });

  test("cuộn vọt qua nhiều điểm nghỉ: chuyển mờ thẳng tới điểm nghỉ đích, không phát lần lượt từng đoạn", async ({ page }) => {
    await moKhoi(page);
    await choNghi(page, 0);
    await toiBuoc(page, 4.1);
    await expect.poll(async () => { const d = await docVideo(page); return d!.dang ? `${d!.dang.tu}>${d!.dang.den} ${d!.dang.kieu}` : `nghi ${d!.c}`; }, { timeout: 5_000 }).toMatch(/^(0>4 mo|nghi 4)$/);
    await choNghi(page, 4);
    expect(await anhNen(page)).toBe("moc-4.jpg");
    expect(await doMo(page, `[data-khoi="${cfg.khoi[3].id}"]`)).toBeGreaterThan(0.95);
  });

  test("video bị chặn (iPhone ở Chế độ nguồn điện thấp): vẫn sang điểm nghỉ bằng chuyển mờ; khách chạm vào trang thì phát video lại", async ({ page, browserName }) => {
    await page.addInitScript(() => {
      const goc = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
        return (window as unknown as { __choPhat?: boolean }).__choPhat ? goc.call(this) : Promise.reject(new DOMException("chan", "NotAllowedError"));
      };
    });
    await moKhoi(page);
    await choNghi(page, 0);
    const coVideo = await choTaiVideo(page);
    await toiBuoc(page, 0.7);
    await choNghi(page, 1);
    expect(await anhNen(page)).toBe("moc-1.jpg");
    expect(await doMo(page, `[data-khoi="${cfg.khoi[0].id}"]`)).toBeGreaterThan(0.95);
    await toiBuoc(page, 1.7);
    await choNghi(page, 2);
    if (!coVideo) return;
    const d = (await docVideo(page))!;
    expect(d.loiPhat).toBe(2);
    expect(d.tatVideo).toBe(true);
    // video tắt rồi thì không thử nữa: sang điểm nghỉ kế không tính thêm lỗi
    await toiBuoc(page, 2.7);
    await choNghi(page, 3);
    expect((await docVideo(page))!.loiPhat).toBe(2);

    if (browserName !== "chromium") return;
    // khách chạm vào trang: phát được → bật video lại
    await page.evaluate(() => { (window as unknown as { __choPhat?: boolean }).__choPhat = true; });
    await page.locator("#lopoe").dispatchEvent("click");
    await expect.poll(async () => (await docVideo(page))!.tatVideo, { timeout: 10_000 }).toBe(false);
    await toiBuoc(page, 3.7);
    await expect.poll(async () => { const v = await docVideo(page); return v!.dang ? `${v!.dang.tu}>${v!.dang.den} ${v!.dang.kieu}` : `nghi ${v!.c}`; }, { timeout: 5_000 }).toMatch(/^(3>4 video|nghi 4)$/);
    await choNghi(page, 4);
  });

  test("cuối khối: đứng ở hình kết với nút Xem combo; cuộn tiếp thì ra khỏi khối bình thường", async ({ page }) => {
    await moKhoi(page);
    await choNghi(page, 0);
    await toiBuoc(page, SO_MOC - 1 + vd.du_cuoi / 2);
    await choNghi(page, SO_MOC - 1);
    const ket = cfg.khoi[cfg.khoi.length - 1];
    expect(await anhNen(page)).toBe(`moc-${SO_MOC - 1}.jpg`);
    expect(await doMo(page, `[data-khoi="${ket.id}"]`)).toBeGreaterThan(0.95);
    await expect(page.locator(`#lopoe [data-khoi="${ket.id}"] a`).first()).toBeVisible();
    const y = await page.evaluate(() => scrollY);
    await page.evaluate(() => scrollBy({ top: 900, behavior: "instant" }));
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(y + 800);
    expect((await docVideo(page))!.c).toBe(SO_MOC - 1);
  });

  test("ra khỏi khối rồi quay lại giữa khối: đứng thẳng ở điểm nghỉ ứng với chỗ đang cuộn", async ({ page }) => {
    await moKhoi(page);
    await choNghi(page, 0);
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForTimeout(400);
    await toiBuoc(page, 5.1);
    await choNghi(page, 5);
    expect(await anhNen(page)).toBe("moc-5.jpg");
    expect(await doMo(page, `[data-khoi="${cfg.khoi[4].id}"]`)).toBeGreaterThan(0.95);
  });

  test("/?video=0: tắt video, chạy chuỗi khung cũ (hình bám vị trí cuộn)", async ({ page }) => {
    await moKhoi(page, "/?video=0");
    await expect(page.locator("#lopoe")).not.toHaveAttribute("data-che-do", "cho");
    await expect(page.locator("#lopoe")).not.toHaveAttribute("data-che-do", "video");
    await page.waitForTimeout(600);
    expect(await docVideo(page)).toBeNull();
    await expect(page.locator("#lopoe video")).toHaveCount(0);
  });

  test("màn hình rộng (máy tính): không dùng video điện thoại", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await datDaKhaoSat(page);
    await page.goto("/");
    await expect(page.locator("#lopoe")).not.toHaveAttribute("data-che-do", "cho");
    await expect(page.locator("#lopoe")).not.toHaveAttribute("data-che-do", "video");
    await expect(page.locator("#lopoe video")).toHaveCount(0);
  });
});
