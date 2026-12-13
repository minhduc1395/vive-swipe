import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MUA_LE, layMuaLe } from "@/lib/mua-le";

// Giao diện mùa lễ (BOD 13/12/2026): công tắc ở lib/mua-le.ts, CSS chỉ ăn khi <html data-mua="…">.
const GOC = path.resolve(__dirname, "..");
const BAT = { ...MUA_LE, bat: true };

describe("layMuaLe", () => {
  it("tắt công tắc thì luôn là giao diện thường", () => {
    expect(layMuaLe(new Date("2026-12-24T12:00:00+07:00"), { ...MUA_LE, bat: false })).toBeNull();
  });

  it("bật công tắc: trong khoảng ngày thì trả tên mùa", () => {
    expect(layMuaLe(new Date("2026-12-13T08:00:00+07:00"), BAT)).toBe("giang-sinh");
    expect(layMuaLe(new Date("2026-12-25T00:00:00+07:00"), BAT)).toBe("giang-sinh");
    expect(layMuaLe(new Date("2027-01-03T23:59:59+07:00"), BAT)).toBe("giang-sinh");
  });

  it("bật công tắc: ngoài khoảng ngày thì tự về giao diện thường", () => {
    expect(layMuaLe(new Date("2026-11-25T12:00:00+07:00"), BAT)).toBeNull();
    expect(layMuaLe(new Date("2026-12-10T23:59:59+07:00"), BAT)).toBeNull();
    expect(layMuaLe(new Date("2027-01-04T00:00:00+07:00"), BAT)).toBeNull();
  });

  it("khoảng ngày hợp lệ (bắt đầu trước kết thúc)", () => {
    expect(Date.parse(MUA_LE.tu)).toBeLessThan(Date.parse(MUA_LE.den));
  });
});

describe("CSS mùa lễ không rò ra giao diện thường", () => {
  const AN_SAN = [".ml-tuyet", ".ml-day-thong", ".ml-no", ".ml-la"];
  const TIEN_TO = 'html[data-mua="giang-sinh"]';

  function cacBoChon(tenFile: string): string[] {
    const css = fs
      .readFileSync(path.join(GOC, "components", "mua-le", tenFile), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
    const kq: string[] = [];
    for (const m of css.matchAll(/([^{}]+)\{/g)) {
      const dau = m[1].trim();
      if (!dau || dau.startsWith("@")) continue;
      for (const phan of dau.split(/,(?![^(]*\))/)) kq.push(phan.trim());
    }
    return kq;
  }

  for (const tenFile of ["mua-le.css", "mua-le-khach.css"]) {
    it(`${tenFile}: mọi bộ chọn đều nằm dưới html[data-mua] (trừ lớp ẩn sẵn)`, () => {
      const boChon = cacBoChon(tenFile);
      expect(boChon.length).toBeGreaterThan(5);
      const lot = boChon.filter((b) => !b.startsWith(TIEN_TO) && !AN_SAN.includes(b));
      expect(lot).toEqual([]);
    });
  }

  it("mua-le-khach.css chỉ đụng khung trang khách", () => {
    const lot = cacBoChon("mua-le-khach.css").filter((b) => !b.startsWith(`${TIEN_TO} [data-vung="khach"]`));
    expect(lot).toEqual([]);
  });

  it("globals.css nạp 2 file mùa lễ và layout gắn data-mua", () => {
    const globals = fs.readFileSync(path.join(GOC, "app", "globals.css"), "utf8");
    expect(globals).toContain('@import "../components/mua-le/mua-le.css";');
    expect(globals).toContain('@import "../components/mua-le/mua-le-khach.css";');
    const layout = fs.readFileSync(path.join(GOC, "app", "layout.tsx"), "utf8");
    expect(layout).toContain("data-mua={muaLe ?? undefined}");
  });
});
