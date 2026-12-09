import { describe, expect, it } from "vitest";
import {
  caTre,
  cacNgay,
  congDoanhThu,
  doiThuTu,
  dongDoanhThu,
  gopLichSu,
  goiYQuyDoiPos,
  khacBiet,
  khoangMacDinh,
  phieuDoanhThu,
  thuTuCuoi,
} from "@/lib/ca/quan-ly/tinh";
import type { CaPhieu, CaTien, LoaiPhieu, TrangThaiPhieu } from "@/lib/ca/types";

let dem = 0;
function phieu(
  loai: LoaiPhieu,
  trang_thai: TrangThaiPhieu,
  sua: Partial<CaPhieu> = {},
): CaPhieu {
  dem += 1;
  return {
    id: `p${dem}`,
    ngay: "2026-12-10",
    loai,
    trang_thai,
    nguoi_lap: "a",
    nguoi_nhan: null,
    bat_dau_luc: "2026-12-10T02:00:00.000Z",
    hoan_tat_luc: trang_thai === "nhap" ? null : "2026-12-10T08:00:00.000Z",
    nhan_luc: null,
    checklist: {},
    vat_tu: {},
    ghi_chu: null,
    ly_do_lech: null,
    anh: [],
    thay_cho: null,
    tao_luc: `2026-12-10T0${dem % 10}:00:00.000Z`,
    huy_boi: null,
    ly_do_huy: null,
    ...sua,
  };
}

const TIEN = (s: Partial<CaTien>): Partial<CaTien> => ({
  tien_mat_pos: 0,
  the_pos: 0,
  chuyen_khoan_pos: 0,
  vi_khac_pos: 0,
  hoan_tien_pos: 0,
  ...s,
});

describe("ca-quan-ly · khoảng ngày", () => {
  it("mặc định 7 ngày tới hôm nay", () => {
    expect(khoangMacDinh("2026-12-10")).toEqual({ tu: "2026-12-04", den: "2026-12-10" });
    expect(cacNgay("2026-11-30", "2026-12-02")).toEqual(["2026-11-30", "2026-12-01", "2026-12-02"]);
  });
});

describe("ca-quan-ly · doanh thu", () => {
  it("bản mới nhất theo thay_cho, bỏ nháp / huỷ / mở ca / tài khoản thử", () => {
    const goc = phieu("ket_ca", "xong");
    const thay = phieu("ket_ca", "xong", { thay_cho: goc.id });
    const thayHuy = phieu("giao_ca", "huy", { thay_cho: "g1" });
    const g1 = phieu("giao_ca", "xong", { id: "g1", nguoi_nhan: "b" });
    const nhap = phieu("giao_ca", "nhap");
    const mo = phieu("mo_ca", "xong");
    const thu = phieu("ket_ca", "xong", { nguoi_lap: "t" });
    const ds = [goc, thay, thayHuy, g1, nhap, mo, thu];
    const idThu = new Set(["t"]);
    expect(phieuDoanhThu(ds, idThu).map((p) => p.id).sort()).toEqual([g1.id, thay.id].sort());
    expect(phieuDoanhThu(ds, idThu, true).map((p) => p.id)).toContain(thu.id);
  });

  it("dòng doanh thu: tổng POS, tiền mặt hiện có, hoá đơn đỏ, lệch; phiếu cũ chỉ có mệnh giá", () => {
    const p = phieu("giao_ca", "bao_lech", { ly_do_lech: "Thiếu 1 hộp", anh: ["drive:abcdefgh"], nguoi_nhan: "b" });
    const d = dongDoanhThu(
      p,
      TIEN({ tien_mat_pos: 1_000_000, the_pos: 500_000, chuyen_khoan_pos: 200_000, vi_khac_pos: 100_000, hoan_tien_pos: 50_000, tien_mat_thuc: 1_500_000, hoa_don_do: "Cty A" }),
      new Set(),
    );
    expect(d.tongDoanhThu).toBe(1_750_000);
    expect(d.tienMatHienCo).toBe(1_500_000);
    expect(d.hoaDonDo).toBe("Cty A");
    expect(d.trangThai).toBe("lech");
    expect(d.ghiChuLech).toBe("Thiếu 1 hộp");
    expect(d.nguoiNhan).toBe("b");

    const cu = dongDoanhThu(
      phieu("ket_ca", "xong"),
      TIEN({ tien_mat_pos: 300_000, tien_mat_thuc: null, menh_gia: { "100000": 3, khac: 5000 }, so_hoa_don: 12, bill_tu: "1" }),
      new Set(),
    );
    expect(cu.tienMatHienCo).toBe(305_000);
    expect(cu.hoaDonDo).toBe("");
    expect(dongDoanhThu(phieu("ket_ca", "xong"), null, new Set()).tongDoanhThu).toBe(0);
  });

  it("cộng theo ngày + tổng khoảng; tiền mặt cuối ngày lấy phiếu hoàn tất muộn nhất", () => {
    const a = dongDoanhThu(
      phieu("giao_ca", "xong", { ngay: "2026-12-09", hoan_tat_luc: "2026-12-09T08:00:00Z" }),
      TIEN({ tien_mat_pos: 100, tien_mat_thuc: 900 }),
      new Set(),
    );
    const b = dongDoanhThu(
      phieu("ket_ca", "xong", { ngay: "2026-12-09", hoan_tat_luc: "2026-12-09T15:00:00Z" }),
      TIEN({ tien_mat_pos: 200, the_pos: 50, tien_mat_thuc: 1200 }),
      new Set(),
    );
    const c = dongDoanhThu(phieu("ket_ca", "xong", { ngay: "2026-12-10" }), TIEN({ the_pos: 30 }), new Set());
    const { theoNgay, tong } = congDoanhThu([b, a, c]);
    expect(theoNgay.map((n) => n.ngay)).toEqual(["2026-12-09", "2026-12-10"]);
    expect(theoNgay[0]).toMatchObject({ soPhieu: 2, tienMatPos: 300, the: 50, tongDoanhThu: 350, tienMatCuoiNgay: 1200 });
    expect(tong).toMatchObject({ soPhieu: 3, tongDoanhThu: 380 });
  });
});

