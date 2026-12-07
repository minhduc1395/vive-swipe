import { describe, expect, it } from "vitest";
import { SAN_PHAM } from "@/lib/data";
import {
  chenhLechKet,
  chiaNhomKho,
  conSuaDuoc,
  dongMoiNhat,
  giayConSua,
  ngayVN,
  nhomKhoHomNay,
  thuTrongTuanVN,
  tienMatTuMenhGia,
  timSanPham,
  tongDoanhThuCa,
} from "@/lib/ca/tinh";

describe("WEB-023 J1 · lib/ca/tinh", () => {
  it("tongDoanhThuCa = tiền mặt + thẻ + CK + ví/khác − hoàn tiền POS", () => {
    expect(
      tongDoanhThuCa({
        tien_mat_pos: 1_500_000,
        the_pos: 800_000,
        chuyen_khoan_pos: 1_200_000,
        vi_khac_pos: 300_000,
        hoan_tien_pos: 250_000,
      }),
    ).toBe(3_550_000);
    expect(
      tongDoanhThuCa({
        tien_mat_pos: 0,
        the_pos: 0,
        chuyen_khoan_pos: 0,
        vi_khac_pos: 0,
        hoan_tien_pos: 0,
      }),
    ).toBe(0);
  });

  it("tienMatTuMenhGia cộng đủ 6 mệnh giá và phần 'khac'", () => {
    expect(
      tienMatTuMenhGia({
        "500000": 2,
        "200000": 1,
        "100000": 3,
        "50000": 1,
        "20000": 2,
        "10000": 4,
        khac: 3000,
      }),
    ).toBe(1_000_000 + 200_000 + 300_000 + 50_000 + 40_000 + 40_000 + 3000);
    expect(tienMatTuMenhGia({ khac: 7500 })).toBe(7500);
    expect(tienMatTuMenhGia({})).toBe(0);
    expect(tienMatTuMenhGia(null)).toBe(0);
    // Số âm / lỗi / mệnh giá lạ không được cộng
    expect(tienMatTuMenhGia({ "500000": -1, "5000": 3, "100000": 1 })).toBe(100_000);
  });

  it("chenhLechKet giống cột tính chenh_lech ở DB", () => {
    const tien = { quy_dau: 1_000_000, tien_mat_pos: 2_000_000, hoan_tien_mat: 100_000 };
    expect(chenhLechKet({ ...tien, tien_mat_thuc: 2_900_000 })).toBe(0);
    expect(chenhLechKet({ ...tien, tien_mat_thuc: 2_850_000 })).toBe(-50_000);
    expect(chenhLechKet({ ...tien, tien_mat_thuc: 2_910_000 })).toBe(10_000);
    expect(chenhLechKet({ ...tien, tien_mat_thuc: null })).toBeNull();
  });

  it("conSuaDuoc / giayConSua: mốc đúng 15:00 vẫn sửa được, quá 1 ms thì không", () => {
    const luc = "2026-12-11T03:00:00.000Z";
    const t = (ms: number) => new Date(Date.parse(luc) + ms);
    expect(conSuaDuoc(luc, t(0))).toBe(true);
    expect(giayConSua(luc, t(0))).toBe(900);
    expect(conSuaDuoc(luc, t(14 * 60_000 + 59_000))).toBe(true);
    expect(giayConSua(luc, t(14 * 60_000 + 59_000))).toBe(1);
    expect(giayConSua(luc, t(14 * 60_000 + 59_500))).toBe(1);
    expect(conSuaDuoc(luc, t(15 * 60_000))).toBe(true);
    expect(giayConSua(luc, t(15 * 60_000))).toBe(0);
    expect(conSuaDuoc(luc, t(15 * 60_000 + 1))).toBe(false);
    expect(giayConSua(luc, t(15 * 60_000 + 1))).toBe(0);
    expect(conSuaDuoc(luc, t(60 * 60_000))).toBe(false);
    expect(giayConSua(luc, t(60 * 60_000))).toBe(0);
  });

  it("dongMoiNhat bỏ các dòng đã bị thay_cho, giữ thứ tự", () => {
    const ds = [
      { id: 1, thay_cho: null, so: 5 },
      { id: 2, thay_cho: null, so: 3 },
      { id: 3, thay_cho: 1, so: 6 },
      { id: 4, thay_cho: 3, so: 7 },
    ];
    expect(dongMoiNhat(ds).map((d) => d.id)).toEqual([2, 4]);
    expect(dongMoiNhat([])).toEqual([]);
    // id chuỗi (phiếu uuid)
    expect(
      dongMoiNhat([
        { id: "a", thay_cho: null },
        { id: "b", thay_cho: "a" },
      ]).map((d) => d.id),
    ).toEqual(["b"]);
  });

  it("ngayVN / thuTrongTuanVN theo giờ Asia/Ho_Chi_Minh", () => {
    // 17:30 UTC ngày 07/12 là 00:30 ngày 08/12 ở VN
    expect(ngayVN(new Date("2026-12-07T17:30:00Z"))).toBe("2026-12-08");
    expect(ngayVN(new Date("2026-12-07T16:59:59Z"))).toBe("2026-12-07");
    expect(thuTrongTuanVN("2026-12-07")).toBe(0); // thứ Hai
    expect(thuTrongTuanVN("2026-12-13")).toBe(6); // Chủ nhật
    expect(thuTrongTuanVN(new Date("2026-12-07T17:30:00Z"))).toBe(1); // thứ Ba ở VN
  });

  it("nhomKhoHomNay: 7 nhóm, 7 ngày liền đủ vòng mọi nhãn đúng 1 lần, lặp lại tuần sau", () => {
    const nhan = SAN_PHAM.map((sp) => sp.thuong_hieu);
    const tatCa = [...new Set(nhan)];
    const nhom = chiaNhomKho(nhan);
    expect(nhom).toHaveLength(7);
    const co = nhom.map((n) => n.length);
    expect(Math.max(...co) - Math.min(...co)).toBeLessThanOrEqual(1);

    const ngay = (d: number) => `2026-12-${String(d).padStart(2, "0")}`;
    // Bắt đầu từ thứ Năm 10/12 để kiểm 7 ngày liền bất kỳ (qua cả Chủ nhật)
    const daDem: string[] = [];
    for (let d = 10; d < 17; d++) daDem.push(...nhomKhoHomNay(nhan, ngay(d)));
    expect(daDem.sort()).toEqual([...tatCa].sort());
    // Tuần sau cùng thứ → cùng nhóm
    expect(nhomKhoHomNay(nhan, "2026-12-10")).toEqual(nhomKhoHomNay(nhan, "2026-12-17"));
    // Sắp theo tên: nhóm thứ Hai chứa nhãn đầu bảng chữ cái
    expect(nhomKhoHomNay(nhan, "2026-12-07")[0]).toBe(
      [...tatCa].sort((a, b) => a.localeCompare(b, "vi", { sensitivity: "base" }))[0],
    );
    // Nhận mốc giờ: tính theo ngày VN
    expect(nhomKhoHomNay(nhan, new Date("2026-12-07T17:30:00Z"))).toEqual(
      nhomKhoHomNay(nhan, "2026-12-08"),
    );
  });

  it("nhomKhoHomNay: ít hơn 7 nhãn vẫn đủ vòng (có ngày trống)", () => {
    const nhan = ["B", "A", "C", "A"];
    const tuan: string[] = [];
    for (let d = 7; d < 14; d++)
      tuan.push(...nhomKhoHomNay(nhan, `2026-12-${String(d).padStart(2, "0")}`));
    expect(tuan.sort()).toEqual(["A", "B", "C"]);
  });

  it("timSanPham: từ 2 ký tự, không dấu, tối đa 8, tìm theo tên + nhãn + barcode", () => {
    expect(timSanPham(SAN_PHAM, "")).toEqual([]);
    expect(timSanPham(SAN_PHAM, "l")).toEqual([]);
    expect(timSanPham(SAN_PHAM, " a ")).toEqual([]);

    const amp = timSanPham(SAN_PHAM, "lopoe amp");
    expect(amp.map((s) => s.id)).toEqual(["LOPOE-AMP"]);
    // Không dấu khớp tên có dấu
    expect(timSanPham(SAN_PHAM, "sua rua mat lopoe").map((s) => s.id)).toContain("LOPOE-CF");
    expect(timSanPham(SAN_PHAM, "SỮA RỬA MẶT lopoe").map((s) => s.id)).toContain("LOPOE-CF");

    expect(timSanPham(SAN_PHAM, "skinfood").length).toBe(8);

    const coBarcode = SAN_PHAM.find((s) => s.barcode);
    expect(coBarcode).toBeTruthy();
    expect(timSanPham(SAN_PHAM, coBarcode!.barcode!).map((s) => s.id)).toContain(coBarcode!.id);
  });
});
