import ExcelJS from "exceljs";
import { beforeEach, describe, expect, it } from "vitest";
import * as QL from "@/app/nhan-vien/ca/quan-ly/actions";
import * as LS from "@/app/nhan-vien/ca/lich-su/actions";
import { actionMucChecklist, type KetQuaCa } from "@/app/nhan-vien/ca/actions";
import { datLaiKhoCaTam, datTaiKhoanThuTam, layKhoCa } from "@/lib/ca/kho-ca";
import { datLaiQuanLyTam } from "@/lib/ca/quan-ly/kho";
import { SHEET_CHI_TIET, SHEET_THEO_NGAY } from "@/lib/ca/quan-ly/excel";
import { congNgay } from "@/lib/ca/lich-truc";
import { ngayVN } from "@/lib/ca/tinh";
import type { CaPhieu, CaTienGhi, LoaiPhieu } from "@/lib/ca/types";

const NV = "thu:nhan_vien"; // dev-nv
const KHO = "thu:kho"; // dev-kho
const QT = "thu:quan_tri"; // dev

function chacChan<T>(kq: KetQuaCa<T>): T {
  if (!kq.ok) throw new Error(`Mong ok, nhận ${kq.ma}: ${kq.loi}`);
  return kq.data;
}

const TIEN_RONG: Omit<CaTienGhi, "phieu_id"> = {
  tien_mat_pos: 0,
  the_pos: 0,
  chuyen_khoan_pos: 0,
  vi_khac_pos: 0,
  hoan_tien_pos: 0,
  hoan_tien_mat: 0,
  so_hoa_don: null,
  bill_tu: null,
  bill_den: null,
  bill_huy: 0,
  ly_do_bill_huy: null,
  quy_dau: 0,
  menh_gia: {},
  tien_mat_thuc: null,
  ly_do_chenh_lech: null,
  hoa_don_do: null,
  tien_nop: 0,
  quy_ban_giao: null,
};

/** Tạo phiếu đã hoàn tất (kết ca / mở ca: xong; giao ca: nhận xong) kèm tiền. */
async function phieuXong(
  loai: LoaiPhieu,
  nguoi: string,
  tien: Partial<CaTienGhi> = {},
  sua: { ngay?: string; thay_cho?: string; nguoiNhan?: string } = {},
): Promise<CaPhieu> {
  const kho = layKhoCa();
  const p = await kho.taoPhieu({
    ngay: sua.ngay ?? ngayVN(),
    loai,
    nguoi_lap: nguoi,
    checklist: { "1": true },
    vat_tu: {},
    ghi_chu: null,
    thay_cho: sua.thay_cho ?? null,
  });
  await kho.luuTien({ ...TIEN_RONG, ...tien, phieu_id: p.id });
  const bay = new Date().toISOString();
  if (loai === "giao_ca") {
    await kho.capNhatPhieu(p.id, { trang_thai: "cho_nhan", hoan_tat_luc: bay }, "nhap");
    const x = await kho.capNhatPhieu(
      p.id,
      { trang_thai: "xong", nguoi_nhan: sua.nguoiNhan ?? "dev-kho", nhan_luc: bay },
      "cho_nhan",
    );
    return x!;
  }
  return (await kho.capNhatPhieu(p.id, { trang_thai: "xong", hoan_tat_luc: bay }, "nhap"))!;
}

beforeEach(() => {
  datLaiKhoCaTam();
  datLaiQuanLyTam();
});