describe("ca-quan-ly · ca trễ", () => {
  const idThu = new Set(["t"]);
  // 2026-12-10 23:00 giờ VN
  const bayGio = "2026-12-10T16:00:00.000Z";

  it("mở ca sau 10:05, chưa kết ca, nhận ca chậm, báo lệch; bỏ huỷ và thử", () => {
    const ds = [
      phieu("mo_ca", "xong", { hoan_tat_luc: "2026-12-10T03:20:00.000Z" }), // 10:20
      phieu("giao_ca", "xong", {
        hoan_tat_luc: "2026-12-10T08:00:00.000Z",
        nhan_luc: "2026-12-10T08:45:00.000Z",
        nguoi_nhan: "b",
      }),
      phieu("giao_ca", "bao_lech", {
        hoan_tat_luc: "2026-12-10T09:00:00.000Z",
        nhan_luc: "2026-12-10T09:10:00.000Z",
        nguoi_nhan: "b",
        ly_do_lech: "Thiếu tiền",
      }),
      phieu("ket_ca", "huy"),
      phieu("mo_ca", "xong", { nguoi_lap: "t", hoan_tat_luc: "2026-12-10T05:00:00.000Z" }),
    ];
    const kq = caTre(ds, { tu: "2026-12-10", den: "2026-12-10", bayGio, idThu });
    expect(kq.map((m) => m.loai).sort()).toEqual(["bao_lech", "chua_ket_ca", "mo_ca_tre", "nhan_ca_cham"]);
    expect(kq.find((m) => m.loai === "mo_ca_tre")?.moTa).toBe("Hoàn tất lúc 10:20");
    expect(kq.find((m) => m.loai === "nhan_ca_cham")?.moTa).toBe("Nhận sau 45 phút");
  });

  it("đúng giờ thì không trễ; hôm nay chưa tới 21:45 thì chưa báo chưa kết; ngày trống báo chưa mở", () => {
    const ds = [
      phieu("mo_ca", "xong", { ngay: "2026-12-08", hoan_tat_luc: "2026-12-08T02:50:00.000Z" }),
      phieu("ket_ca", "xong", { ngay: "2026-12-08", hoan_tat_luc: "2026-12-08T14:30:00.000Z" }),
      phieu("mo_ca", "xong", { ngay: "2026-12-10", hoan_tat_luc: "2026-12-10T02:59:00.000Z" }),
      phieu("giao_ca", "cho_nhan", { ngay: "2026-12-10", hoan_tat_luc: "2026-12-10T05:00:00.000Z" }),
    ];
    // 12:20 giờ VN ngày 10
    const kq = caTre(ds, { tu: "2026-11-27", den: "2026-12-10", bayGio: "2026-12-10T05:20:00.000Z", idThu });
    expect(kq.filter((m) => m.ngay === "2026-12-08")).toEqual([]);
    expect(kq.filter((m) => m.ngay === "2026-12-09").map((m) => m.loai)).toEqual(["chua_mo_ca", "chua_ket_ca"]);
    expect(kq.filter((m) => m.ngay === "2026-12-10").map((m) => m.loai)).toEqual([]);
    // Ngày trước ngày đầu có phiếu không xét
    expect(kq.some((m) => m.ngay < "2026-12-08")).toBe(false);
    // 13:00 giờ VN: giao ca chờ nhận quá 30 phút
    const sau = caTre(ds, { tu: "2026-12-10", den: "2026-12-10", bayGio: "2026-12-10T06:00:00.000Z", idThu });
    expect(sau.map((m) => m.moTa)).toEqual(["Đang chờ nhận 60 phút"]);
  });
});

