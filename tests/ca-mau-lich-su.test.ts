import { describe, expect, it } from "vitest";
import { LOP_MAU, THU_TU_MAU, mauLichSu } from "@/lib/ca/quan-ly/mau-lich-su";

describe("mauLichSu (BOD 12/12: mỗi loại thẻ 1 màu)", () => {
  it("phiếu theo loại phiếu, dòng nhập theo loại", () => {
    expect(mauLichSu({ loai: "phieu", kieu: "mo_ca" })).toBe("mo_ca");
    expect(mauLichSu({ loai: "phieu", kieu: "giao_ca" })).toBe("giao_ca");
    expect(mauLichSu({ loai: "phieu", kieu: "ket_ca" })).toBe("ket_ca");
    expect(mauLichSu({ loai: "dem", kieu: "ke" })).toBe("dem");
    expect(mauLichSu({ loai: "dem", kieu: "kho" })).toBe("dem");
    expect(mauLichSu({ loai: "ra_ke", kieu: "ra_ke" })).toBe("ra_ke");
    expect(mauLichSu({ loai: "nhan", kieu: "nhap_kho" })).toBe("nhan");
    expect(mauLichSu({ loai: "loi", kieu: "hong" })).toBe("loi");
  });

  it("7 loại có 7 màu viền khác nhau", () => {
    const vien = THU_TU_MAU.map((x) => LOP_MAU[x].vien);
    expect(new Set(vien).size).toBe(THU_TU_MAU.length);
  });
});
