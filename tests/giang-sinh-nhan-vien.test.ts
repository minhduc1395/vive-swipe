import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  BAT_GIANG_SINH,
  dangMuaGiangSinh,
  loiChucGiangSinh,
  soNgayDenGiangSinh,
} from "@/app/nhan-vien/_giang-sinh/mua-le";

const GOC = path.resolve(__dirname, "..");
const doc = (tep: string) => readFileSync(path.join(GOC, tep), "utf8");

describe("Giáng sinh khu nhân viên và quản trị (BOD 13/12)", () => {
  it("chỉ bật từ 01/12 đến hết 26/12/2026 giờ Việt Nam, sau đó tự tắt", () => {
    expect(BAT_GIANG_SINH).toBe(true);
    expect(dangMuaGiangSinh(new Date("2026-11-30T23:59:59+07:00"))).toBe(false);
    expect(dangMuaGiangSinh(new Date("2026-12-01T00:00:00+07:00"))).toBe(true);
    expect(dangMuaGiangSinh(new Date("2026-12-13T06:30:00+07:00"))).toBe(true);
    expect(dangMuaGiangSinh(new Date("2026-12-26T23:59:59+07:00"))).toBe(true);
    expect(dangMuaGiangSinh(new Date("2026-12-27T00:00:00+07:00"))).toBe(false);
    expect(dangMuaGiangSinh(new Date("2027-12-20T12:00:00+07:00"))).toBe(false);
  });

  it("đếm ngày tới 25/12 theo lịch Việt Nam, không theo giờ máy chủ (UTC)", () => {
    expect(soNgayDenGiangSinh(new Date("2026-12-13T06:30:00+07:00"))).toBe(12);
    expect(soNgayDenGiangSinh(new Date("2026-12-24T23:30:00+07:00"))).toBe(1);
    // 17:30 UTC ngày 24 đã là 00:30 ngày 25 ở Việt Nam
    expect(soNgayDenGiangSinh(new Date("2026-12-24T17:30:00Z"))).toBe(0);
    expect(soNgayDenGiangSinh(new Date("2026-12-26T09:00:00+07:00"))).toBe(-1);
  });

  it("lời chúc đổi theo ngày", () => {
    expect(loiChucGiangSinh(new Date("2026-12-13T06:30:00+07:00")).chinh).toBe("Còn 12 ngày nữa là Giáng sinh");
    expect(loiChucGiangSinh(new Date("2026-12-24T10:00:00+07:00")).chinh).toBe("Mai là Giáng sinh rồi");
    expect(loiChucGiangSinh(new Date("2026-12-25T10:00:00+07:00")).chinh).toBe("Giáng sinh vui vẻ, cả nhà VIVE");
    expect(loiChucGiangSinh(new Date("2026-12-26T10:00:00+07:00")).chinh).toBe("Giáng sinh an lành, cả nhà VIVE");
  });

  it("CSS chỉ tác động bên trong .gs-khung và chỉ animate transform, opacity", () => {
    const css = doc("app/nhan-vien/_giang-sinh/giang-sinh.css").replace(/\/\*[\s\S]*?\*\//g, "");
    // Tách keyframes ra trước, phần còn lại là luật thường
    const khungHinh = [...css.matchAll(/@keyframes\s+[\w-]+\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)];
    expect(khungHinh.length).toBeGreaterThan(0);
    for (const k of khungHinh) {
      const thuocTinh = [...k[1].matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]);
      expect(thuocTinh.filter((t) => t !== "transform" && t !== "opacity")).toEqual([]);
    }
    const conLai = css.replace(/@keyframes\s+[\w-]+\s*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, "");
    const boChon = [...conLai.matchAll(/(^|\})\s*([^{}@]+)\{/g)].map((m) => m[2].trim()).filter(Boolean);
    expect(boChon.length).toBeGreaterThan(10);
    for (const b of boChon) {
      for (const mot of b.split(",")) expect(mot.trim(), `bộ chọn lọt ra ngoài: ${mot}`).toMatch(/^\.gs-/);
    }
    // Lớp tuyết không bao giờ nhận chạm, và có nhánh cho người tắt chuyển động
    expect(css).toMatch(/\.gs-tuyet\s*\{[^}]*pointer-events:\s*none/);
    expect(css).toMatch(/\.gs-nen\s*\{[^}]*pointer-events:\s*none/);
    expect(css).toMatch(/prefers-reduced-motion:\s*reduce/);
  });

  it("khu nhân viên và quản trị đều bọc KhungGiangSinh; khung là server component (không có JS ở trình duyệt)", () => {
    expect(doc("app/nhan-vien/layout.tsx")).toMatch(/<KhungGiangSinh>/);
    expect(doc("app/quan-tri/layout.tsx")).toMatch(/<KhungGiangSinh>/);
    const khung = doc("app/nhan-vien/_giang-sinh/KhungGiangSinh.tsx");
    expect(khung).not.toMatch(/["']use client["']/);
    expect(khung).not.toMatch(/<h1/);
  });
});
