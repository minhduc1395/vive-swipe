import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { chuTaiKhung, huongVuot, khungMoc, lichDoan, mocTheoCuon, nhipDoan, viTriMoc } from "@/components/cuon-3d/phat-doan";
import { pTuCanh } from "@/components/cuon-3d/phat-khung";
import { DoanSchema, docCauHinhLopoe3D } from "@/lib/thu-nghiem/lopoe-3d";

/**
 * Phát theo đoạn trên điện thoại (BOD 06/12): mỗi lần vuốt phát 1 đoạn ngắn của chuỗi khung theo thời gian,
 * đang phát thì bỏ qua tín hiệu cuộn. File này kiểm phần tính toán thuần và các điểm nghỉ trong yaml.
 */
const cfg = docCauHinhLopoe3D(true);
const kd = cfg.khung_dien_thoai!;
const dc = kd.doan!;
const pKhung: number[] = JSON.parse(readFileSync(path.join(process.cwd(), "public", kd.nhan), "utf8")).p;
const F = khungMoc(pKhung, dc.moc);

describe("lịch phát 1 đoạn", () => {
  it("nhịp vào ra êm: 0 → 1, luôn tăng", () => {
    expect(nhipDoan(0)).toBe(0);
    expect(nhipDoan(1)).toBeCloseTo(1, 10);
    for (let u = 0.01; u <= 1; u += 0.01) expect(nhipDoan(u)).toBeGreaterThan(nhipDoan(u - 0.01));
  });

  it("đi từ khung đầu tới đúng khung cuối, không lùi, dài trong [t_min, t_max]", () => {
    for (const [f0, f1] of [[0, 3], [0, 94], [94, 183], [379, 464], [654, 798]]) {
      const l = lichDoan(f0, f1, dc);
      expect(l.khung[0]).toBe(f0);
      expect(l.khung.at(-1)).toBe(f1);
      for (let j = 1; j < l.khung.length; j++) expect(l.khung[j]).toBeGreaterThanOrEqual(l.khung[j - 1]);
      expect(l.T).toBeGreaterThanOrEqual(dc.t_min);
      expect(l.T).toBeLessThanOrEqual(dc.t_max);
      expect(l.khung.length).toBe(Math.round(l.T * dc.fps) + 1);
    }
  });

  it("thời lượng theo số khung: đoạn ngắn kẹp t_min, đoạn dài kẹp t_max", () => {
    const o = { fps: 30, toc_do: 75, t_min: 0.9, t_max: 1.6 };
    expect(lichDoan(0, 30, o).T).toBe(0.9);
    expect(lichDoan(0, 90, o).T).toBeCloseTo(1.2, 10);
    expect(lichDoan(0, 300, o).T).toBe(1.6);
  });
});

describe("nhận 1 lần vuốt", () => {
  it("đủ quãng thì đi 1 đoạn theo hướng cuộn, chưa đủ thì đứng yên", () => {
    expect(huongVuot(29, 28, 3, 9)).toBe(1);
    expect(huongVuot(-29, 28, 3, 9)).toBe(-1);
    expect(huongVuot(28, 28, 3, 9)).toBe(0);
    expect(huongVuot(-10, 28, 3, 9)).toBe(0);
  });

  it("cuộn rất xa cũng chỉ đi 1 đoạn (không nhảy cóc theo quãng cuộn)", () => {
    expect(huongVuot(5000, 28, 3, 9)).toBe(1);
    expect(huongVuot(-5000, 28, 3, 9)).toBe(-1);
  });

  it("ở 2 đầu: không còn đoạn thì để trang cuộn tiếp ra ngoài khối", () => {
    expect(huongVuot(500, 28, 8, 9)).toBe(0);
    expect(huongVuot(-500, 28, 0, 9)).toBe(0);
    expect(huongVuot(-500, 28, 8, 9)).toBe(-1);
    expect(huongVuot(500, 28, 0, 9)).toBe(1);
  });

  it("vào giữa khối (khôi phục vị trí cuộn): chọn điểm nghỉ gần nhất", () => {
    expect(mocTheoCuon(0, 9)).toBe(0);
    expect(mocTheoCuon(1, 9)).toBe(8);
    expect(mocTheoCuon(0.5, 9)).toBe(4);
    expect(mocTheoCuon(0.06, 9)).toBe(0);
    expect(mocTheoCuon(0.07, 9)).toBe(1);
    expect(mocTheoCuon(-1, 9)).toBe(0);
    expect(mocTheoCuon(2, 9)).toBe(8);
  });
});

