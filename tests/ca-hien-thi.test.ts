import { describe, expect, it } from "vitest";
import {
  chipCuaPhieu,
  gioPhutVN,
  mocDongHo,
  nguoiDangTruc,
  nhacNho,
  phieuConSua,
  phieuHienHanh,
  phutGiay,
  phutTrongNgayVN,
  quyDauGoiY,
} from "@/lib/ca/hien-thi";
import type { CaPhieu, CaTien } from "@/lib/ca/types";

let dem = 0;
function phieu(sua: Partial<CaPhieu>): CaPhieu {
  dem++;
  return {
    id: `p${dem}`,
    ngay: "2026-12-11",
    loai: "mo_ca",
    trang_thai: "nhap",
    nguoi_lap: "a",
    nguoi_nhan: null,
    bat_dau_luc: `2026-12-11T03:00:${String(dem).padStart(2, "0")}.000Z`,
    hoan_tat_luc: null,
    nhan_luc: null,
    checklist: {},
    vat_tu: {},
    ghi_chu: null,
    ly_do_lech: null,
    anh: [],
    thay_cho: null,
    huy_boi: null,
    ly_do_huy: null,
    tao_luc: `2026-12-11T03:00:${String(dem).padStart(2, "0")}.000Z`,
    ...sua,
  };
}
const tien = (phieu_id: string, sua: Partial<CaTien>): CaTien =>
  ({ phieu_id, quy_dau: 0, quy_ban_giao: null, ...sua }) as CaTien;

