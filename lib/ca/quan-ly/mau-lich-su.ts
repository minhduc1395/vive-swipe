/**
 * Màu thẻ Lịch sử theo loại (BOD 12/12): mỗi loại 1 màu viền trái + nền nhạt để nhìn là phân biệt.
 * Chuỗi class viết nguyên văn để Tailwind quét được.
 */
import type { MucLichSu } from "./tinh";

export type MauLichSu = "mo_ca" | "giao_ca" | "ket_ca" | "dem" | "ra_ke" | "nhan" | "loi";

export const THU_TU_MAU: readonly MauLichSu[] = ["mo_ca", "giao_ca", "ket_ca", "dem", "ra_ke", "nhan", "loi"];

export const TEN_MAU: Record<MauLichSu, string> = {
  mo_ca: "Mở ca",
  giao_ca: "Giao ca",
  ket_ca: "Kết ca",
  dem: "Đếm",
  ra_ke: "Ra kệ",
  nhan: "Nhận hàng",
  loi: "Hàng lỗi",
};

/** vien: viền trái; nen: nền thẻ; cham: chấm màu trong chú thích. */
export const LOP_MAU: Record<MauLichSu, { vien: string; nen: string; cham: string }> = {
  mo_ca: { vien: "border-l-xanh-dam", nen: "bg-bac-ha-nhat", cham: "bg-xanh-dam" },
  giao_ca: { vien: "border-l-xanh-lopoe", nen: "bg-cat/30", cham: "bg-xanh-lopoe" },
  ket_ca: { vien: "border-l-den", nen: "bg-nen-phu", cham: "bg-den" },
  dem: { vien: "border-l-soi", nen: "bg-vang-nhat", cham: "bg-soi" },
  ra_ke: { vien: "border-l-cam", nen: "bg-cam/10", cham: "bg-cam" },
  nhan: { vien: "border-l-moc", nen: "bg-hong/40", cham: "bg-moc" },
  loi: { vien: "border-l-loi", nen: "bg-loi-nen", cham: "bg-loi" },
};

const LOAI_PHIEU_CO_MAU = new Set<string>(["mo_ca", "giao_ca", "ket_ca"]);

/** Phiếu: theo loại phiếu (Mở ca, Giao ca, Kết ca); dòng nhập: theo loại (Đếm, Ra kệ, Nhận hàng, Hàng lỗi). */
export function mauLichSu(m: Pick<MucLichSu, "loai" | "kieu">): MauLichSu {
  if (m.loai === "phieu") return LOAI_PHIEU_CO_MAU.has(m.kieu) ? (m.kieu as MauLichSu) : "ket_ca";
  return m.loai;
}
