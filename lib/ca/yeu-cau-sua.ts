import type { CaPhieu, TrangThaiYeuCauSua } from "./types";

export const NOI_DUNG_YEU_CAU_MIN = 5;
export const NOI_DUNG_YEU_CAU_MAX = 1000;
export const PHAN_HOI_YEU_CAU_MAX = 1000;
export const YEU_CAU_DANG_CHO_TOI_DA = 3;

export const NHAN_TRANG_THAI_YEU_CAU: Record<TrangThaiYeuCauSua, string> = {
  cho_duyet: "Chờ duyệt",
  dong_y: "Đã đồng ý (chờ sửa 12h trưa)",
  tu_choi: "Từ chối",
  da_sua: "Đã sửa",
  khong_sua_duoc: "Không sửa được",
};

export function kiemTraNoiDungYeuCau(
  raw: unknown,
): { ok: true; noiDung: string } | { ok: false; loi: string } {
  const s = typeof raw === "string" ? raw.trim() : "";
  if (s.length < NOI_DUNG_YEU_CAU_MIN) {
    return {
      ok: false,
      loi: `Nội dung yêu cầu phải có ít nhất ${NOI_DUNG_YEU_CAU_MIN} ký tự.`,
    };
  }
  if (s.length > NOI_DUNG_YEU_CAU_MAX) {
    return {
      ok: false,
      loi: `Nội dung yêu cầu tối đa ${NOI_DUNG_YEU_CAU_MAX} ký tự.`,
    };
  }
  return { ok: true, noiDung: s };
}

export function kiemTraPhanHoiDuyet(
  raw: unknown,
): { ok: true; phanHoi: string | null } | { ok: false; loi: string } {
  if (raw === null || raw === undefined) return { ok: true, phanHoi: null };
  if (typeof raw !== "string") return { ok: false, loi: "Lời nhắn không hợp lệ." };
  const s = raw.trim();
  if (s.length > PHAN_HOI_YEU_CAU_MAX) {
    return {
      ok: false,
      loi: `Lời nhắn tối đa ${PHAN_HOI_YEU_CAU_MAX} ký tự.`,
    };
  }
  return { ok: true, phanHoi: s === "" ? null : s };
}

/** Chỉ người lập phiếu mới thấy nút và được gửi yêu cầu sửa khi phiếu đã khoá (trang_thai <> 'nhap'). */
export function duocGuiYeuCauSua(
  phieu: Pick<CaPhieu, "trang_thai" | "nguoi_lap">,
  toiId: string,
): boolean {
  return phieu.trang_thai !== "nhap" && phieu.nguoi_lap === toiId;
}
