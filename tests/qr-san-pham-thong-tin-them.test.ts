import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TrangSanPhamQr } from "@/components/qr-san-pham/TrangSanPhamQr";
import type { NgonNgu } from "@/i18n/ngon-ngu";
import {
  chuanHoaSanPhamQr,
  layThongTinThemQr,
  tenMienNguon,
  type SanPhamQr,
} from "@/lib/goi-y/san-pham-qr";

// W085 · PRD-005: khối Mô tả, Thành phần nổi bật, Khuyên dùng, Loại da,
// Thành phần đầy đủ, Thông tin sản phẩm, Số công bố + HSD.

const TRONG: SanPhamQr = {
  id: "TEST-W085",
  ma_qr: "sp0003",
  thuong_hieu: "Hãng thử",
  ten_hien_thi: "Serum thử",
  ten_en: "Test serum",
  quy_cach: null,
  gia_goc: null,
  gia_ban: 300000,
  giam_tren_tag: null,
  danh_muc: "tinh-chat",
  thanh_phan: ["Niacinamide"],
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

const DAY_DU: SanPhamQr = {
  ...TRONG,
  mo_ta: "Mô tả tiếng Việt.",
  mo_ta_en: "English description.",
  thanh_phan_noi_bat: ["Niacinamide 5%"],
  thanh_phan_noi_bat_en: ["5% Niacinamide"],
  khuyen_dung: "Buổi tối, sau toner.",
  khuyen_dung_en: "Evening, after toner.",
  loai_da: ["da-dau", "da-hon-hop"],
  loai_da_phu_hop_nhat: ["da-dau"],
  thanh_phan_day_du: "Water, Niacinamide, Glycerin",
  xuat_xu: "Hàn Quốc",
  xuat_xu_en: "South Korea",
  nha_phan_phoi: "Công ty TNHH Thử",
  so_cong_bo: "12345/24/CBMP-QLD",
  diem_noi_bat: ["Điểm nổi bật"],
  cach_dung: "• Thoa đều",
  nguon_noi_dung: "https://www.hang-thu.com/san-pham/serum",
};

function ve(sp: SanPhamQr, ngonNgu: NgonNgu = "vi") {
  return renderToStaticMarkup(createElement(TrangSanPhamQr, { sanPham: sp, goiY: [], ngonNgu }));
}

describe("W085 · layThongTinThemQr", () => {
  it("trống thì null / mảng rỗng (khối ẩn)", () => {
    const t = layThongTinThemQr({ ...TRONG, loai_da: [] }, "vi");
    expect(t).toEqual({
      moTa: null,
      thanhPhanNoiBat: [],
      khuyenDung: null,
      loaiDaDungDuoc: [],
      loaiDaPhuHopNhat: [],
      thanhPhanDayDu: null,
      xuatXu: null,
      nhaPhanPhoi: null,
      soCongBo: null,
    });
  });

  it("EN dùng cột _en; cột không có _en hiện nguyên văn", () => {
    const t = layThongTinThemQr(DAY_DU, "en");
    expect(t.moTa).toBe("English description.");
    expect(t.thanhPhanNoiBat).toEqual(["5% Niacinamide"]);
    expect(t.xuatXu).toBe("South Korea");
    expect(t.loaiDaPhuHopNhat).toEqual(["Oily skin"]);
    expect(t.nhaPhanPhoi).toBe("Công ty TNHH Thử");
    expect(t.thanhPhanDayDu).toBe("Water, Niacinamide, Glycerin");
  });

  it("EN thiếu bản _en thì lùi về bản VI", () => {
    const t = layThongTinThemQr({ ...DAY_DU, mo_ta_en: "  ", xuat_xu_en: null }, "en");
    expect(t.moTa).toBe("Mô tả tiếng Việt.");
    expect(t.xuatXu).toBe("Hàn Quốc");
  });

  it("chuanHoaSanPhamQr chịu được khi cột PRD-005 chưa có (migration chưa áp)", () => {
    const sp = chuanHoaSanPhamQr({ id: "X", ma_qr: "sp0001", gia_ban: 1000, danh_muc: "tinh-chat", hien_thi: true });
    expect(layThongTinThemQr(sp, "vi").soCongBo).toBeNull();
    expect(sp.thanh_phan_noi_bat).toEqual([]);
  });

  it("tenMienNguon bỏ www., chuỗi không phải URL trả null", () => {
    expect(tenMienNguon("https://www.ruem.vn/a/b")).toBe("ruem.vn");
    expect(tenMienNguon("Nhãn chính thức · ABC")).toBeNull();
  });
});

describe("W085 · trang /q/ hiện khối", () => {
  it("đủ dữ liệu: đủ khối, đúng thứ tự", () => {
    const html = ve(DAY_DU, "vi");
    const thuTu = [
      "Mô tả",
      "Thành phần nổi bật",
      "Điểm nổi bật",
      "Khuyên dùng",
      "Cách dùng",
      "Loại da",
      "Thành phần đầy đủ",
      "Thông tin sản phẩm",
      "Nguồn thông tin",
      "Số công bố: 12345/24/CBMP-QLD",
      "Hạn sử dụng: xem trên bao bì",
    ];
    let viTri = -1;
    for (const chu of thuTu) {
      const i = html.indexOf(chu, viTri + 1);
      expect(i, chu).toBeGreaterThan(viTri);
      viTri = i;
    }
    expect(html).toContain('href="https://www.hang-thu.com/san-pham/serum"');
    expect(html).toContain(">hang-thu.com</a>");
    // Đã có Thành phần nổi bật thì không hiện thẻ thành phần cũ.
    expect(html).not.toContain("Thành phần chính");
  });

  it("EN không lẫn nhãn tiếng Việt", () => {
    const html = ve(DAY_DU, "en");
    expect(html).toContain("Description");
    expect(html).toContain("Best for");
    expect(html).toContain("Expiry date: see packaging");
    expect(html).not.toContain("Hạn sử dụng");
    expect(html).not.toContain("Mô tả");
  });

  it("sản phẩm trống: không có khối mới, không có số công bố, vẫn có HSD", () => {
    const html = ve({ ...TRONG, thanh_phan: [] }, "vi");
    for (const chu of ["Mô tả", "Khuyên dùng", "Loại da", "Thành phần đầy đủ", "Thông tin sản phẩm", "Số công bố"]) {
      expect(html, chu).not.toContain(chu);
    }
    expect(html).toContain("Hạn sử dụng: xem trên bao bì");
  });

  it("thiết bị: ghi thông số, bảo hành thay cho HSD", () => {
    const html = ve({ ...TRONG, danh_muc: "thiet-bi" }, "vi");
    expect(html).toContain("Thông số, bảo hành: xem trên bao bì");
    expect(html).not.toContain("Hạn sử dụng");
  });

  it("tạm ngừng: ẩn khối thông tin và HSD", () => {
    const html = ve({ ...DAY_DU, hien_thi: false }, "vi");
    expect(html).not.toContain("Khuyên dùng");
    expect(html).not.toContain("Hạn sử dụng");
  });
});

describe("Ảnh 8 SP bổ sung (PRD 11/12): cột anh trống thì lấy ảnh repo theo id", async () => {
  const { layDanhSachMediaQr } = await import("@/lib/goi-y/san-pham-qr");
  it("RUEM-TONER-110 có ảnh dù anh = null", () => {
    const m = layDanhSachMediaQr({ id: "RUEM-TONER-110", anh: null, anh_phu: [], video: null });
    expect(m.anh[0]).toMatch(/^\/san-pham\/RUEM-TONER-110\/the\.webp\?v=\d+$/);
  });
  it("mã không có ảnh repo và anh = null thì không có ảnh", () => {
    expect(layDanhSachMediaQr({ id: "KHONG-CO", anh: null, anh_phu: [], video: null }).anh).toEqual([]);
  });
});
