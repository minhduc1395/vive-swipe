import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ipNguoiGoi, quaTanSuat, xoaBoDemTanSuat } from "@/lib/gioi-han-tan-suat";
import {
  kiemTraTenKhach,
  xuLyTaoGiuHang,
  xuLyTaoGiuHangCongKhai,
} from "@/lib/giu-hang/tao-giu-hang";
import { xoaToanBoEmailDev } from "@/lib/email/store";

const KHACH = {
  ten: "Khách Bảo Mật",
  sdt: "0987654399",
  email: "",
  ngayDen: "ngay_mai" as const,
  dongYChinhSach: true,
};

describe("Bảo mật 13/12 · giữ hàng", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_NGAY_GIA_LAP", "2026-11-25T12:00:00+07:00");
    xoaBoDemTanSuat();
    xoaToanBoEmailDev();
  });
  afterAll(() => vi.unstubAllEnvs());

  it("tên khách: nhận tên người thật, từ chối đường dẫn, email, thẻ HTML, chuỗi không có chữ", () => {
    for (const ten of ["Nguyễn Thị Lan", "Anh Đức", "Mai (bạn chị Hà)", "Kim Min-ji", "O'Neil"]) {
      expect(kiemTraTenKhach(ten), ten).toBe(true);
    }
    for (const ten of [
      "",
      "12345",
      "Xem https://lua-dao.example",
      "www.lua-dao.example",
      "a@b.vn",
      "<b>Trúng thưởng</b>",
      "Lan\nDòng hai",
      "vao/trang\\nay",
      "A".repeat(500),
    ]) {
      expect(kiemTraTenKhach(ten), JSON.stringify(ten)).toBe(false);
    }
  });

  it("bộ đếm tần suất: chặn lượt vượt mức trong cửa sổ, mở lại khi cửa sổ trôi qua", () => {
    const t0 = 1_000_000;
    for (let i = 0; i < 3; i++) expect(quaTanSuat("k", 3, 1000, t0 + i)).toBe(false);
    expect(quaTanSuat("k", 3, 1000, t0 + 10)).toBe(true);
    expect(quaTanSuat("khac", 3, 1000, t0 + 10)).toBe(false);
    expect(quaTanSuat("k", 3, 1000, t0 + 1500)).toBe(false);
  });

  it("IP người gọi: ưu tiên header của Cloudflare, không thì lấy địa chỉ CUỐI của x-forwarded-for", () => {
    const h = (m: Record<string, string>) => ({ get: (k: string) => m[k] ?? null });
    expect(ipNguoiGoi(h({ "cf-connecting-ip": "1.1.1.1", "x-forwarded-for": "9.9.9.9" }))).toBe("1.1.1.1");
    expect(ipNguoiGoi(h({ "x-forwarded-for": "6.6.6.6, 2.2.2.2" }))).toBe("2.2.2.2");
    expect(ipNguoiGoi(h({}))).toBe("khong-ro");
  });

  it("hành động công khai: dữ liệu không phải đối tượng bị từ chối; một IP gọi dồn dập bị chặn", async () => {
    expect((await xuLyTaoGiuHangCongKhai(null, "3.3.3.3")).maLoi).toBe("khong_hop_le");
    expect((await xuLyTaoGiuHangCongKhai("abc", "3.3.3.3")).maLoi).toBe("khong_hop_le");

    let biChan = 0;
    for (let i = 0; i < 80; i++) {
      const kq = await xuLyTaoGiuHangCongKhai({ ...KHACH, dongYChinhSach: false, gio: [] }, "4.4.4.4");
      expect(kq.ok).toBe(false);
      if (kq.maLoi === "he_thong") biChan++;
      else expect(kq.maLoi).toBe("chinh_sach");
    }
    expect(biChan).toBeGreaterThan(0);
    // IP khác không bị ảnh hưởng
    const khac = await xuLyTaoGiuHangCongKhai({ ...KHACH, dongYChinhSach: false, gio: [] }, "5.5.5.5");
    expect(khac.maLoi).toBe("chinh_sach");
  });

  it("từ chối số lượng bất thường và mã sản phẩm sai kiểu", async () => {
    for (const gio of [
      [{ sanPhamId: "LOPOE-CF", soLuong: 100 }],
      [{ sanPhamId: "LOPOE-CF", soLuong: 0 }],
      [{ sanPhamId: "LOPOE-CF", soLuong: 1.5 }],
      [{ sanPhamId: "LOPOE-CF", soLuong: "2" }],
      [{ sanPhamId: "x".repeat(200), soLuong: 1 }],
      [{ sanPhamId: 123, soLuong: 1 }],
    ]) {
      const kq = await xuLyTaoGiuHang({ ...KHACH, gio } as never);
      expect(kq.ok, JSON.stringify(gio).slice(0, 60)).toBe(false);
      expect(kq.maLoi).toBe("khong_hop_le");
    }
  });

  it("không nhận deal đang ẩn hoặc không tồn tại làm combo; không tin khachId từ trình duyệt", async () => {
    const an = await xuLyTaoGiuHang({ ...KHACH, gio: [{ dealId: "KHONG-CO-DEAL-NAY", soLuong: 1 }] } as never);
    expect(an.ok).toBe(false);

    const kq = await xuLyTaoGiuHang({
      ...KHACH,
      sdt: "0987654398",
      khachId: "11111111-1111-4111-8111-111111111111",
      gio: [{ sanPhamId: "LOPOE-CF", soLuong: 1 }],
    } as never);
    expect(kq.ok).toBe(true);
  });
});
