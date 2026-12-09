/**
 * Quyền theo ca (#206, BOD 09/12). Hàm thuần; server gọi để chặn, giao diện gọi để ẩn nút.
 *
 * - Mở ca: có lịch `mo_ca` hôm đó → chỉ người trong lịch hoặc quản trị; không có lịch → mọi
 *   nhân viên thật (kèm cảnh báo "Chưa có lịch trực").
 * - Giao ca: người lập phải là người đang trong ca (hoặc quản trị).
 * - Nhận ca: khác người giao; có lịch `ket_ca` thì phải trong lịch (hoặc quản trị).
 * - Kết ca: có lịch `ket_ca` → người trong lịch hoặc quản trị; không có lịch → người đang
 *   trong ca hoặc quản trị.
 * - Tài khoản thử: không có trong lịch, làm theo chuỗi ca của riêng nó (bỏ qua lịch).
 */
import { nguoiDangTrongCa } from "./hien-thi";
import type { CaLichTruc, CaPhieu, LoaiPhieu, VaiLichTruc } from "./types";

export interface NguoiCa {
  id: string;
  laQuanTri: boolean;
  laThu: boolean;
}

export interface QuyenCa {
  duoc: boolean;
  /** Câu báo khi không được làm (vd "Ca này do Như Ý phụ trách"). */
  lyDo: string | null;
  /** Cảnh báo vàng khi được làm nhưng thiếu lịch. */
  canhBao: string | null;
  /** Id người phụ trách việc này (theo lịch hoặc chuỗi ca). */
  phuTrach: string[];
}

export const CANH_BAO_CHUA_CO_LICH = "Chưa có lịch trực";

export interface BoiCanhCa {
  /** Lịch trực của ngày đang xét. */
  lich: readonly CaLichTruc[];
  /** Phiếu trong ngày, đúng thế giới của người làm (thật / thử). */
  phieu: readonly CaPhieu[];
  /** Tên nhân viên theo id, để ghép câu báo. */
  ten?: Readonly<Record<string, string>>;
}

export function nguoiTrongLich(lich: readonly CaLichTruc[], vai: VaiLichTruc): string[] {
  return [...new Set(lich.filter((l) => l.vai === vai).map((l) => l.nhan_vien_id))];
}

function cauPhuTrach(ids: readonly string[], ten: BoiCanhCa["ten"]): string {
  if (ids.length === 0) return "Chưa tới lượt ca này";
  return `Ca này do ${ids.map((id) => ten?.[id] ?? "người khác").join(", ")} phụ trách`;
}

const DUOC: QuyenCa = { duoc: true, lyDo: null, canhBao: null, phuTrach: [] };

function tuChoi(phuTrach: string[], ten: BoiCanhCa["ten"], lyDo?: string): QuyenCa {
  return { duoc: false, lyDo: lyDo ?? cauPhuTrach(phuTrach, ten), canhBao: null, phuTrach };
}

/** Quyền bắt đầu / tiếp nhận / làm phiếu `loai` của `nguoi`. */
export function quyenTheoCa(loai: LoaiPhieu, nguoi: NguoiCa, bc: BoiCanhCa): QuyenCa {
  const trongCa = nguoiDangTrongCa(bc.phieu);
  const lichMo = nguoi.laThu ? [] : nguoiTrongLich(bc.lich, "mo_ca");
  const lichKet = nguoi.laThu ? [] : nguoiTrongLich(bc.lich, "ket_ca");

  if (loai === "mo_ca") {
    if (lichMo.length > 0) {
      if (nguoi.laQuanTri || lichMo.includes(nguoi.id)) return { ...DUOC, phuTrach: lichMo };
      return tuChoi(lichMo, bc.ten);
    }
    return { ...DUOC, canhBao: nguoi.laThu ? null : CANH_BAO_CHUA_CO_LICH };
  }

  if (loai === "giao_ca") {
    const phuTrach = trongCa.id ? [trongCa.id] : [];
    if (nguoi.laQuanTri || trongCa.id === nguoi.id) return { ...DUOC, phuTrach };
    if (!trongCa.id)
      return tuChoi([], bc.ten, trongCa.daKetCa ? "Đã kết ca, không giao ca nữa" : "Chưa mở ca, chưa giao ca được");
    return tuChoi(phuTrach, bc.ten);
  }

  // ket_ca
  if (lichKet.length > 0) {
    if (nguoi.laQuanTri || lichKet.includes(nguoi.id)) return { ...DUOC, phuTrach: lichKet };
    return tuChoi(lichKet, bc.ten);
  }
  const phuTrach = trongCa.id ? [trongCa.id] : [];
  const canhBao = nguoi.laThu ? null : CANH_BAO_CHUA_CO_LICH;
  if (nguoi.laQuanTri || trongCa.id === nguoi.id) return { ...DUOC, canhBao, phuTrach };
  if (!trongCa.id)
    return tuChoi([], bc.ten, trongCa.daKetCa ? "Hôm nay đã kết ca" : "Chưa mở ca, chưa kết ca được");
  return tuChoi(phuTrach, bc.ten);
}

/** Quyền nhận 1 phiếu giao ca đang chờ nhận. */
export function quyenNhanCa(
  phieu: Pick<CaPhieu, "nguoi_lap">,
  nguoi: NguoiCa,
  bc: Pick<BoiCanhCa, "lich" | "ten">,
): QuyenCa {
  if (phieu.nguoi_lap === nguoi.id) return tuChoi([], bc.ten, "Người giao ca không tự nhận ca");
  const lichKet = nguoi.laThu ? [] : nguoiTrongLich(bc.lich, "ket_ca");
  if (lichKet.length > 0 && !nguoi.laQuanTri && !lichKet.includes(nguoi.id))
    return tuChoi(lichKet, bc.ten);
  return { ...DUOC, phuTrach: lichKet };
}
