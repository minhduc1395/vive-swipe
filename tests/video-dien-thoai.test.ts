import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { hinhTaiGiay, mocDich, mocGanNhat, type KeVideo } from "@/components/cuon-3d/phat-video";
import { pTuCanh } from "@/components/cuon-3d/phat-khung";
import { docCauHinhLopoe3D } from "@/lib/thu-nghiem/lopoe-3d";

/**
 * BOD 06/12: khối LOPOE trên điện thoại chạy video ngắn theo điểm nghỉ (components/cuon-3d/phat-video.ts).
 * Kiểm phần tính toán thuần, cấu hình yaml và bộ file dựng sẵn trong public/.
 */
const cfg = docCauHinhLopoe3D(true);
const vd = cfg.video_dien_thoai!;
const cong = (f: string) => path.join(process.cwd(), "public", f);
const ke: KeVideo = JSON.parse(readFileSync(cong(vd.ke), "utf8"));

describe("điểm nghỉ theo vị trí cuộn", () => {
  it("đứng yên quanh điểm nghỉ; đi quá 0,55 bước mới sang điểm nghỉ kế", () => {
    expect(mocDich(3, 3, 9)).toBe(3);
    expect(mocDich(3, 3.5, 9)).toBe(3);
    expect(mocDich(3, 3.54, 9)).toBe(3);
    expect(mocDich(3, 3.55, 9)).toBe(4);
    expect(mocDich(3, 2.46, 9)).toBe(3);
    expect(mocDich(3, 2.45, 9)).toBe(2);
  });

  it("có vùng trễ: vừa sang điểm nghỉ kế thì không bật ngược lại ngay tại chỗ", () => {
    const s = 3.56;
    const t = mocDich(3, s, 9);
    expect(t).toBe(4);
    expect(mocDich(t, s, 9)).toBe(4);
    expect(mocDich(t, 3.5, 9)).toBe(4);
    expect(mocDich(t, 3.44, 9)).toBe(3);
  });

  it("cuộn vọt xa: đích là điểm nghỉ ứng với chỗ đang cuộn (không dồn hàng từng đoạn)", () => {
    expect(mocDich(0, 5.2, 9)).toBe(5);
    expect(mocDich(7, 1.1, 9)).toBe(1);
    expect(mocDich(0, 5.6, 9)).toBe(6);
  });

  it("kẹp ở 2 đầu, kể cả trong quãng dư sau điểm nghỉ cuối và phía trên khối", () => {
    expect(mocDich(8, 8.5, 9)).toBe(8);
    expect(mocDich(7, 30, 9)).toBe(8);
    expect(mocDich(0, -3, 9)).toBe(0);
    expect(mocDich(2, -3, 9)).toBe(0);
    expect(mocGanNhat(-1, 9)).toBe(0);
    expect(mocGanNhat(4.4, 9)).toBe(4);
    expect(mocGanNhat(4.6, 9)).toBe(5);
    expect(mocGanNhat(99, 9)).toBe(8);
  });
});

describe("hình của video theo thời gian", () => {
  it("đoạn xuôi đọc bảng từ đầu, đoạn ngược đọc từ cuối; kẹp trong bảng", () => {
    expect(hinhTaiGiay(0, 60, 76, false)).toBe(0);
    expect(hinhTaiGiay(0.5, 60, 76, false)).toBe(30);
    expect(hinhTaiGiay(9, 60, 76, false)).toBe(75);
    expect(hinhTaiGiay(0, 60, 76, true)).toBe(75);
    expect(hinhTaiGiay(0.5, 60, 76, true)).toBe(45);
    expect(hinhTaiGiay(9, 60, 76, true)).toBe(0);
  });
});

