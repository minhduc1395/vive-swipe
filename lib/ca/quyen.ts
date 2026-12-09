/**
 * Quyền theo ca (#206, sửa #207 · BOD 09/12). Hàm thuần; server gọi để chặn, giao diện gọi để ẩn nút.
 *
 * Lịch trực chỉ để xem (BOD 09/12 trưa): KHÔNG dùng lịch để cấp quyền. Quyền chỉ theo người đang
 * trong ca (chuỗi phiếu của ngày, xem `nguoiDangTrongCa`) + quản trị.
 * - Mở ca: mọi nhân viên được bắt đầu (tài khoản thử làm trong thế giới thử của nó; phiếu nháp của
 *   người khác thì dùng "Tiếp nhận phiếu này").
 * - Giao ca: người lập = người đang trong ca (hoặc quản trị).
 * - Nhận ca: bất kỳ nhân viên nào khác người giao.
 * - Kết ca: người đang trong ca (hoặc quản trị).
 * - Sửa tồn hàng (#207): người đang trong ca (hoặc quản trị).
 */
import { nguoiDangTrongCa } from "./hien-thi";
import type { CaPhieu, LoaiPhieu } from "./types";

export interface NguoiCa {
  id: string;
  laQuanTri: boolean;
  laThu: boolean;
}

export interface QuyenCa {
  duoc: boolean;
  /** Câu báo khi không được làm (vd "Ca này do Như Ý phụ trách"). */
  lyDo: string | null;
  /** Id người phụ trách việc này (người đang trong ca). */
  phuTrach: string[];
}

export interface BoiCanhCa {
  /** Phiếu trong ngày, đúng thế giới của người làm (thật / thử). */
  phieu: readonly CaPhieu[];
  /** Tên nhân viên theo id, để ghép câu báo. */
  ten?: Readonly<Record<string, string>>;
}

function cauPhuTrach(ids: readonly string[], ten: BoiCanhCa["ten"]): string {
  if (ids.length === 0) return "Chưa tới lượt ca này";
  return `Ca này do ${ids.map((id) => ten?.[id] ?? "người khác").join(", ")} phụ trách`;
}

const DUOC: QuyenCa = { duoc: true, lyDo: null, phuTrach: [] };

function tuChoi(phuTrach: string[], ten: BoiCanhCa["ten"], lyDo?: string): QuyenCa {
  return { duoc: false, lyDo: lyDo ?? cauPhuTrach(phuTrach, ten), phuTrach };
}

/** Quyền bắt đầu / tiếp nhận / làm phiếu `loai` của `nguoi`. */
export function quyenTheoCa(loai: LoaiPhieu, nguoi: NguoiCa, bc: BoiCanhCa): QuyenCa {
  if (loai === "mo_ca") return DUOC;
  const trongCa = nguoiDangTrongCa(bc.phieu);
  const phuTrach = trongCa.id ? [trongCa.id] : [];
  if (nguoi.laQuanTri || (trongCa.id !== null && trongCa.id === nguoi.id))
    return { ...DUOC, phuTrach };
  if (!trongCa.id) {
    if (loai === "giao_ca")
      return tuChoi([], bc.ten, trongCa.daKetCa ? "Đã kết ca, không giao ca nữa" : "Chưa mở ca, chưa giao ca được");
    return tuChoi([], bc.ten, trongCa.daKetCa ? "Hôm nay đã kết ca" : "Chưa mở ca, chưa kết ca được");
  }
  return tuChoi(phuTrach, bc.ten);
}

/** Quyền nhận 1 phiếu giao ca đang chờ nhận: bất kỳ ai khác người giao. */
export function quyenNhanCa(phieu: Pick<CaPhieu, "nguoi_lap">, nguoi: NguoiCa): QuyenCa {
  if (phieu.nguoi_lap === nguoi.id) return tuChoi([], undefined, "Người giao ca không tự nhận ca");
  return DUOC;
}

export const CAU_CHI_NGUOI_TRONG_CA = "Chỉ người đang trong ca được sửa";

/** Quyền sửa tồn hàng (đếm, lấy ra kệ, nhận hàng, hàng lỗi) — #207. */
export function quyenSuaTonHang(nguoi: NguoiCa, phieuNgay: readonly CaPhieu[]): QuyenCa {
  const trongCa = nguoiDangTrongCa(phieuNgay);
  const phuTrach = trongCa.id ? [trongCa.id] : [];
  if (nguoi.laQuanTri || (trongCa.id !== null && trongCa.id === nguoi.id))
    return { ...DUOC, phuTrach };
  return tuChoi(phuTrach, undefined, CAU_CHI_NGUOI_TRONG_CA);
}
