/**
 * Xuất Excel doanh thu (#195): sheet "Chi tiết" (mỗi dòng 1 phiếu) + sheet "Theo ngày".
 * Số tiền định dạng `#,##0`, cột tiếng Việt. Dùng `exceljs` có sẵn.
 */
import ExcelJS from "exceljs";
import { linkAnhDrive } from "@/lib/ca/anh";
import { TEN_TRANG_THAI_DOANH_THU, congDoanhThu, type DongDoanhThu } from "./tinh";

export const SHEET_CHI_TIET = "Chi tiết";
export const SHEET_THEO_NGAY = "Theo ngày";
const DINH_DANG_SO = "#,##0";

export function tenFileDoanhThu(tu: string, den: string): string {
  return `VIVE-doanh-thu-${tu}-${den}.xlsx`;
}

function ngayVi(ngay: string): string {
  return `${ngay.slice(8, 10)}/${ngay.slice(5, 7)}/${ngay.slice(0, 4)}`;
}

function kieuTieuDe(ws: ExcelJS.Worksheet): void {
  const dong = ws.getRow(1);
  dong.font = { bold: true };
  dong.alignment = { vertical: "middle", wrapText: true };
  ws.views = [{ state: "frozen", ySplit: 1 }];
}

/** Tạo file Excel doanh thu. `ten`: id nhân viên → tên. */
export async function taoExcelDoanhThu(
  dong: readonly DongDoanhThu[],
  ten: Readonly<Record<string, string>>,
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "VIVE";
  wb.created = new Date();

  const ct = wb.addWorksheet(SHEET_CHI_TIET);
  ct.columns = [
    { header: "Ngày", key: "ngay", width: 12 },
    { header: "Loại", key: "loai", width: 10 },
    { header: "Người bàn giao", key: "giao", width: 20 },
    { header: "Người nhận", key: "nhan", width: 20 },
    { header: "Tiền mặt POS", key: "tm", width: 14, style: { numFmt: DINH_DANG_SO } },
    { header: "Thẻ", key: "the", width: 14, style: { numFmt: DINH_DANG_SO } },
    { header: "Chuyển khoản", key: "ck", width: 14, style: { numFmt: DINH_DANG_SO } },
    { header: "Ví/khác", key: "vi", width: 14, style: { numFmt: DINH_DANG_SO } },
    { header: "Hoàn tiền", key: "hoan", width: 14, style: { numFmt: DINH_DANG_SO } },
    { header: "Tổng doanh thu", key: "tong", width: 16, style: { numFmt: DINH_DANG_SO } },
    { header: "Tổng tiền mặt hiện có", key: "hienCo", width: 18, style: { numFmt: DINH_DANG_SO } },
    { header: "Hoá đơn đỏ cần xuất", key: "hdd", width: 24 },
    { header: "Trạng thái", key: "tt", width: 12 },
    { header: "Ghi chú", key: "ghiChu", width: 30 },
    { header: "Ảnh", key: "anh", width: 40 },
  ];
  for (const d of dong) {
    ct.addRow({
      ngay: ngayVi(d.ngay),
      loai: d.loai === "ket_ca" ? "Kết ca" : "Giao ca",
      giao: (ten[d.nguoiBanGiao] ?? "Nhân viên") + (d.laThu ? " (THỬ)" : ""),
      nhan: d.nguoiNhan ? ten[d.nguoiNhan] ?? "Nhân viên" : "",
      tm: d.tienMatPos,
      the: d.the,
      ck: d.chuyenKhoan,
      vi: d.viKhac,
      hoan: d.hoanTien,
      tong: d.tongDoanhThu,
      hienCo: d.tienMatHienCo,
      hdd: d.hoaDonDo,
      tt: TEN_TRANG_THAI_DOANH_THU[d.trangThai],
      ghiChu: d.ghiChuLech ?? "",
      anh: d.anh.map((a) => linkAnhDrive(a)).filter(Boolean).join("\n"),
    });
  }
  kieuTieuDe(ct);

  const { theoNgay, tong } = congDoanhThu(dong);
  const tn = wb.addWorksheet(SHEET_THEO_NGAY);
  tn.columns = [
    { header: "Ngày", key: "ngay", width: 12 },
    { header: "Số phiếu", key: "so", width: 10 },
    { header: "Tiền mặt POS", key: "tm", width: 14, style: { numFmt: DINH_DANG_SO } },
    { header: "Thẻ", key: "the", width: 14, style: { numFmt: DINH_DANG_SO } },
    { header: "Chuyển khoản", key: "ck", width: 14, style: { numFmt: DINH_DANG_SO } },
    { header: "Ví/khác", key: "vi", width: 14, style: { numFmt: DINH_DANG_SO } },
    { header: "Hoàn tiền", key: "hoan", width: 14, style: { numFmt: DINH_DANG_SO } },
    { header: "Tổng doanh thu", key: "tong", width: 16, style: { numFmt: DINH_DANG_SO } },
    { header: "Tiền mặt hiện có cuối ngày", key: "cuoi", width: 20, style: { numFmt: DINH_DANG_SO } },
  ];
  for (const n of theoNgay) {
    tn.addRow({
      ngay: ngayVi(n.ngay),
      so: n.soPhieu,
      tm: n.tienMatPos,
      the: n.the,
      ck: n.chuyenKhoan,
      vi: n.viKhac,
      hoan: n.hoanTien,
      tong: n.tongDoanhThu,
      cuoi: n.tienMatCuoiNgay,
    });
  }
  const dongTong = tn.addRow({
    ngay: "Tổng",
    so: tong.soPhieu,
    tm: tong.tienMatPos,
    the: tong.the,
    ck: tong.chuyenKhoan,
    vi: tong.viKhac,
    hoan: tong.hoanTien,
    tong: tong.tongDoanhThu,
  });
  dongTong.font = { bold: true };
  kieuTieuDe(tn);

  return Buffer.from(await wb.xlsx.writeBuffer());
}