describe("ca-quan-ly · quyền", () => {
  it("staff và token rỗng bị từ chối ở mọi action quản lý", async () => {
    const goi: Array<(t: string | null) => Promise<KetQuaCa<unknown>>> = [
      (t) => QL.actionDoanhThu(t),
      (t) => QL.actionXuatExcelDoanhThu(t),
      (t) => QL.actionCaiDat(t),
      (t) => QL.actionLuuChecklist(t, { loai_phieu: "mo_ca", noi_dung: "x", kieu: "tich", bat_buoc: false }),
      (t) => QL.actionAnHienChecklist(t, 1, false),
      (t) => QL.actionDoiThuTuChecklist(t, 1, 1),
      (t) => QL.actionLuuVatTu(t, { ten: "x", don_vi: null, ghi_chu_khi_thieu: false, kieu: "muc" }),
      (t) => QL.actionAnHienVatTu(t, 1, false),
      (t) => QL.actionDoiThuTuVatTu(t, 1, 1),
      (t) => QL.actionTimCauHinhSanPham(t, "lopoe"),
      (t) => QL.actionGhiChuNgay(t, ngayVN()),
      (t) => QL.actionCaTre(t),
      (t) => LS.actionNhatKy(t, "ca_phieu", "x"),
    ];
    for (const g of goi) {
      const nv = await g(NV);
      expect(nv.ok).toBe(false);
      if (!nv.ok) expect(nv.ma).toBe("khong_quyen");
      const kho = await g(KHO);
      expect(kho.ok).toBe(false);
      const rong = await g(null);
      expect(rong.ok).toBe(false);
      if (!rong.ok) expect(rong.ma).toBe("chua_dang_nhap");
    }
    // Không có gì bị ghi
    const cd = chacChan(await QL.actionCaiDat(QT));
    expect(cd.checklist.some((m) => m.noi_dung === "x")).toBe(false);
  });
});