describe("cấu hình và bộ video trong public/thu-nghiem/lopoe-video", () => {
  it("công tắc video bật; phát theo đoạn (bản hỏng trên iPhone), glb, bọt nước đều tắt", () => {
    expect(vd.bat).toBe(true);
    expect(cfg.khung_dien_thoai?.doan?.bat ?? false).toBe(false);
    expect(cfg.glb?.bat ?? false).toBe(false);
    expect(cfg.bot_nuoc?.bat ?? false).toBe(false);
    expect(vd.tre).toBeGreaterThan(0.5);
  });

  it("bảng kê khớp yaml: 9 điểm nghỉ, 8 đoạn, 60 hình/giây, mỗi đoạn trong [t_min, t_max]", () => {
    expect(ke.fps).toBe(60);
    expect(ke.moc.length).toBe(vd.so_moc);
    expect(ke.moc).toEqual(cfg.khung_dien_thoai!.doan!.moc);
    expect(ke.doan.length).toBe(vd.so_moc - 1);
    for (const d of ke.doan) {
      expect(d.T).toBeGreaterThanOrEqual(vd.t_min - 0.01);
      expect(d.T).toBeLessThanOrEqual(vd.t_max + 0.01);
      expect(d.p.length).toBe(Math.round(d.T * ke.fps) + 1);
      expect(d.nhan.length).toBe(d.p.length);
      for (let j = 1; j < d.p.length; j++) expect(d.p[j]).toBeGreaterThanOrEqual(d.p[j - 1]);
    }
  });

  it("các đoạn nối liền: hình cuối đoạn này là hình đầu đoạn sau, đầu chuỗi 0, cuối chuỗi 1", () => {
    expect(ke.doan[0].p[0]).toBe(0);
    expect(ke.doan.at(-1)!.p.at(-1)).toBe(1);
    for (let c = 1; c < ke.doan.length; c++) expect(ke.doan[c].p[0]).toBe(ke.doan[c - 1].p.at(-1));
    ke.doan.forEach((d, c) => {
      expect(Math.abs(d.p[0] - ke.moc[c].p)).toBeLessThan(0.004);
      expect(Math.abs(d.p.at(-1)! - ke.moc[c + 1].p)).toBeLessThan(0.004);
    });
  });

  it("đủ file: mỗi đoạn có video tới và lui (mp4 cho máy thật, webm cho CI), mỗi điểm nghỉ có ảnh tĩnh", () => {
    let mp4 = 0;
    for (let c = 0; c < vd.so_moc - 1; c++) {
      for (const t of [`toi-${c}`, `lui-${c}`]) {
        for (const duoi of ["mp4", "webm"]) expect(existsSync(cong(`${vd.thu_muc}/${t}.${duoi}`)), `${t}.${duoi}`).toBe(true);
        mp4 += statSync(cong(`${vd.thu_muc}/${t}.mp4`)).size;
      }
    }
    for (let k = 0; k < vd.so_moc; k++) expect(existsSync(cong(`${vd.thu_muc}/moc-${k}.jpg`)), `moc-${k}.jpg`).toBe(true);
    // điện thoại tải 16 video mp4: giữ dưới 8 MB (chuỗi ảnh khung cũ ~7,9 MB)
    expect(mp4).toBeLessThan(8_000_000);
  });

  it("mỗi điểm nghỉ sau điểm đầu đứng đúng 1 khối chữ, chữ đã hiện đủ và chưa mờ", () => {
    const amp = cfg.khoi.find((k) => k.id === "amp-thanh-phan")!;
    const chu = ke.moc.map((m, k) => m.chu ?? pTuCanh(k < ke.doan.length ? ke.doan[k].p[0] : ke.doan[k - 1].p.at(-1)!, amp.a, amp.b));
    const duChu = (p: number) => cfg.khoi.filter((k, i) => p >= k.a + 0.018 - 1e-9 && (i === cfg.khoi.length - 1 || p <= k.b - 0.014 + 1e-9));
    expect(duChu(chu[0])).toHaveLength(0);
    for (let k = 1; k < chu.length; k++) expect(duChu(chu[k]).map((x) => x.id), `điểm nghỉ ${k}`).toEqual([cfg.khoi[k - 1].id]);
  });
});
