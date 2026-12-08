/**
 * Tài khoản thử tách riêng (#206, BOD 09/12). Hàm thuần, lọc ở server.
 * - Nhân viên thật (không phải quản trị, không phải tài khoản thử): không thấy gì do tài khoản thử tạo / nhận.
 * - Tài khoản thử: thấy dữ liệu của mình + dữ liệu thật (chỉ đọc).
 * - Quản trị: thấy tất cả.
 * "Thế giới" của 1 người: `thu` nếu là tài khoản thử, còn lại `that`. Chuỗi ca, quyền, số tổng
 * chỉ tính trong 1 thế giới.
 */
import type { CaPhieu } from "./types";

export interface NguoiXem {
  id: string;
  laQuanTri: boolean;
  laThu: boolean;
}

/** Người xem này có thấy dữ liệu của tài khoản thử không. */
export function thayDuLieuThu(xem: NguoiXem): boolean {
  return xem.laQuanTri || xem.laThu;
}

/** Phiếu do tài khoản thử lập hoặc nhận. */
export function laPhieuThu(
  p: Pick<CaPhieu, "nguoi_lap" | "nguoi_nhan">,
  idThu: ReadonlySet<string>,
): boolean {
  return idThu.has(p.nguoi_lap) || (p.nguoi_nhan !== null && idThu.has(p.nguoi_nhan));
}

/** Phiếu người xem được thấy. */
export function locPhieuChoNguoiXem<T extends Pick<CaPhieu, "nguoi_lap" | "nguoi_nhan">>(
  ds: readonly T[],
  xem: NguoiXem,
  idThu: ReadonlySet<string>,
): T[] {
  if (thayDuLieuThu(xem)) return [...ds];
  return ds.filter((p) => !laPhieuThu(p, idThu));
}

/** Dòng (đếm hàng, xuất nhập kho, hàng lỗi, bình luận: có cột `nguoi`) người xem được thấy. */
export function locDongChoNguoiXem<T extends { nguoi: string }>(
  ds: readonly T[],
  xem: NguoiXem,
  idThu: ReadonlySet<string>,
): T[] {
  if (thayDuLieuThu(xem)) return [...ds];
  return ds.filter((d) => !idThu.has(d.nguoi));
}

/**
 * Phiếu thuộc thế giới của người xem: tài khoản thử → phiếu thử; còn lại (kể cả quản trị) →
 * phiếu thật. Dùng để tính thẻ Hôm nay, người đang trong ca, quyền, doanh thu.
 */
export function phieuCungTheGioi<T extends Pick<CaPhieu, "nguoi_lap" | "nguoi_nhan">>(
  ds: readonly T[],
  laThu: boolean,
  idThu: ReadonlySet<string>,
): T[] {
  return ds.filter((p) => laPhieuThu(p, idThu) === laThu);
}

/** Dòng dùng để tính số tổng / tồn: mặc định bỏ dòng của tài khoản thử. */
export function dongDeTinh<T extends { nguoi: string }>(
  ds: readonly T[],
  idThu: ReadonlySet<string>,
  kemThu = false,
): T[] {
  return kemThu ? [...ds] : ds.filter((d) => !idThu.has(d.nguoi));
}
