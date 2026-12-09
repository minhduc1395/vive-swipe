import { describe, expect, it } from "vitest";
import cauHinhQr from "@/data/qr-ban.json";
import { chonDichQr, type CauHinhQrBan } from "@/lib/goi-y/qr-ban";
import {
  laMaQrSanPham,
  laTamNgung,
  layCachDungQr,
  layDanhSachMediaQr,
  layDiemNoiBatQr,
  layGiaHienThi,
  layTenHienThiQr,
  type SanPhamQr,
} from "@/lib/goi-y/san-pham-qr";

const MAU_SP: SanPhamQr = {
  id: "TEST-01",
  ma_qr: "sp0001",
  thuong_hieu: "LOPOE",
  ten_hien_thi: "Tinh chất Better Balance",
  ten_en: "Better Balance Ampoule",
  quy_cach: "50 ml",
  gia_goc: 420000,
  gia_ban: 349000,
  giam_tren_tag: "-17%",
  danh_muc: "tinh-chat",
  thanh_phan: ["Panthenol", "Madecassoside"],
  con_hang: "true",
  hien_thi: true,
  anh: "/san-pham/8809198845880/the.webp?v=1",
  anh_phu: [
    "/san-pham/8809198845880/the.webp?v=1",
    "https://cdn.example.com/extra.webp",
    "/products/missing-file.webp",
  ],
  video: "https://cdn.example.com/clip.mp4",
  diem_noi_bat: ["  Dịu da  ", "", "Cấp ẩm"],
  diem_noi_bat_en: ["Soothing", "Hydrating"],
  cach_dung: "Thoa 2-3 giọt mỗi tối.",
  cach_dung_en: "Apply 2-3 drops nightly.",
  nguon_noi_dung: "Nhãn chính thức LOPOE",
};

describe("W080 · Trang sản phẩm QR công khai /q/<ma_qr>", () => {
  it("laMaQrSanPham chỉ nhận đúng dạng sp + từ 4 chữ số trở lên", () => {
    expect(laMaQrSanPham("sp0001")).toBe(true);
    expect(laMaQrSanPham("sp12345")).toBe(true);
    expect(laMaQrSanPham("sp001")).toBe(false);
    expect(laMaQrSanPham("thu-ngan")).toBe(false);
    expect(laMaQrSanPham("lopoe")).toBe(false);
    expect(laMaQrSanPham("khong-co")).toBe(false);
    expect(laMaQrSanPham("SP0001")).toBe(false);
  });

  it("layGiaHienThi định dạng đúng gia_ban theo ngôn ngữ VI và EN", () => {
    expect(layGiaHienThi(MAU_SP, "vi")).toEqual({
      giaBan: "349.000đ",
      giaGoc: "420.000đ",
      giam: "-17%",
    });
    expect(layGiaHienThi(MAU_SP, "en")).toEqual({
      giaBan: "349,000 VND",
      giaGoc: "420,000 VND",
      giam: "-17%",
    });
    expect(
      layGiaHienThi({ gia_ban: 199000, gia_goc: 199000, giam_tren_tag: "" }, "vi"),
    ).toEqual({
      giaBan: "199.000đ",
      giaGoc: null,
      giam: null,
    });
  });

  it("laTamNgung trả true khi hien_thi = false hoặc con_hang = false", () => {
    expect(laTamNgung({ hien_thi: true, con_hang: "true" })).toBe(false);
    expect(laTamNgung({ hien_thi: false, con_hang: "true" })).toBe(true);
    expect(laTamNgung({ hien_thi: true, con_hang: "false" })).toBe(true);
  });

  it("song ngữ tên, điểm nổi bật, cách dùng đúng theo VI | EN", () => {
    expect(layTenHienThiQr(MAU_SP, "vi")).toBe("Tinh chất Better Balance");
    expect(layTenHienThiQr(MAU_SP, "en")).toBe("Better Balance Ampoule");
    expect(layDiemNoiBatQr(MAU_SP, "vi")).toEqual(["Dịu da", "Cấp ẩm"]);
    expect(layDiemNoiBatQr(MAU_SP, "en")).toEqual(["Soothing", "Hydrating"]);
    expect(layCachDungQr(MAU_SP, "vi")).toBe("Thoa 2-3 giọt mỗi tối.");
    expect(layCachDungQr(MAU_SP, "en")).toBe("Apply 2-3 drops nightly.");
  });

  it("layDanhSachMediaQr gộp ảnh chính + ảnh phụ, khử trùng lặp và bỏ ảnh 404", () => {
    const media = layDanhSachMediaQr(MAU_SP);
    expect(media.anh).toEqual([
      "/san-pham/8809198845880/the.webp?v=1",
      "https://cdn.example.com/extra.webp",
    ]);
    expect(media.video).toBe("https://cdn.example.com/clip.mp4");
  });

  it("giữ nguyên đích chuyển hướng QR để bàn trong data/qr-ban.json", () => {
    const ch = cauHinhQr as CauHinhQrBan;
    expect(chonDichQr("thu-ngan", ch)).toBe("/bat-dau?nguon=qr-thu-ngan");
    expect(chonDichQr("lopoe", ch)).toBe("/bat-dau?nguon=qr-lopoe");
    expect(chonDichQr("khong-co", ch)).toBe("/bat-dau");
  });
});
