/**
 * Xuất Excel doanh thu (#195): sheet "Chi tiết" (mỗi dòng 1 phiếu) + sheet "Theo ngày".
 * Số tiền định dạng `#,##0`, cột tiếng Việt. Dùng `exceljs` có sẵn.
 */
import ExcelJS from "exceljs";
import { linkAnhDrive } from "@/lib/ca/anh";
import { TEN_TRANG_THAI_DOANH_THU, congDoanhThu, type DongDoanhThu } from "./tinh";
import type { DongDoiChieuPos, MaPosKhongKhop } from "./pos-tinh";

export const SHEET_CHI_TIET = "Chi tiết";
export const SHEET_THEO_NGAY = "Theo ngày";
export const SHEET_DOI_CHIEU_POS = "Đối chiếu POS";
export const SHEET_MA_CHUA_KHOP = "Mã chưa khớp";
const DINH_DANG_SO = "#,##0";

export function tenFileDoanhThu(tu: string, den: string): string {
  return `VIVE-doanh-thu-${tu}-${den}.xlsx`;
}

export function tenFileDoiChieuPos(ngay: string): string {
  return `VIVE-doi-chieu-pos-${ngay}.xlsx`;
}

function gioNgayVi(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const parts = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour12: false,
  }).formatToParts(d);
  const lay = (k: string) => parts.find((p) => p.type === k)?.value ?? "";
  return `${lay("hour")}:${lay("minute")} ${lay("day")}/${lay("month")}/${lay("year")}`;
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

/** Tạo file Excel đối chiếu tồn POS với app Ca. `ten`: id nhân viên → tên. */
export async function taoExcelDoiChieuPos(
  dong: readonly DongDoiChieuPos[],
  khongKhop: readonly MaPosKhongKhop[],
  ten: Readonly<Record<string, string>>,
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "VIVE";
  wb.created = new Date();

  const ws = wb.addWorksheet(SHEET_DOI_CHIEU_POS);
  ws.columns = [
    { header: "Tên sản phẩm", key: "ten", width: 34 },
    { header: "Thương hiệu", key: "thuongHieu", width: 16 },
    { header: "Barcode", key: "barcode", width: 18 },
    { header: "Tồn POS", key: "tonPos", width: 12, style: { numFmt: DINH_DANG_SO } },
    { header: "Hệ số", key: "heSo", width: 10, style: { numFmt: DINH_DANG_SO } },
    { header: "Tồn POS quy đổi", key: "posQuyDoi", width: 16, style: { numFmt: DINH_DANG_SO } },
    { header: "Quầy", key: "quay", width: 10, style: { numFmt: DINH_DANG_SO } },
    { header: "Kho", key: "kho", width: 10, style: { numFmt: DINH_DANG_SO } },
    { header: "Tổng app", key: "tongApp", width: 12, style: { numFmt: DINH_DANG_SO } },
    { header: "Lệch", key: "lech", width: 12, style: { numFmt: DINH_DANG_SO } },
    { header: "Trạng thái đếm", key: "trangThai", width: 14 },
    { header: "Cập nhật gần nhất", key: "capNhat", width: 28 },
  ];

  for (const d of dong) {
    const row = ws.addRow({
      ten: d.ten,
      thuongHieu: d.thuong_hieu,
      barcode: d.barcode ?? d.ma_hang_pos ?? "",
      tonPos: d.ton_pos,
      heSo: d.he_so,
      posQuyDoi: d.ton_pos_quy_doi,
      quay: d.quay,
      kho: d.kho,
      tongApp: d.tong_app,
      lech: d.lech,
      trangThai: d.chua_dem ? "Chưa đếm" : "Đã đếm",
      capNhat: d.chua_dem
        ? "Chưa đếm"
        : d.cap_nhat_luc
          ? `${gioNgayVi(d.cap_nhat_luc)} · ${d.cap_nhat_nguoi ? (ten[d.cap_nhat_nguoi] ?? "Nhân viên") : "—"}`
          : "",
    });
    if (d.lech !== 0) {
      row.getCell("lech").font = { bold: true, color: { argb: "FFB91C1C" } };
    }
  }
  kieuTieuDe(ws);

  const kk = wb.addWorksheet(SHEET_MA_CHUA_KHOP);
  kk.columns = [
    { header: "Mã hàng POS", key: "maHang", width: 28 },
    { header: "Tồn POS", key: "ton", width: 12, style: { numFmt: DINH_DANG_SO } },
  ];
  for (const item of khongKhop) {
    kk.addRow({ maHang: item.ma_hang, ton: item.ton });
  }
  kieuTieuDe(kk);

  return Buffer.from(await wb.xlsx.writeBuffer());
}
