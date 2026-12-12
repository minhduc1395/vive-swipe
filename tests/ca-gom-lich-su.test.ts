import { describe, expect, it } from "vitest";
import { gomLichSu } from "@/lib/ca/quan-ly/gom-lich-su";
import type { MucLichSu } from "@/lib/ca/quan-ly/tinh";

function muc(p: Partial<MucLichSu> & Pick<MucLichSu, "id" | "luc">): MucLichSu {
  return {
    loai: "dem",
    bang: "ca_dem_hang",
    ngay: "2026-12-12",
    nguoi: "a",
    kieu: "ke",
    sanPhamId: `sp-${p.id}`,
    soLuong: 1,
    ghiChu: null,
    trangThai: null,
    biThay: false,
    daHuy: false,
    laThu: false,
    anh: [],
    ...p,
  };
}

describe("gomLichSu (BOD 12/12: cùng người + loại + ngày)", () => {
  it("gom đếm cùng người, phiếu đứng riêng, nhóm nằm ở chỗ mục mới nhất", () => {
    const ds = [
      muc({ id: "5", luc: "2026-12-12T13:20:00Z", nguoi: "b" }),
      muc({ id: "p1", luc: "2026-12-12T13:00:00Z", loai: "phieu", bang: "ca_phieu", kieu: "ket_ca", sanPhamId: null }),
      muc({ id: "4", luc: "2026-12-12T12:58:00Z", nguoi: "b" }),
      muc({ id: "3", luc: "2026-12-12T07:47:00Z" }),
      muc({ id: "2", luc: "2026-12-12T06:00:00Z", sanPhamId: "sp-3", biThay: true }),
      muc({ id: "1", luc: "2026-12-12T05:17:00Z" }),
    ];
    const kq = gomLichSu(ds);
    expect(kq.map((d) => d.loai)).toEqual(["nhom", "muc", "nhom"]);
    const [b, phieu, a] = kq;
    if (b.loai !== "nhom" || a.loai !== "nhom" || phieu.loai !== "muc") throw new Error("sai loại");
    expect(b.nhom.muc.map((m) => m.id)).toEqual(["5", "4"]);
    expect(phieu.muc.id).toBe("p1");
    expect(a.nhom.muc.map((m) => m.id)).toEqual(["3", "2", "1"]);
    expect(a.nhom.dau).toBe("2026-12-12T05:17:00Z");
    expect(a.nhom.cuoi).toBe("2026-12-12T07:47:00Z");
    expect(a.nhom.soSanPham).toBe(2);
    expect(a.nhom.soBiThay).toBe(1);
  });

  it("khác loại, khác kiểu, khác ngày thì không chung nhóm; 1 mục thì để rời", () => {
    const ds = [
      muc({ id: "1", luc: "2026-12-12T10:00:00Z" }),
      muc({ id: "2", luc: "2026-12-12T09:00:00Z", kieu: "quay" }),
      muc({ id: "3", luc: "2026-12-12T08:00:00Z", loai: "ra_ke", bang: "ca_xuat_nhap_kho", kieu: "ra_ke" }),
      muc({ id: "4", luc: "2026-12-11T08:00:00Z", ngay: "2026-12-11" }),
    ];
    expect(gomLichSu(ds).every((d) => d.loai === "muc")).toBe(true);
  });

  it("2 phiếu cùng người cùng loại vẫn đứng riêng", () => {
    const p = { loai: "phieu" as const, bang: "ca_phieu" as const, kieu: "mo_ca", sanPhamId: null };
    const kq = gomLichSu([muc({ id: "a", luc: "2026-12-12T02:00:00Z", ...p }), muc({ id: "b", luc: "2026-12-12T01:00:00Z", ...p })]);
    expect(kq.map((d) => d.loai)).toEqual(["muc", "muc"]);
  });
});