describe("ca-quan-ly · doanh thu", () => {
  it("đúng bản mới nhất, bỏ huỷ và dữ liệu thử; có nút xem kèm thử", async () => {
    datTaiKhoanThuTam(["dev-kho"]);
    const goc = await phieuXong("ket_ca", "dev-nv", { tien_mat_pos: 999 });
    const thay = await phieuXong(
      "ket_ca",
      "dev-nv",
      { tien_mat_pos: 1_000_000, the_pos: 200_000, hoan_tien_pos: 50_000, tien_mat_thuc: 1_800_000, hoa_don_do: "Cty B" },
      { thay_cho: goc.id },
    );
    await phieuXong("giao_ca", "dev-nv", { chuyen_khoan_pos: 300_000 }, { nguoiNhan: "dev" });
    await phieuXong("ket_ca", "dev-kho", { tien_mat_pos: 7_000_000 }); // tài khoản thử
    await phieuXong("mo_ca", "dev-nv", { quy_dau: 500_000 });
    const kho = layKhoCa();
    const huy = await kho.taoPhieu({
      ngay: ngayVN(), loai: "ket_ca", nguoi_lap: "dev-nv", checklist: {}, vat_tu: {}, ghi_chu: null, thay_cho: thay.id,
    });
    await kho.capNhatPhieu(huy.id, { trang_thai: "huy", huy_boi: "dev-nv", hoan_tat_luc: new Date().toISOString() }, "nhap");

    const dt = chacChan(await QL.actionDoanhThu(QT));
    expect(dt.dong).toHaveLength(2);
    expect(dt.dong.map((d) => d.phieuId)).toContain(thay.id);
    expect(dt.dong.map((d) => d.phieuId)).not.toContain(goc.id);
    const k = dt.dong.find((d) => d.phieuId === thay.id)!;
    expect(k).toMatchObject({ tongDoanhThu: 1_150_000, tienMatHienCo: 1_800_000, hoaDonDo: "Cty B", trangThai: "xong" });
    expect(dt.tong.tongDoanhThu).toBe(1_450_000);
    expect(dt.theoNgay).toHaveLength(1);
    expect(dt.ten["dev-nv"]).toBeTruthy();

    const kem = chacChan(await QL.actionDoanhThu(QT, { kemThu: true }));
    expect(kem.dong).toHaveLength(3);
    expect(kem.dong.find((d) => d.laThu)?.tienMatPos).toBe(7_000_000);
    expect(kem.tong.tongDoanhThu).toBe(8_450_000);
  });

  it("khoảng ngày sai hoặc quá dài bị từ chối", async () => {
    expect((await QL.actionDoanhThu(QT, { tu: "2026-13-01" })).ok).toBe(false);
    expect((await QL.actionDoanhThu(QT, { tu: "2026-12-10", den: "2026-12-01" })).ok).toBe(false);
    expect((await QL.actionDoanhThu(QT, { tu: "2026-01-01", den: "2026-12-01" })).ok).toBe(false);
  });

  it("Excel 2 sheet, số đúng, định dạng #,##0, tên file theo khoảng", async () => {
    datTaiKhoanThuTam(["dev-kho"]);
    await phieuXong("giao_ca", "dev-nv", { tien_mat_pos: 1_000_000, the_pos: 250_000, tien_mat_thuc: 1_500_000, hoa_don_do: "MST 0101" }, { nguoiNhan: "dev" });
    await phieuXong("ket_ca", "dev", { tien_mat_pos: 2_000_000, vi_khac_pos: 100_000, hoan_tien_pos: 100_000 });
    await phieuXong("ket_ca", "dev-kho", { tien_mat_pos: 9_000_000 }); // thử: bỏ
    const homNay = ngayVN();
    const tu = congNgay(homNay, -2);
    const x = chacChan(await QL.actionXuatExcelDoanhThu(QT, { tu, den: homNay }));
    expect(x.tenFile).toBe(`VIVE-doanh-thu-${tu}-${homNay}.xlsx`);
    expect(x.soPhieu).toBe(2);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(Buffer.from(x.base64, "base64") as unknown as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual([SHEET_CHI_TIET, SHEET_THEO_NGAY]);
    const ct = wb.getWorksheet(SHEET_CHI_TIET)!;
    expect(ct.getRow(1).getCell(1).value).toBe("Ngày");
    expect(ct.getRow(1).getCell(10).value).toBe("Tổng doanh thu");
    expect(ct.getRow(1).getCell(11).value).toBe("Tổng tiền mặt hiện có");
    expect(ct.getRow(1).getCell(12).value).toBe("Hoá đơn đỏ cần xuất");
    expect(ct.rowCount).toBe(3);
    const giao = ct.getRow(2);
    expect(giao.getCell(2).value).toBe("Giao ca");
    expect(giao.getCell(5).value).toBe(1_000_000);
    expect(giao.getCell(10).value).toBe(1_250_000);
    expect(giao.getCell(11).value).toBe(1_500_000);
    expect(giao.getCell(12).value).toBe("MST 0101");
    expect(giao.getCell(13).value).toBe("Xong");
    expect(giao.getCell(5).numFmt).toBe("#,##0");
    expect(ct.getRow(3).getCell(10).value).toBe(2_000_000);

    const tn = wb.getWorksheet(SHEET_THEO_NGAY)!;
    expect(tn.rowCount).toBe(3); // tiêu đề + 1 ngày + tổng
    expect(tn.getRow(2).getCell(2).value).toBe(2);
    expect(tn.getRow(2).getCell(8).value).toBe(3_250_000);
    expect(tn.getRow(3).getCell(1).value).toBe("Tổng");
    expect(tn.getRow(3).getCell(8).value).toBe(3_250_000);
    expect(tn.getRow(3).getCell(8).numFmt).toBe("#,##0");
  });
});

describe("ca-quan-ly · cài đặt", () => {
  it("thêm / sửa / ẩn / đổi thứ tự checklist: phiếu mới dùng ngay", async () => {
    const moi = chacChan(
      await QL.actionLuuChecklist(QT, { loai_phieu: "mo_ca", noi_dung: "Kiểm máy lạnh", kieu: "tich", bat_buoc: true }),
    );
    let muc = chacChan(await actionMucChecklist(NV, "mo_ca"));
    expect(muc[muc.length - 1]).toMatchObject({ id: moi.id, noi_dung: "Kiểm máy lạnh", bat_buoc: true });

    chacChan(await QL.actionLuuChecklist(QT, { id: moi.id, loai_phieu: "mo_ca", noi_dung: "Kiểm điều hoà", kieu: "ghi_chu", bat_buoc: false }));
    chacChan(await QL.actionDoiThuTuChecklist(QT, moi.id, -1));
    muc = chacChan(await actionMucChecklist(NV, "mo_ca"));
    expect(muc[muc.length - 2]).toMatchObject({ id: moi.id, noi_dung: "Kiểm điều hoà", kieu: "ghi_chu", bat_buoc: false });

    chacChan(await QL.actionAnHienChecklist(QT, moi.id, false));
    muc = chacChan(await actionMucChecklist(NV, "mo_ca"));
    expect(muc.some((m) => m.id === moi.id)).toBe(false);
    // Không xoá: quản trị vẫn thấy mục đang ẩn
    const cd = chacChan(await QL.actionCaiDat(QT));
    expect(cd.checklist.find((m) => m.id === moi.id)?.dang_dung).toBe(false);

    expect((await QL.actionLuuChecklist(QT, { loai_phieu: "mo_ca", noi_dung: "  ", kieu: "tich", bat_buoc: true })).ok).toBe(false);
    expect((await QL.actionLuuChecklist(QT, { loai_phieu: "mo_ca", noi_dung: "a", kieu: "x" as never, bat_buoc: true })).ok).toBe(false);
  });

  it("vật tư: thêm, sửa, ghi chú khi thiếu, kiểu, thứ tự, ẩn; trùng tên bị từ chối", async () => {
    const v = chacChan(await QL.actionLuuVatTu(QT, { ten: "Khăn giấy", don_vi: "gói", ghi_chu_khi_thieu: false, kieu: "muc" }));
    chacChan(await QL.actionLuuVatTu(QT, { id: v.id, ten: "Khăn giấy ướt", don_vi: "gói", ghi_chu_khi_thieu: true, kieu: "muc" }));
    chacChan(await QL.actionDoiThuTuVatTu(QT, v.id, -1));
    chacChan(await QL.actionAnHienVatTu(QT, v.id, false));
    const ds = chacChan(await QL.actionCaiDat(QT)).vatTu;
    const sau = ds.find((x) => x.id === v.id)!;
    expect(sau).toMatchObject({ ten: "Khăn giấy ướt", ghi_chu_khi_thieu: true, dang_dung: false });
    expect(ds.indexOf(sau)).toBe(ds.length - 2);
    const trung = await QL.actionLuuVatTu(QT, { ten: "Sample", don_vi: null, ghi_chu_khi_thieu: false, kieu: "muc" });
    expect(trung.ok).toBe(false);
  });

  it("sản phẩm: tìm, lưu số chuẩn kệ, hệ số quy đổi, nhóm chủ lực", async () => {
    const ds = chacChan(await QL.actionTimCauHinhSanPham(QT, "lopoe"));
    expect(ds.length).toBeGreaterThan(0);
    const sp = ds[0];
    expect(sp.cauHinh.so_cai_moi_don_vi_pos).toBe(1);
    chacChan(
      await QL.actionLuuCauHinhSanPham(QT, {
        san_pham_id: sp.id,
        so_chuan_ke: 6,
        so_cai_moi_don_vi_pos: 4,
        nhom_chu_luc: true,
        ghi_chu: "Bán chạy",
      }),
    );
    const lai = chacChan(await QL.actionTimCauHinhSanPham(QT, "lopoe")).find((x) => x.id === sp.id)!;
    expect(lai.cauHinh).toMatchObject({ so_chuan_ke: 6, so_cai_moi_don_vi_pos: 4, nhom_chu_luc: true, ghi_chu: "Bán chạy" });
    expect(
      (await QL.actionLuuCauHinhSanPham(QT, { san_pham_id: sp.id, so_chuan_ke: null, so_cai_moi_don_vi_pos: 0, nhom_chu_luc: false, ghi_chu: null })).ok,
    ).toBe(false);
    expect(
      (await QL.actionLuuCauHinhSanPham(QT, { san_pham_id: "khong-co", so_chuan_ke: null, so_cai_moi_don_vi_pos: 1, nhom_chu_luc: false, ghi_chu: null })).ok,
    ).toBe(false);
  });

  it("ghi chú đầu ca theo ngày", async () => {
    const ngay = congNgay(ngayVN(), 1);
    expect(chacChan(await QL.actionGhiChuNgay(QT, ngay)).ghiChu).toBeNull();
    await layKhoCa().luuGhiChuNgay(ngay, "KM mua 2 tặng 1", "dev");
    expect(chacChan(await QL.actionGhiChuNgay(QT, ngay)).ghiChu).toBe("KM mua 2 tặng 1");
  });
});

describe("ca-quan-ly · ca trễ", () => {
  it("phiếu báo lệch hiện trong ca trễ", async () => {
    const kho = layKhoCa();
    const p = await kho.taoPhieu({ ngay: ngayVN(), loai: "giao_ca", nguoi_lap: "dev-nv", checklist: {}, vat_tu: {}, ghi_chu: null, thay_cho: null });
    const bay = new Date().toISOString();
    await kho.capNhatPhieu(p.id, { trang_thai: "cho_nhan", hoan_tat_luc: bay }, "nhap");
    await kho.capNhatPhieu(p.id, { trang_thai: "bao_lech", nguoi_nhan: "dev-kho", nhan_luc: bay, ly_do_lech: "Thiếu 2 hộp" }, "cho_nhan");
    const kq = chacChan(await QL.actionCaTre(QT));
    expect(kq.muc.find((m) => m.loai === "bao_lech")).toMatchObject({ phieuId: p.id, moTa: "Thiếu 2 hộp" });
  });
});

describe("ca-lich-su", () => {
  it("staff: 7 ngày gần nhất, chỉ xem, không thấy tài khoản thử; quản trị: mọi ngày + lọc", async () => {
    datTaiKhoanThuTam(["dev-kho"]);
    const homNay = ngayVN();
    const moi = await phieuXong("mo_ca", "dev-nv");
    const cu = await phieuXong("ket_ca", "dev-nv", {}, { ngay: congNgay(homNay, -8) });
    const thu = await phieuXong("ket_ca", "dev-kho");
    await layKhoCa().themDong("ca_dem_hang", {
      ngay: homNay, phieu_id: null, che_do: "ke", san_pham_id: (await QL.actionTimCauHinhSanPham(QT, "lopoe").then(chacChan))[0].id,
      so_luong: 5, nguoi: "dev-nv", thay_cho: null,
    });

    const nv = chacChan(await LS.actionLichSu(NV, { tu: "2020-01-01", den: homNay, nguoi: "dev-kho" }));
    expect(nv.laQuanTri).toBe(false);
    expect(nv.tu).toBe(congNgay(homNay, -6));
    const id = nv.muc.map((m) => m.id);
    expect(id).toContain(moi.id);
    expect(id).not.toContain(cu.id);
    expect(id).not.toContain(thu.id);
    expect(nv.muc.some((m) => m.loai === "dem")).toBe(true);
    expect(nv.nhanVien).toEqual([]);
    expect(nv.idThu).toEqual([]);

    const qt = chacChan(await LS.actionLichSu(QT, { tu: congNgay(homNay, -10), den: homNay }));
    expect(qt.muc.map((m) => m.id)).toEqual(expect.arrayContaining([moi.id, cu.id, thu.id]));
    expect(qt.muc.find((m) => m.id === thu.id)?.laThu).toBe(true);
    const loc = chacChan(await LS.actionLichSu(QT, { tu: congNgay(homNay, -10), den: homNay, loai: "phieu", nguoi: "dev-kho" }));
    expect(loc.muc.map((m) => m.id)).toEqual([thu.id]);

    // Chi tiết phiếu: staff không mở được phiếu cũ / phiếu thử; quản trị mở được + bình luận
    expect((await LS.actionChiTietPhieu(NV, cu.id)).ok).toBe(false);
    expect((await LS.actionChiTietPhieu(NV, thu.id)).ok).toBe(false);
    const ct = chacChan(await LS.actionChiTietPhieu(NV, moi.id));
    expect(ct.checklist[0]).toMatchObject({ id: "1", giaTri: "Đã làm" });
    expect(ct.tien?.tongDoanhThu).toBe(0);
    const ctQt = chacChan(await LS.actionChiTietPhieu(QT, cu.id));
    expect(ctQt.phieu.id).toBe(cu.id);
    // Nhật ký sửa (kho tạm ghi theo #212): lần hoàn tất phiếu, cũ → mới
    const nk = chacChan(await LS.actionNhatKy(QT, "ca_phieu", cu.id));
    expect(nk.some((n) => n.thayDoi.some((t) => t.cot === "trang_thai" && t.cu === "nhap" && t.moi === "xong"))).toBe(true);
  });
});