describe("ca-quan-ly · lịch sử", () => {
  it("gộp phiếu + dòng, gạch ngang bản bị thay và phiếu huỷ, lọc thử / loại / người", () => {
    const p1 = phieu("mo_ca", "xong", { id: "x1" });
    const p2 = phieu("mo_ca", "xong", { id: "x2", thay_cho: "x1" });
    const huy = phieu("giao_ca", "huy", { id: "x3" });
    const thu = phieu("ket_ca", "xong", { id: "x4", nguoi_lap: "t" });
    const dongChung = { ngay: "2026-12-10", phieu_id: null, sua_luc: null };
    const du = {
      phieu: [p1, p2, huy, thu],
      dem: [
        { ...dongChung, id: 1, che_do: "ke" as const, san_pham_id: "s", so_luong: 3, nguoi: "a", luc: "2026-12-10T03:00:00Z", thay_cho: null },
        { ...dongChung, id: 2, che_do: "ke" as const, san_pham_id: "s", so_luong: 4, nguoi: "a", luc: "2026-12-10T03:30:00Z", thay_cho: 1 },
      ],
      xuatNhap: [
        { ...dongChung, id: 3, chieu: "ra_ke" as const, san_pham_id: "s", so_luong: 1, ghi_chu: null, nguoi: "b", luc: "2026-12-10T04:00:00Z", thay_cho: null },
        { ...dongChung, id: 4, chieu: "nhap_kho" as const, san_pham_id: "s", so_luong: 9, ghi_chu: "NCC", nguoi: "t", luc: "2026-12-10T05:00:00Z", thay_cho: null },
      ],
      loi: [
        { ...dongChung, id: 5, loai: "loi_nsx" as const, san_pham_id: "s", so_luong: 1, anh_path: "drive:abcdefgh", so_hoa_don: "7", ghi_chu: null, nguoi: "a", luc: "2026-12-10T06:00:00Z", thay_cho: null },
      ],
    };
    const idThu = new Set(["t"]);
    const staff = gopLichSu(du, { idThu, thayThu: false });
    expect(staff.some((m) => m.laThu)).toBe(false);
    expect(staff).toHaveLength(7);
    expect(staff[0].luc >= staff[staff.length - 1].luc).toBe(true);
    expect(staff.find((m) => m.id === "x1")?.biThay).toBe(true);
    expect(staff.find((m) => m.id === "x2")?.biThay).toBe(false);
    expect(staff.find((m) => m.id === "x3")?.daHuy).toBe(true);
    expect(staff.find((m) => m.bang === "ca_dem_hang" && m.id === "1")?.biThay).toBe(true);
    expect(staff.find((m) => m.loai === "loi")?.ghiChu).toBe("HĐ 7");

    const qt = gopLichSu(du, { idThu, thayThu: true });
    expect(qt).toHaveLength(9);
    expect(gopLichSu(du, { idThu, thayThu: true, loai: "nhan" }).map((m) => m.id)).toEqual(["4"]);
    expect(gopLichSu(du, { idThu, thayThu: true, nguoi: "b" }).map((m) => m.id)).toEqual(["3"]);
  });

  it("nhật ký: chỉ cột đổi, bỏ cột kỹ thuật", () => {
    expect(
      khacBiet(
        { so_luong: 3, ghi_chu: null, sua_luc: "a", checklist: { "1": true } },
        { so_luong: 5, ghi_chu: null, sua_luc: "b", checklist: { "1": false } },
      ),
    ).toEqual([
      { cot: "checklist", cu: '{"1":true}', moi: '{"1":false}' },
      { cot: "so_luong", cu: "3", moi: "5" },
    ]);
    expect(khacBiet(null, { a: 1 })).toEqual([{ cot: "a", cu: "—", moi: "1" }]);
  });
});

describe("ca-quan-ly · cài đặt", () => {
  it("đổi thứ tự lên / xuống, đánh lại 10, 20…", () => {
    const ds = [
      { id: 1, thu_tu: 10 },
      { id: 2, thu_tu: 20 },
      { id: 3, thu_tu: 30 },
    ];
    expect(doiThuTu(ds, 3, -1)).toEqual([
      { id: 3, thu_tu: 20 },
      { id: 2, thu_tu: 30 },
    ]);
    expect(doiThuTu(ds, 1, -1)).toEqual([]);
    expect(doiThuTu(ds, 3, 1)).toEqual([]);
    // Thứ tự trùng: đánh lại cả nhóm
    expect(doiThuTu([{ id: 5, thu_tu: 0 }, { id: 6, thu_tu: 0 }], 5, 1)).toEqual([
      { id: 6, thu_tu: 10 },
      { id: 5, thu_tu: 20 },
    ]);
    expect(thuTuCuoi(ds)).toBe(40);
    expect(thuTuCuoi([])).toBe(10);
  });

  it("gợi ý hệ số quy đổi POS cho mặt nạ hộp 4 miếng / 4ea", () => {
    expect(goiYQuyDoiPos({ quy_cach: "Hộp 4 miếng" })).toBe(4);
    expect(goiYQuyDoiPos({ quy_cach: "25ml/4ea" })).toBe(4);
    expect(goiYQuyDoiPos({ quy_cach: "25ml / 4ea" })).toBe(4);
    expect(goiYQuyDoiPos({ quy_cach: "150ml" })).toBeNull();
    expect(goiYQuyDoiPos({ quy_cach: null })).toBeNull();
  });
});
