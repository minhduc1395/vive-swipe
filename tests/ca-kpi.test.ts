import { describe, expect, it } from "vitest";
import { MOC_KPI, NEN_KPI, NGAY_BAT_DAU_KPI, ngayBatDauPhieuKpi, phanBoDoanhThu, phanTram, tinhKpi } from "@/lib/ca/kpi";
import type { CaLichTruc, CaPhieu, CaTien } from "@/lib/ca/types";

const phieu = (id: string, ngay: string, loai: CaPhieu["loai"], nguoi: string): CaPhieu =>
  ({ id, ngay, loai, nguoi_lap: nguoi, trang_thai: "xong", thay_cho: null }) as CaPhieu;
const tien = (dt: number): Partial<CaTien> => ({ tien_mat_pos: dt, the_pos: 0, chuyen_khoan_pos: 0, vi_khac_pos: 0, hoan_tien_pos: 0 });
const lich = (ngay: string, vai: CaLichTruc["vai"], id: string): CaLichTruc => ({ ngay, vai, nhan_vien_id: id, ghi_chu: null });

describe("phanBoDoanhThu", () => {
  it("bắt đầu từ ngày sau số nền", () => {
    expect(ngayBatDauPhieuKpi()).toBe("2026-12-17");
  });

  it("giao ca cho người mở ca, kết ca cho người kết ca, ngoài lịch không tính", () => {
    const ds = [
      phieu("a", "2026-12-17", "giao_ca", "y"), // Như Ý mở ca
      phieu("b", "2026-12-17", "giao_ca", "chu"), // chủ trực thay ngoài giờ
      phieu("c", "2026-12-17", "ket_ca", "p"), // Thùy Phương kết ca
      phieu("d", "2026-12-16", "ket_ca", "y"), // trước ngày tính phiếu
    ];
    const kq = phanBoDoanhThu(
      ds,
      { a: tien(2_155_000), b: tien(300_000), c: tien(500_000), d: tien(938_000) },
      [lich("2026-12-17", "mo_ca", "y"), lich("2026-12-17", "ket_ca", "p"), lich("2026-12-16", "ket_ca", "y")],
    );
    expect(kq.get("y")).toEqual([{ ngay: "2026-12-17", soTien: 2_155_000 }]);
    expect(kq.get("p")).toEqual([{ ngay: "2026-12-17", soTien: 500_000 }]);
    expect(kq.has("chu")).toBe(false);
  });

  it("người kết ca lập phiếu giao ca thì vẫn tính cho người mở ca", () => {
    const kq = phanBoDoanhThu(
      [phieu("a", "2026-12-18", "giao_ca", "p")],
      { a: tien(1_000_000) },
      [lich("2026-12-18", "mo_ca", "y"), lich("2026-12-18", "ket_ca", "p")],
    );
    expect(kq.get("y")).toEqual([{ ngay: "2026-12-18", soTien: 1_000_000 }]);
  });
});

describe("tinhKpi", () => {
  it("cộng số nền + phiếu, mốc tiếp theo, còn thiếu", () => {
    const k = tinhKpi(938_000, [{ ngay: "2026-12-17", soTien: 2_155_000 }], "2026-12-17");
    expect(k.tong).toBe(3_093_000);
    expect(k.homNay).toBe(2_155_000);
    expect(k.mocDaDat).toEqual([]);
    expect(k.mocTiep).toBe(MOC_KPI);
    expect(k.conThieu).toBe(1_407_000);
    expect(k.tongGioCong).toBe(0);
  });

  it("vượt mốc: đánh dấu mốc đã qua, mốc trong ngày có sao, chuyển sang mốc kế", () => {
    const k = tinhKpi(
      4_000_000,
      [
        { ngay: "2026-12-17", soTien: 1_000_000 },
        { ngay: "2026-12-18", soTien: 4_600_000 },
      ],
      "2026-12-18",
    );
    expect(k.tong).toBe(9_600_000);
    expect(k.mocDaDat).toEqual([
      { soTien: 4_500_000, ngayDat: "2026-12-17", homNay: false },
      { soTien: 9_000_000, ngayDat: "2026-12-18", homNay: true },
    ]);
    expect(k.mocTiep).toBe(13_500_000);
    expect(k.soCaDat).toBe(1);
    expect(k.gioCongCa).toBe(2);
    expect(k.gioCongMoc).toBe(1); // (9,6tr − 4,5tr của ca đạt) / 4,5tr
    expect(k.tongGioCong).toBe(3);
  });

  it("ví dụ chính sách: 18tr cộng dồn, 1 ca đạt = 5 giờ công", () => {
    const k = tinhKpi(0, [
      { ngay: "2026-12-17", soTien: 4_500_000 },
      { ngay: "2026-12-18", soTien: 4_000_000 },
      { ngay: "2026-12-19", soTien: 4_000_000 },
      { ngay: "2026-12-20", soTien: 4_000_000 },
      { ngay: "2026-12-21", soTien: 1_500_000 },
    ], "2026-12-21");
    expect(k.tong).toBe(18_000_000);
    expect(k.gioCongCa).toBe(2);
    expect(k.gioCongMoc).toBe(3);
    expect(k.tongGioCong).toBe(5);
  });

  it("phanTram giới hạn 0–100", () => {
    expect(phanTram(3_000_000, 4_500_000)).toBeCloseTo(66.67, 1);
    expect(phanTram(9_000_000, 4_500_000)).toBe(100);
    expect(phanTram(-1, 4_500_000)).toBe(0);
  });

  it("số nền tính từ 11/12 (BOD 18/12): Như Ý qua mốc 4,5tr từ nền, không có sao", () => {
    expect(NGAY_BAT_DAU_KPI).toBe("2026-12-11");
    const k = tinhKpi(NEN_KPI["0c015140-38c9-40e5-81b0-ad31d57498d8"], [], "2026-12-18");
    expect(k.tong).toBe(5_105_000);
    expect(k.mocDaDat).toHaveLength(1);
    expect(k.mocDaDat[0].homNay).toBe(false);
    expect(k.gioCongMoc).toBe(1);
    expect(k.mocTiep).toBe(9_000_000);
  });
});
