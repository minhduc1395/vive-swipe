/**
 * Lịch trực tuần (#206): hàm thuần về ngày trong tuần. Lịch chỉ để xem ai trực (#207, BOD 09/12),
 * không cấp quyền; bỏ ô dán bảng Google Sheet.
 */
import type { CaLichTruc, VaiLichTruc } from "./types";

const MAU_NGAY = /^\d{4}-\d{2}-\d{2}$/;

export function laNgayHopLe(ngay: unknown): ngay is string {
  if (typeof ngay !== "string" || !MAU_NGAY.test(ngay)) return false;
  const d = new Date(`${ngay}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === ngay;
}

/** Cộng số ngày vào "YYYY-MM-DD". */
export function congNgay(ngay: string, so: number): string {
  const d = new Date(`${ngay}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + so);
  return d.toISOString().slice(0, 10);
}

/** Thứ Hai của tuần chứa `ngay`. */
export function thuHaiCuaTuan(ngay: string): string {
  const thu = new Date(`${ngay}T00:00:00Z`).getUTCDay(); // 0 = CN
  return congNgay(ngay, thu === 0 ? -6 : 1 - thu);
}

/** 7 ngày T2 → CN của tuần bắt đầu từ `thuHai`. */
export function ngayTrongTuan(thuHai: string): string[] {
  return Array.from({ length: 7 }, (_, i) => congNgay(thuHai, i));
}

export const TEN_THU = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

/** "dd/mm" từ "YYYY-MM-DD". */
export function ngayNgan(ngay: string): string {
  return `${ngay.slice(8, 10)}/${ngay.slice(5, 7)}`;
}

/** Lịch của 1 ô (ngày + vai): id nhân viên và ghi chú chung của ô. */
export function oLich(
  lich: readonly CaLichTruc[],
  ngay: string,
  vai: VaiLichTruc,
): { ids: string[]; ghiChu: string } {
  const ds = lich.filter((l) => l.ngay === ngay && l.vai === vai);
  return { ids: ds.map((l) => l.nhan_vien_id), ghiChu: ds.find((l) => l.ghi_chu)?.ghi_chu ?? "" };
}
