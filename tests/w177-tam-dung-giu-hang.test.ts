import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseGiuHangYaml } from "@/lib/data/parse";
import type { CauHinhGiuHang } from "@/lib/data/types";
import { CAU_HINH_GIU_HANG, dangTamDungGiuHang } from "@/lib/giu-hang/tam-dung";
import { xuLyTaoGiuHang } from "@/lib/giu-hang/tao-giu-hang";
import { demSoDonDangGiuTheoSdt } from "@/lib/giu-hang/kho-giu-hang";

/**
 * #177 (BOD 04/12): booth đóng 30/11 – hết 10/12, mở lại 11/12 (Christmas Square). Trong khoảng đó web tạm dừng tạo đơn giữ hàng,
 * qua 10/12 tự mở lại không cần deploy. Chặn cả ở client (ẩn form, nút) lẫn server (xuLyTaoGiuHang).
 */
const doc = (l: string) => JSON.parse(fs.readFileSync(path.join("messages", l, "giu-hang.json"), "utf8"));
const DON = {
  ten: "Khách Tạm Dừng",
  sdt: "0933445566",
  email: "tamdung@email.com",
  ngayDen: "ngay_mai" as const,
  dongYChinhSach: true,
  gio: [{ sanPhamId: "LOPOE-CF", soLuong: 1 }],
};

describe("#177 · tạm dừng giữ hàng khi booth đóng", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("data/giu-hang.yaml: bật, 30/11 – hết 10/12; json sinh ra khớp yaml", () => {
    const yamlCfg = parseGiuHangYaml(fs.readFileSync(path.join(process.cwd(), "data/giu-hang.yaml"), "utf8"));
    expect(yamlCfg.tam_dung).toEqual({ bat: true, tu_ngay: "2026-11-30", den_het_ngay: "2026-12-10" });
    expect(CAU_HINH_GIU_HANG).toEqual(yamlCfg);
  });

  it("ranh giới theo giờ Việt Nam: 29/11 còn mở, 30/11 – 10/12 23:59 tạm dừng, 11/12 00:00 tự mở lại", () => {
    expect(dangTamDungGiuHang(new Date("2026-11-29T23:59:00+07:00"))).toBe(false);
    expect(dangTamDungGiuHang(new Date("2026-11-30T00:00:00+07:00"))).toBe(true);
    expect(dangTamDungGiuHang(new Date("2026-12-04T12:00:00+07:00"))).toBe(true);
    expect(dangTamDungGiuHang(new Date("2026-12-10T23:59:00+07:00"))).toBe(true);
    expect(dangTamDungGiuHang(new Date("2026-12-11T00:00:00+07:00"))).toBe(false);
    // 17:30 UTC ngày 10/12 đã là 00:30 ngày 11/12 giờ Việt Nam
    expect(dangTamDungGiuHang(new Date("2026-12-10T17:30:00Z"))).toBe(false);
    expect(dangTamDungGiuHang("2026-12-10")).toBe(true);
    expect(dangTamDungGiuHang("2026-12-11")).toBe(false);
  });

  it("bat: false hoặc thiếu tam_dung thì không bao giờ tạm dừng", () => {
    const tat: CauHinhGiuHang = { tam_dung: { bat: false, tu_ngay: "2026-11-30", den_het_ngay: "2026-12-10" } };
    expect(dangTamDungGiuHang("2026-12-04", tat)).toBe(false);
    expect(dangTamDungGiuHang("2026-12-04", {} as CauHinhGiuHang)).toBe(false);
  });

  it("server: đang tạm dừng thì từ chối với maLoi tam_dung, không lưu đơn, không gửi email", async () => {
    vi.stubEnv("NEXT_PUBLIC_NGAY_GIA_LAP", "2026-12-05T10:00:00+07:00");
    const kq = await xuLyTaoGiuHang(DON);
    expect(kq.ok).toBe(false);
    expect(kq.maLoi).toBe("tam_dung");
    expect(kq.loi).toBe(doc("vi").loi.may.tam_dung);
    expect(kq.ma).toBeUndefined();
    expect(await demSoDonDangGiuTheoSdt(DON.sdt)).toBe(0);
  });

  it("server: 11/12 nhận đơn lại bình thường", async () => {
    vi.stubEnv("NEXT_PUBLIC_NGAY_GIA_LAP", "2026-12-11T09:00:00+07:00");
    const kq = await xuLyTaoGiuHang(DON);
    expect(kq.ok).toBe(true);
    expect(kq.ma).toMatch(/^VIVE-\d{4}$/);
  });

  it("câu thông báo song ngữ: nêu Christmas Square, Tầng LL2 Union Square, ngày 11/12; không gạch dài", () => {
    for (const l of ["vi", "en"]) {
      const m = doc(l);
      for (const c of [m.tamDung.thongBao, m.loi.may.tam_dung] as string[]) {
        expect(c).toMatch(/Christmas Square/);
        expect(c).toMatch(/LL2 Union Square/);
        expect(c).toMatch(l === "vi" ? /11\/12/ : /11 Dec/);
        expect(c).not.toMatch(/[—–]/);
      }
    }
  });
});
