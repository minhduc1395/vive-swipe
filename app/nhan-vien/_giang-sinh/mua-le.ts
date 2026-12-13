/**
 * Mùa Giáng sinh cho khu nhân viên (/nhan-vien) và quản trị (/quan-tri). BOD 13/12/2026.
 *
 * TẮT SAU LỄ: không cần làm gì. Trang trí tự tắt từ 00:00 ngày 27/12/2026 (giờ Việt Nam).
 * Muốn tắt sớm: đổi BAT_GIANG_SINH thành false rồi deploy.
 * Muốn gỡ hẳn: xoá thư mục này, xoá app/nhan-vien/layout.tsx, bỏ KhungGiangSinh trong app/quan-tri/layout.tsx.
 *
 * Trang trí chỉ nằm trong thư mục này (CSS riêng, hình vẽ SVG tự vẽ), không sửa màu hay bố cục chung của web.
 */
export const BAT_GIANG_SINH: boolean = true;

/** Tính cả mốc đầu, không tính mốc cuối. Giờ Việt Nam (UTC+7). */
export const GIANG_SINH_TU = "2026-12-01T00:00:00+07:00";
export const GIANG_SINH_DEN = "2026-12-27T00:00:00+07:00";

const MOT_NGAY = 24 * 60 * 60 * 1000;
const LECH_GIO_VN = 7 * 60 * 60 * 1000;

export function dangMuaGiangSinh(luc: Date = new Date()): boolean {
  if (!BAT_GIANG_SINH) return false;
  const t = luc.getTime();
  return t >= Date.parse(GIANG_SINH_TU) && t < Date.parse(GIANG_SINH_DEN);
}

/** Số ngày (theo lịch Việt Nam) còn lại tới 25/12 của năm đang xét. 0 = đúng ngày, âm = đã qua. */
export function soNgayDenGiangSinh(luc: Date = new Date()): number {
  const vn = new Date(luc.getTime() + LECH_GIO_VN);
  const homNay = Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate());
  const giangSinh = Date.UTC(vn.getUTCFullYear(), 11, 25);
  return Math.round((giangSinh - homNay) / MOT_NGAY);
}

export interface LoiChucGiangSinh {
  /** Câu chính, luôn hiện. */
  chinh: string;
  /** Câu phụ, ẩn trên điện thoại hẹp. */
  phu: string;
}

export function loiChucGiangSinh(luc: Date = new Date()): LoiChucGiangSinh {
  const n = soNgayDenGiangSinh(luc);
  if (n > 1) return { chinh: `Còn ${n} ngày nữa là Giáng sinh`, phu: "An lành nhé, cả nhà VIVE" };
  if (n === 1) return { chinh: "Mai là Giáng sinh rồi", phu: "An lành nhé, cả nhà VIVE" };
  if (n === 0) return { chinh: "Giáng sinh vui vẻ, cả nhà VIVE", phu: "Cảm ơn cả nhà đã trực quầy hôm nay" };
  return { chinh: "Giáng sinh an lành, cả nhà VIVE", phu: "Cảm ơn cả nhà một mùa lễ thật ấm" };
}
