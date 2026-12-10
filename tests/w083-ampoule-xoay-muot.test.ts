import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { XoayMuotSchema, parseCauHinhLopoe3D } from "@/lib/thu-nghiem/lopoe-3d";
import { anhXoayMuot, chonCapKhungXoay, soKhungMuot } from "@/components/cuon-3d/canh";

describe("W083 · Ampoule LOPOE xoay mượt", () => {
  const yaml = fs.readFileSync(path.join(process.cwd(), "data/thu-nghiem/lopoe-3d.yaml"), "utf8");
  const cfg = parseCauHinhLopoe3D(yaml);
  const muotCfg = { gocTu: -35, gocDen: 35, buoc: 0.5 };

  it("yaml: xoay_muot BẬT mặc định (-35°..+35° bước 0,5°), giữ nguyên xoay_anh 48 ảnh", () => {
    expect(cfg.xoay_muot).toEqual({
      bat: true,
      thu_muc: "/thu-nghiem/lopoe-3d/xoay/muot",
      goc_tu: -35,
      goc_den: 35,
      buoc: 0.5,
    });
    expect(cfg.xoay_anh?.so).toBe(48);
    expect(soKhungMuot(-35, 35, 0.5)).toBe(141);
  });

  it("XoayMuotSchema kiểm tra giá trị hợp lệ", () => {
    expect(
      XoayMuotSchema.parse({ thu_muc: "/x", goc_tu: -35, goc_den: 35, buoc: 0.5 }),
    ).toMatchObject({ bat: false });
    expect(() =>
      XoayMuotSchema.parse({ thu_muc: "/x", goc_tu: 10, goc_den: 10, buoc: 0.5 }),
    ).toThrow();
    expect(() =>
      XoayMuotSchema.parse({ thu_muc: "/x", goc_tu: -35, goc_den: 35, buoc: 0 }),
    ).toThrow();
  });

  it("chonCapKhungXoay: đúng tại biên (-35°, 0°, +35°) và ở giữa 2 khung", () => {
    const rad = (deg: number) => (deg * Math.PI) / 180;

    // Biên trái -35°
    const cMin = chonCapKhungXoay(rad(-35), 48, muotCfg);
    expect(cMin).toEqual({ loai: "muot", iA: 0, iB: 1, tiLe: 0 });

    // Mặt trước 0° -> khung 70
    const cZero = chonCapKhungXoay(0, 48, muotCfg);
    expect(cZero).toEqual({ loai: "muot", iA: 70, iB: 71, tiLe: 0 });

    // Biên phải +35° -> khung 140 (không trộn vượt biên)
    const cMax = chonCapKhungXoay(rad(35), 48, muotCfg);
    expect(cMax).toEqual({ loai: "muot", iA: 140, iB: 140, tiLe: 0 });

    // Ở giữa 2 khung: +0.25° -> 70..71 tỷ lệ 0.5
    const cMid = chonCapKhungXoay(rad(0.25), 48, muotCfg);
    expect(cMid.loai).toBe("muot");
    expect(cMid.iA).toBe(70);
    expect(cMid.iB).toBe(71);
    expect(cMid.tiLe).toBeCloseTo(0.5, 6);

    // Góc âm lẻ: -0.125° -> 69..70 tỷ lệ 0.75
    const cNegMid = chonCapKhungXoay(rad(-0.125), 48, muotCfg);
    expect(cNegMid.loai).toBe("muot");
    expect(cNegMid.iA).toBe(69);
    expect(cNegMid.iB).toBe(70);
    expect(cNegMid.tiLe).toBeCloseTo(0.75, 6);

    // Ngoài khoảng [-35°, +35°] (+40°): quay về bộ 48 ảnh 360° nhưng vẫn giữ phần lẻ để trộn
    const cOut = chonCapKhungXoay(rad(40), 48, muotCfg);
    expect(cOut.loai).toBe("vong");
    expect(cOut.iA).toBe(5); // 40 / 7.5 = 5.333...
    expect(cOut.iB).toBe(6);
    expect(cOut.tiLe).toBeCloseTo(40 / 7.5 - 5, 6);
  });

  it("đủ 141 ảnh WebP trong public/ và tổng dung lượng ≤ 2,5 MB", () => {
    const xm = cfg.xoay_muot!;
    const so = soKhungMuot(xm.goc_tu, xm.goc_den, xm.buoc);
    let tongBytes = 0;
    for (let i = 0; i < so; i++) {
      const rel = anhXoayMuot(xm.thu_muc, i);
      const abs = path.join(process.cwd(), "public", rel);
      expect(fs.existsSync(abs), rel).toBe(true);
      tongBytes += fs.statSync(abs).size;
    }
    expect(tongBytes).toBeLessThanOrEqual(2.5 * 1024 * 1024);
  });
});
