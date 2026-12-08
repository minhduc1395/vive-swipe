/**
 * Hàm tính thuần của app "Ca làm việc" (WEB-023 J1). Không đọc DB, không đọc giờ hệ thống
 * trừ khi người gọi không truyền mốc giờ.
 */
import { chuanHoaTimKiem } from "@/lib/dinh-dang";
import type { CaTien, MenhGia } from "./types";

/** Thời gian được sửa sau khi xác nhận (giống trigger DB `interval '15 minutes'`). */
export const PHUT_DUOC_SUA = 15;
export const MS_DUOC_SUA = PHUT_DUOC_SUA * 60 * 1000;

/** Mệnh giá tiền giấy đếm ở két (đồng). Phần lẻ ghi vào khóa "khac". */
export const MENH_GIA_TIEN: readonly number[] = [
  500000, 200000, 100000, 50000, 20000, 10000,
];

const MUI_GIO_VN = "Asia/Ho_Chi_Minh";

function soNguyenKhongAm(x: unknown): number {
  const n = typeof x === "number" ? x : Number(x);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.trunc(n);
}

/** Tổng doanh thu ca theo POS = tiền mặt + thẻ + chuyển khoản + ví/khác − hoàn tiền. */
export function tongDoanhThuCa(
  tien: Pick<
    CaTien,
    "tien_mat_pos" | "the_pos" | "chuyen_khoan_pos" | "vi_khac_pos" | "hoan_tien_pos"
  >,
): number {
  return (
    (tien.tien_mat_pos ?? 0) +
    (tien.the_pos ?? 0) +
    (tien.chuyen_khoan_pos ?? 0) +
    (tien.vi_khac_pos ?? 0) -
    (tien.hoan_tien_pos ?? 0)
  );
}

/** Phần tiền hiện trên phiếu Giao ca / Kết ca từ BOD 09/12 (bỏ quỹ đầu, mệnh giá, chênh lệch, bill). */
export interface TienGon {
  tien_mat_pos: number;
  the_pos: number;
  chuyen_khoan_pos: number;
  vi_khac_pos: number;
  hoan_tien_pos: number;
  hoan_tien_mat: number;
  /** "Tổng tiền mặt hiện có" (lưu `tien_mat_thuc`). */
  tien_mat_thuc: number;
  hoa_don_do: string;
}

/**
 * Chuẩn hoá tiền đã lưu (kể cả phiếu cũ có mệnh giá, bill) về dạng gọn. Phiếu cũ chỉ đếm
 * theo mệnh giá mà chưa có `tien_mat_thuc` thì lấy tổng mệnh giá. Chưa có gì thì toàn 0.
 */
export function tienGonTuKho(t: Partial<CaTien> | null | undefined): TienGon {
  const so = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? Math.trunc(x) : 0);
  return {
    tien_mat_pos: so(t?.tien_mat_pos),
    the_pos: so(t?.the_pos),
    chuyen_khoan_pos: so(t?.chuyen_khoan_pos),
    vi_khac_pos: so(t?.vi_khac_pos),
    hoan_tien_pos: so(t?.hoan_tien_pos),
    hoan_tien_mat: so(t?.hoan_tien_mat),
    tien_mat_thuc:
      t?.tien_mat_thuc === null || t?.tien_mat_thuc === undefined
        ? tienMatTuMenhGia(t?.menh_gia)
        : so(t.tien_mat_thuc),
    hoa_don_do: typeof t?.hoa_don_do === "string" ? t.hoa_don_do : "",
  };
}

/** Tiền mặt đếm được từ số tờ mỗi mệnh giá + "khac" (đồng lẻ). Số âm/lỗi tính là 0. */
export function tienMatTuMenhGia(menhGia: MenhGia | null | undefined): number {
  if (!menhGia) return 0;
  let tong = 0;
  for (const mg of MENH_GIA_TIEN) {
    tong += mg * soNguyenKhongAm(menhGia[String(mg)]);
  }
  tong += soNguyenKhongAm(menhGia.khac);
  return tong;
}

/**
 * Khóa lạ trong `menh_gia` (không phải mệnh giá đếm ở két, không phải "khac").
 * Server từ chối thay vì bỏ qua im lặng (QA J1): tiền mặt thực chỉ cộng các khóa đã biết.
 */
export function khoaMenhGiaLa(menhGia: Record<string, unknown>): string[] {
  const hopLe = new Set([...MENH_GIA_TIEN.map(String), "khac"]);
  return Object.keys(menhGia).filter((k) => !hopLe.has(k));
}

/**
 * Chênh lệch két = tiền mặt thực − (quỹ đầu + tiền mặt POS − hoàn tiền mặt).
 * Giống cột tính `ca_tien.chenh_lech`: chưa đếm (tien_mat_thuc null) thì null.
 */
