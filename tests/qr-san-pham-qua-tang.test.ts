import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TrangSanPhamQr } from "@/components/qr-san-pham/TrangSanPhamQr";
import { layQuaTangQr, type SanPhamQr } from "@/lib/goi-y/san-pham-qr";

const NGUON = {
  "SP-A": [
    { vi: "Tặng 2 miếng mặt nạ", en: "Free 2 sheet masks" },
    { vi: "Tặng 1 kem dưỡng", en: "" },
  ],
  "SP-B": [{ vi: "Chỉ có tiếng Việt" }],
};

describe("layQuaTangQr (QD-SALE-016/017)", () => {
  it("có quà VI", () => {
    expect(layQuaTangQr("SP-A", "vi", NGUON)).toEqual([
      "Tặng 2 miếng mặt nạ",
      "Tặng 1 kem dưỡng",
    ]);
  });
  it("có quà EN, câu EN thiếu thì dùng VI", () => {
    expect(layQuaTangQr("SP-A", "en", NGUON)).toEqual([
      "Free 2 sheet masks",
      "Tặng 1 kem dưỡng",
    ]);
    expect(layQuaTangQr("SP-B", "en", NGUON)).toEqual(["Chỉ có tiếng Việt"]);
  });
  it("id lạ, constructor hoặc file rỗng trả []", () => {
    expect(layQuaTangQr("SP-X", "vi", NGUON)).toEqual([]);
    expect(layQuaTangQr("constructor", "vi", NGUON)).toEqual([]);
    expect(layQuaTangQr("SP-A", "vi", {})).toEqual([]);
    expect(layQuaTangQr("SP-A", "vi")).toEqual([]);
  });
});

const SP: SanPhamQr = {
  id: "SP-A",
  ma_qr: "sp0001",
  thuong_hieu: "RUEM",
  ten_hien_thi: "Sản phẩm thử",
  ten_en: null,
  quy_cach: null,
  gia_goc: 400000,
  gia_ban: 300000,
  giam_tren_tag: null,
  danh_muc: "tinh-chat",
  thanh_phan: [],
  con_hang: "true",
  hien_thi: true,
  anh: null,
  anh_phu: [],
  video: null,
  diem_noi_bat: [],
  diem_noi_bat_en: [],
  cach_dung: null,
  cach_dung_en: null,
  nguon_noi_dung: null,
};

function ve(sp: SanPhamQr, ngonNgu: "vi" | "en", quaTang?: string[]) {
  return renderToStaticMarkup(
    createElement(TrangSanPhamQr, { sanPham: sp, goiY: [], ngonNgu, quaTang }),
  );
}

describe("TrangSanPhamQr quà tặng", () => {
  it("hiện nhãn và từng dòng quà", () => {
    const vi = ve(SP, "vi", ["Tặng A", "Tặng B"]);
    expect(vi).toContain("Quà tặng");
    expect(vi).toContain("Tặng A");
    expect(vi).toContain("Tặng B");
    expect(ve(SP, "en", ["Gift A"])).toContain(">Gift<");
  });
  it("không có quà thì không hiện nhãn", () => {
    expect(ve(SP, "vi", [])).not.toContain("Quà tặng");
    expect(ve(SP, "vi")).not.toContain("qr-qua-tang");
  });
  it("sản phẩm tạm ngừng không hiện quà", () => {
    const html = ve({ ...SP, hien_thi: false }, "vi", ["Tặng A"]);
    expect(html).not.toContain("Tặng A");
    expect(html).not.toContain("qr-qua-tang");
  });
});

describe("data/qr-qua-tang.json đợt 2 (QD-SALE-016/017, 11/12 – 03/01)", () => {
  const MAY_BEAUND_TANG_TIELA = ["8809953160081", "8809953160067", "9880201379621", "8809953160258"];

  it("4 máy Beaund: tặng 1 Tiela Body Cream Pure", () => {
    for (const id of MAY_BEAUND_TANG_TIELA) {
      expect(layQuaTangQr(id, "vi")).toEqual([
        "Tặng 1 kem dưỡng thể Tiela Perfume Body Cream · Pure 200ml (số lượng có hạn).",
      ]);
      expect(layQuaTangQr(id, "en")[0]).toContain("Tiela Perfume Body Cream · Pure");
    }
  });

  it("RUEM + JEEARA: 2 miếng mặt nạ, riêng sữa rửa mặt JEEARA 1 miếng; sữa dưỡng Ruem không quà", () => {
    for (const id of ["RUEM-TONER-110", "RUEM-SUN-50", "RUEM-TXA-50", "JEEARA-SERUM-50"]) {
      expect(layQuaTangQr(id, "vi")[0]).toBe(
        "Tặng 2 miếng mặt nạ Ruem Peptide Moisture Deep Mask (số lượng có hạn).",
      );
    }
    expect(layQuaTangQr("JEEARA-FOAM-120", "vi")).toEqual([
      "Tặng 1 miếng mặt nạ Ruem Peptide Moisture Deep Mask (số lượng có hạn).",
    ]);
    expect(layQuaTangQr("JEEARA-FOAM-120", "en")[0]).toContain("1 free Ruem Peptide Moisture Deep Mask sheet ");
    expect(layQuaTangQr("RUEM-LOTION-300", "vi")).toEqual([]);
  });

  it("combo Ruem 1.150.000 chỉ ghi ở Nước cân bằng và Kem chống nắng Ruem", () => {
    for (const id of ["RUEM-TONER-110", "RUEM-SUN-50"]) {
      const ds = layQuaTangQr(id, "vi");
      expect(ds).toHaveLength(2);
      expect(ds[1]).toContain("1.150.000đ");
      expect(ds[1]).toContain("4 miếng");
    }
    expect(layQuaTangQr("RUEM-TXA-50", "vi")).toHaveLength(1);
  });

  it("BOD 12/12: ghi quà Laluseed cho máy uốn mi, máy tỉa lông mày và 2 sản phẩm Tiela từ 600.000đ (QD-SALE-017)", () => {
    for (const id of ["8809953160012", "8809953160043"]) {
      expect(layQuaTangQr(id, "vi")).toEqual(["Tặng 1 Laluseed Peeling Gel (số lượng có hạn)."]);
      expect(layQuaTangQr(id, "en")).toEqual(["Free Laluseed Peeling Gel (while stocks last)."]);
    }
    for (const id of ["8800282110006", "8800282110143", "8800282110150", "8800282110167", "8800282110174", "8800282110181"]) {
      expect(layQuaTangQr(id, "vi")).toEqual(["Mua 2 sản phẩm Tiela từ 600.000đ: tặng 1 Laluseed Peeling Gel (số lượng có hạn)."]);
    }
  });

  it("không ghi giảm 25% LOPOE (QD-SALE-018) và máy Beaund lớn không ghi Laluseed", () => {
    const tatCa = JSON.stringify(layQuaTangQr("RUEM-TONER-110", "vi")) + JSON.stringify(layQuaTangQr("8809953160081", "vi"));
    expect(tatCa).not.toContain("Laluseed");
    expect(tatCa).not.toContain("25%");
  });

  it("BOD 12/12: Uniura mua 4 tặng 1 chạy tiếp đợt 2, ghi trên trang /q/", () => {
    for (const id of ["8800274071278", "8800274071247", "8800274071285", "8800274071292"]) {
      expect(layQuaTangQr(id, "vi")).toEqual(["Mua 4 tặng 1: 5 miếng 396.000đ."]);
      expect(layQuaTangQr(id, "en")).toEqual(["Buy 4, get 1 free: 5 sheets for 396,000đ."]);
    }
  });
});
