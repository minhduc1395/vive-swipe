import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { XoayAnhSchema, parseCauHinhLopoe3D } from "@/lib/thu-nghiem/lopoe-3d";
import { anhNhac, anhXoay, khungNhac, khungXoay, tuTheAmp } from "@/components/cuon-3d/canh";

/** #175: chuỗi 48 ảnh xoay thân ampoule (Cycles v5f) sau công tắc `xoay_anh` trong data/thu-nghiem/lopoe-3d.yaml */
describe("#175 · ảnh xoay thân ampoule", () => {
  const yaml = fs.readFileSync(path.join(process.cwd(), "data/thu-nghiem/lopoe-3d.yaml"), "utf8");
  const cfg = parseCauHinhLopoe3D(yaml);
  const pub = (p: string) => path.join(process.cwd(), "public", p);

  it("yaml (#180): BẬT, đúng thư mục và số ảnh, đủ thân mở + nắp + cổ bản v6; các công tắc khác giữ TẮT", () => {
    const X = "/thu-nghiem/lopoe-3d/xoay";
    expect(cfg.xoay_anh).toEqual({
      bat: true, thu_muc: X, so: 48, than_mo: `${X}/ampoule-than-mo.webp`, nap: `${X}/ampoule-nap.webp`, co: `${X}/ampoule-co.webp`,
      nhac: { bat: false, thu_muc: X, so: 24, nap: `${X}/ampoule-nap-nhac.webp` },
    });
    for (const f of [cfg.xoay_anh!.than_mo!, cfg.xoay_anh!.nap!, cfg.xoay_anh!.co!]) expect(fs.existsSync(pub(f)), f).toBe(true);
    expect(cfg.glb?.bat).toBe(false);
    expect(cfg.bot_nuoc?.bat).toBe(false);
  });

  it("đủ 48 ảnh trong public/, tên AAAA = góc × 10", () => {
    const { thu_muc, so } = cfg.xoay_anh!;
    expect(anhXoay(thu_muc, 0, so)).toBe("/thu-nghiem/lopoe-3d/xoay/ampoule-than-0000.webp");
    expect(anhXoay(thu_muc, 1, so)).toBe("/thu-nghiem/lopoe-3d/xoay/ampoule-than-0075.webp");
    expect(anhXoay(thu_muc, 47, so)).toBe("/thu-nghiem/lopoe-3d/xoay/ampoule-than-3525.webp");
    for (let i = 0; i < so; i++) expect(fs.existsSync(pub(anhXoay(thu_muc, i, so))), anhXoay(thu_muc, i, so)).toBe(true);
  });

  it("schema: tùy chọn, bat mặc định false, so phải là số nguyên ≥ 2", () => {
    expect(XoayAnhSchema.parse({ thu_muc: "/x", so: 48 })).toEqual({ bat: false, thu_muc: "/x", so: 48 });
    expect(() => XoayAnhSchema.parse({ bat: true, thu_muc: "", so: 48 })).toThrow();
    expect(() => XoayAnhSchema.parse({ bat: true, thu_muc: "/x", so: 1 })).toThrow();
    expect(() => XoayAnhSchema.parse({ bat: true, thu_muc: "/x", so: 4.5 })).toThrow();
    expect(() => XoayAnhSchema.parse({ bat: true, thu_muc: "/x", so: 48, than_mo: "" })).toThrow();
    // yaml không có khối xoay_anh vẫn đọc được (công tắc coi như tắt)
    expect(parseCauHinhLopoe3D(yaml.replace(/\nxoay_anh:\n(?: {2}.*\n?)+/, "\n")).xoay_anh).toBeUndefined();
  });

  it("khungXoay: k = round((ry mod 2π) / 2π × 48) mod 48", () => {
    const P = Math.PI;
    expect(khungXoay(0, 48)).toBe(0);
    expect(khungXoay(P, 48)).toBe(24);
    expect(khungXoay(P / 2, 48)).toBe(12);
    expect(khungXoay(2 * P, 48)).toBe(0);
    expect(khungXoay(4 * P, 48)).toBe(0);
    expect(khungXoay(2 * P - 0.01, 48)).toBe(0); // làm tròn lên 48 → quay về 0
    expect(khungXoay(-P / 2, 48)).toBe(36); // góc âm quy về [0, 2π)
    expect(khungXoay(-0.5, 48)).toBe(Math.round(((2 * P - 0.5) / (2 * P)) * 48) % 48);
    for (let i = 0; i < 48; i++) expect(khungXoay((i * 2 * P) / 48, 48)).toBe(i);
  });

  it("đoạn chai xoay (cảnh 0,65 → 0,72) đi qua đủ 48 khung", () => {
    const thay = new Set<number>();
    for (let p = 0.65; p <= 0.72; p += 0.0005) thay.add(khungXoay(tuTheAmp(p, false, false).ry, 48));
    expect(thay.size).toBe(48);
  });

  it("bộ rút nắp v6b (chờ BOD duyệt): công tắc nhac TẮT mặc định, đủ 24 ảnh thân + ảnh nắp trong public/", () => {
    const nh = cfg.xoay_anh!.nhac!;
    expect(nh.bat).toBe(false);
    for (let j = 1; j <= nh.so; j++) expect(fs.existsSync(pub(anhNhac(nh.thu_muc, j))), anhNhac(nh.thu_muc, j)).toBe(true);
    expect(anhNhac(nh.thu_muc, 1)).toBe("/thu-nghiem/lopoe-3d/xoay/ampoule-than-nhac-01.webp");
    expect(anhNhac(nh.thu_muc, 24)).toBe("/thu-nghiem/lopoe-3d/xoay/ampoule-than-nhac-24.webp");
    expect(fs.existsSync(pub(nh.nap))).toBe(true);
  });

  it("khungNhac: 0 khi đóng nắp, còn lại j = round(nhac × so) kẹp trong 1..so", () => {
    expect(khungNhac(0, 24)).toBe(0);
    expect(khungNhac(-0.1, 24)).toBe(0);
    expect(khungNhac(0.001, 24)).toBe(1);
    expect(khungNhac(0.5, 24)).toBe(12);
    expect(khungNhac(0.99, 24)).toBe(24);
    expect(khungNhac(1, 24)).toBe(24);
  });
});