export function chenhLechKet(
  tien: Pick<CaTien, "tien_mat_thuc" | "quy_dau" | "tien_mat_pos" | "hoan_tien_mat">,
): number | null {
  if (tien.tien_mat_thuc === null || tien.tien_mat_thuc === undefined) return null;
  return (
    tien.tien_mat_thuc -
    ((tien.quy_dau ?? 0) + (tien.tien_mat_pos ?? 0) - (tien.hoan_tien_mat ?? 0))
  );
}

function sangMs(t: Date | string | number): number {
  return t instanceof Date ? t.getTime() : new Date(t).getTime();
}

/**
 * Còn sửa được không: trong 15 phút kể từ `luc` (đúng mốc 15:00 vẫn sửa được,
 * giống DB chỉ chặn khi `luc < now() - 15 phút`).
 */
export function conSuaDuoc(
  luc: Date | string | number,
  bayGio: Date | string | number = Date.now(),
): boolean {
  return sangMs(bayGio) - sangMs(luc) <= MS_DUOC_SUA;
}

/** Số giây còn được sửa (làm tròn lên), hết hạn thì 0. */
export function giayConSua(
  luc: Date | string | number,
  bayGio: Date | string | number = Date.now(),
): number {
  const conLai = MS_DUOC_SUA - (sangMs(bayGio) - sangMs(luc));
  if (conLai <= 0) return 0;
  return Math.min(PHUT_DUOC_SUA * 60, Math.ceil(conLai / 1000));
}

/** Bỏ các dòng đã bị dòng khác `thay_cho`: còn lại là số dùng để tính. Giữ thứ tự. */
export function dongMoiNhat<T extends { id: string | number; thay_cho: string | number | null }>(
  ds: readonly T[],
): T[] {
  const biThay = new Set<string>();
  for (const d of ds) {
    if (d.thay_cho !== null && d.thay_cho !== undefined) biThay.add(String(d.thay_cho));
  }
  return ds.filter((d) => !biThay.has(String(d.id)));
}

/** Ngày "YYYY-MM-DD" theo giờ Việt Nam. */
export function ngayVN(t: Date | string | number = Date.now()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: MUI_GIO_VN,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(sangMs(t)));
}

/** Thứ trong tuần theo giờ VN: 0 = thứ Hai … 6 = Chủ nhật. Nhận "YYYY-MM-DD" hoặc mốc giờ. */
export function thuTrongTuanVN(ngay: Date | string | number): number {
  const chuoi =
    typeof ngay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(ngay) ? ngay : ngayVN(ngay);
  const [y, m, d] = chuoi.split("-").map(Number);
  const cn0 = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = CN
  return (cn0 + 6) % 7;
}

/**
 * Chia nhãn hàng (bỏ trùng, sắp theo tên) thành 7 nhóm liền nhau, cỡ chênh nhau tối đa 1.
 * Nhóm i dành cho thứ i (0 = thứ Hai).
 */
export function chiaNhomKho(nhanHang: readonly string[]): string[][] {
  const ds = [...new Set(nhanHang.map((n) => n.trim()).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "vi", { sensitivity: "base" }),
  );
  const nhom: string[][] = [];
  for (let i = 0; i < 7; i++) {
    nhom.push(ds.slice(Math.floor((i * ds.length) / 7), Math.floor(((i + 1) * ds.length) / 7)));
  }
  return nhom;
}

/** Nhãn hàng cần đếm kho hôm nay (xoay vòng 7 ngày, đủ vòng mỗi tuần, theo ngày VN). */
export function nhomKhoHomNay(
  nhanHang: readonly string[],
  ngay: Date | string | number = Date.now(),
): string[] {
  return chiaNhomKho(nhanHang)[thuTrongTuanVN(ngay)];
}

export interface SanPhamTim {
  id: string;
  ten_hien_thi: string;
  ten_goc?: string | null;
  thuong_hieu: string;
  barcode: string | null;
}

export const SO_GOI_Y_TOI_DA = 8;

/**
 * Tìm sản phẩm khi gõ tên (không quét mã, QD-BOD-101): từ 2 ký tự, không dấu,
 * mỗi từ phải có trong tên, nhãn hoặc barcode. Tối đa 8 gợi ý.
 */
export function timSanPham<T extends SanPhamTim>(ds: readonly T[], chuoi: string): T[] {
  const q = chuanHoaTimKiem(chuoi ?? "");
  if (q.length < 2) return [];
  const tu = q.split(/\s+/).filter(Boolean);
  const kq: T[] = [];
  for (const sp of ds) {
    const noi = chuanHoaTimKiem(
      [sp.ten_hien_thi, sp.ten_goc ?? "", sp.thuong_hieu, sp.barcode ?? ""].join(" "),
    );
    if (tu.every((t) => noi.includes(t))) {
      kq.push(sp);
      if (kq.length >= SO_GOI_Y_TOI_DA) break;
    }
  }
  return kq;
}