describe("vị trí cuộn của điểm nghỉ", () => {
  it("cách đều, điểm nghỉ đầu ở đầu khối; có quãng dư sau điểm nghỉ cuối để cuộn tiếp ra khỏi khối", () => {
    expect(viTriMoc(0, 9, 8600, 0.6)).toBe(0);
    expect(viTriMoc(1, 9, 8600, 0.6)).toBeCloseTo(1000, 6);
    expect(viTriMoc(8, 9, 8600, 0.6)).toBeCloseTo(8000, 6);
    expect(viTriMoc(8, 9, 8000)).toBeCloseTo(8000, 6);
  });

  it("vị trí cuộn ↔ điểm nghỉ khớp nhau; trong quãng dư thì là điểm nghỉ cuối", () => {
    for (let k = 0; k < 9; k++) expect(mocTheoCuon(viTriMoc(k, 9, 8600, 0.6) / 8600, 9, 0.6)).toBe(k);
    expect(mocTheoCuon(0.97, 9, 0.6)).toBe(8);
    expect(mocTheoCuon(1, 9, 0.6)).toBe(8);
  });
});

describe("chữ trong lúc phát", () => {
  it("không có mốc chữ riêng: theo đúng mốc tự nhiên của khung", () => {
    expect(chuTaiKhung(0.3, [0.2, 0.4], [0.2, 0.4])).toBeCloseTo(0.3, 10);
  });

  it("có mốc chữ riêng: nắn tuyến tính, khớp ở 2 điểm nghỉ", () => {
    expect(chuTaiKhung(0.2, [0.2, 0.4], [0.2, 0.5])).toBeCloseTo(0.2, 10);
    expect(chuTaiKhung(0.4, [0.2, 0.4], [0.2, 0.5])).toBeCloseTo(0.5, 10);
    expect(chuTaiKhung(0.3, [0.2, 0.4], [0.2, 0.5])).toBeCloseTo(0.35, 10);
    expect(chuTaiKhung(0.3, [0.3, 0.3], [0.2, 0.5])).toBe(0.2);
  });
});

describe("điểm nghỉ trong data/thu-nghiem/lopoe-3d.yaml", () => {
  it("cấu hình hợp lệ, đang TẮT (hỏng trên iPhone thật, BOD 06/12); glb và bọt nước vẫn tắt (QD-BOD-083)", () => {
    expect(dc.bat).toBe(false);
    expect(cfg.glb?.bat ?? false).toBe(false);
    expect(cfg.bot_nuoc?.bat ?? false).toBe(false);
    expect(() => DoanSchema.parse({ moc: [{ p: 0 }, { p: 0.5 }, { p: 0.4 }, { p: 1 }] })).toThrow();
    expect(() => DoanSchema.parse({ moc: [{ p: 0.1 }, { p: 1 }] })).toThrow();
    expect(() => DoanSchema.parse({ moc: [{ p: 0 }, { p: 0.9 }] })).toThrow();
  });

  it("khung điểm nghỉ: đầu là khung 0, cuối là khung cuối, tăng dần", () => {
    expect(pKhung.length).toBe(kd.so);
    expect(F[0]).toBe(0);
    expect(F.at(-1)).toBe(kd.so - 1);
    for (let k = 1; k < F.length; k++) expect(F[k]).toBeGreaterThan(F[k - 1]);
  });

  it("mỗi đoạn dài 0,9–1,6 giây, cả khối đi hết trong ~8–13 giây vuốt", () => {
    let tong = 0;
    for (let c = 0; c < F.length - 1; c++) {
      const l = lichDoan(F[c], F[c + 1], dc);
      expect(l.T).toBeGreaterThanOrEqual(0.9);
      expect(l.T).toBeLessThanOrEqual(1.6);
      tong += l.T;
    }
    expect(tong).toBeGreaterThan(8);
    expect(tong).toBeLessThan(13);
  });

  it("chỉ tải khung có trong lịch phát: dưới một nửa chuỗi", () => {
    const can = new Set<number>(F);
    for (let c = 0; c < F.length - 1; c++) lichDoan(F[c], F[c + 1], dc).khung.forEach((i) => can.add(i));
    expect(can.size).toBeLessThan(kd.so / 2);
  });

  it("điểm nghỉ đầu là đoạn mở đầu; mỗi điểm nghỉ sau đứng đúng 1 khối chữ, chữ đã hiện đủ và chưa mờ", () => {
    const amp = cfg.khoi.find((k) => k.id === "amp-thanh-phan")!;
    const chu = dc.moc.map((m, k) => m.chu ?? pTuCanh(pKhung[F[k]], amp.a, amp.b));
    // khoảng chữ hiện đủ của 1 khối: từ a + 0,018 (chữ chạy xong) tới b − 0,014 (bắt đầu mờ); khối cuối không mờ
    const duChu = (p: number) => cfg.khoi.filter((k, i) => p >= k.a + 0.018 - 1e-9 && (i === cfg.khoi.length - 1 || p <= k.b - 0.014 + 1e-9));
    expect(chu[0]).toBe(0);
    expect(duChu(chu[0])).toHaveLength(0);
    expect(dc.moc.length).toBe(cfg.khoi.length + 1);
    for (let k = 1; k < chu.length; k++) {
      const co = duChu(chu[k]);
      expect(co.map((x) => x.id), `điểm nghỉ ${k} (chữ ${chu[k].toFixed(3)})`).toEqual([cfg.khoi[k - 1].id]);
    }
  });
});