describe("ca · hiển thị (J2)", () => {
  it("chip theo trạng thái phiếu", () => {
    expect(chipCuaPhieu(null)).toBe("chua_lam");
    expect(chipCuaPhieu(phieu({}))).toBe("dang_lam");
    expect(chipCuaPhieu(phieu({ trang_thai: "cho_nhan" }))).toBe("cho_nhan");
    expect(chipCuaPhieu(phieu({ trang_thai: "xong" }))).toBe("xong");
    expect(chipCuaPhieu(phieu({ trang_thai: "bao_lech" }))).toBe("lech");
  });

  it("giờ Việt Nam: 03:05 UTC là 10:05", () => {
    expect(gioPhutVN("2026-12-11T03:05:00Z")).toBe("10:05");
    expect(phutTrongNgayVN("2026-12-11T03:05:00Z")).toBe(605);
    expect(phutTrongNgayVN("2026-12-11T17:00:00Z")).toBe(0);
    expect(phutGiay(899)).toBe("14:59");
    expect(phutGiay(-3)).toBe("00:00");
  });

  it("nhắc sau 10:05 chưa mở ca, sau 21:45 chưa kết ca", () => {
    expect(nhacNho([], "2026-12-11T03:04:00Z")).toEqual([]);
    expect(nhacNho([], "2026-12-11T03:05:00Z")).toEqual(["Đã quá 10:05, chưa mở ca"]);
    const mo = phieu({ trang_thai: "xong", hoan_tat_luc: "2026-12-11T02:50:00Z" });
    expect(nhacNho([mo], "2026-12-11T03:30:00Z")).toEqual([]);
    expect(nhacNho([mo], "2026-12-11T14:45:00Z")).toEqual(["Đã quá 21:45, chưa kết ca"]);
    const ket = phieu({ loai: "ket_ca", trang_thai: "xong", hoan_tat_luc: "2026-12-11T14:40:00Z" });
    expect(nhacNho([mo, ket], "2026-12-11T14:50:00Z")).toEqual([]);
    // Phiếu mở ca còn nháp thì vẫn nhắc
    expect(nhacNho([phieu({})], "2026-12-11T04:00:00Z")).toHaveLength(1);
  });

  it("phiếu bị thay không còn hiệu lực", () => {
    const cu = phieu({ trang_thai: "xong", hoan_tat_luc: "x" });
    const moi = phieu({ thay_cho: cu.id });
    expect(phieuHienHanh([cu, moi], "mo_ca").map((p) => p.id)).toEqual([moi.id]);
  });

  it("quỹ đầu ca gợi ý: quỹ bàn giao lần giao gần nhất, rồi tới quỹ mở ca", () => {
    const mo = phieu({ trang_thai: "xong", hoan_tat_luc: "x" });
    const g1 = phieu({ loai: "giao_ca", trang_thai: "xong", hoan_tat_luc: "x", nguoi_nhan: "b", nhan_luc: "x" });
    const g2 = phieu({ loai: "giao_ca", nguoi_lap: "b" });
    const t = {
      [mo.id]: tien(mo.id, { quy_dau: 500000 }),
      [g1.id]: tien(g1.id, { quy_dau: 500000, quy_ban_giao: 700000 }),
      [g2.id]: tien(g2.id, { quy_ban_giao: 1 }),
    };
    expect(quyDauGoiY([], {})).toBe(0);
    expect(quyDauGoiY([mo], t)).toBe(500000);
    expect(quyDauGoiY([mo, g1], t)).toBe(700000);
    // Phiếu giao ca còn nháp và chính phiếu đang lập không được tính
    expect(quyDauGoiY([mo, g1, g2], t, g2.id)).toBe(700000);
    expect(quyDauGoiY([mo, g1, g2], t)).toBe(700000);
    expect(quyDauGoiY([mo, g1], t, g1.id)).toBe(500000);
  });

  it("người đang trực: người mở ca, sau đó người nhận ca; kết ca xong thì hết", () => {
    const mo = phieu({ nguoi_lap: "a", trang_thai: "xong", hoan_tat_luc: "x" });
    expect(nguoiDangTruc([])).toBeNull();
    expect(nguoiDangTruc([phieu({ nguoi_lap: "a" })])).toBeNull(); // mở ca còn nháp: chưa ai trong ca
    expect(nguoiDangTruc([mo])).toBe("a");
    const giao = phieu({ loai: "giao_ca", trang_thai: "xong", hoan_tat_luc: "x", nguoi_nhan: "b", nhan_luc: "x" });
    expect(nguoiDangTruc([mo, giao])).toBe("b");
    const ket = phieu({ loai: "ket_ca", trang_thai: "xong", hoan_tat_luc: "x", nguoi_lap: "b" });
    expect(nguoiDangTruc([mo, giao, ket])).toBeNull();
  });

  it("sửa phiếu: chỉ người lập, nháp luôn sửa được, hoàn tất thì trong 15 phút", () => {
    const luc = "2026-12-11T03:00:00.000Z";
    const sau14 = "2026-12-11T03:14:00.000Z";
    const sau16 = "2026-12-11T03:16:00.000Z";
    const nhap = phieu({});
    expect(phieuConSua(nhap, "a", sau16)).toBe(true);
    expect(phieuConSua(nhap, "b", sau14)).toBe(false);
    expect(mocDongHo(nhap)).toBeNull();

    const xong = phieu({ trang_thai: "xong", hoan_tat_luc: luc });
    expect(mocDongHo(xong)).toBe(luc);
    expect(phieuConSua(xong, "a", sau14)).toBe(true);
    expect(phieuConSua(xong, "a", sau16)).toBe(false);

    const cho = phieu({ loai: "giao_ca", trang_thai: "cho_nhan", hoan_tat_luc: luc });
    expect(phieuConSua(cho, "a", sau14)).toBe(true);
    // Đã có người nhận thì người giao không sửa nữa, dù chưa hết 15 phút
    const daNhan = phieu({ loai: "giao_ca", trang_thai: "xong", hoan_tat_luc: luc, nguoi_nhan: "b", nhan_luc: luc });
    expect(mocDongHo(daNhan)).toBeNull();
    expect(phieuConSua(daNhan, "a", sau14)).toBe(false);
  });
});
