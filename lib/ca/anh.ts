/**
 * Hàm thuần về ảnh của app "Ca làm việc" (#205, BOD 09/12): ảnh mới lưu Google Drive,
 * tham chiếu dạng `drive:<id>`. Ảnh cũ trong bucket `ca-anh` (đường dẫn) vẫn đọc được.
 */
export type LoaiAnhCa = "ban-giao" | "hang-loi" | "quay";
export const LOAI_ANH_CA: LoaiAnhCa[] = ["ban-giao", "hang-loi", "quay"];

/** Số ảnh sai sót tối đa khi nhận ca. */
export const SO_ANH_SAI_SOT_TOI_DA = 10;

export const MAU_ANH_DRIVE = /^drive:[A-Za-z0-9_-]{6,200}$/;
/** Ảnh hàng lỗi cũ (J3) trong bucket: `YYYY-MM-DD/hang-loi/<uuid>.jpg`. */
export const MAU_ANH_BUCKET = /^\d{4}-\d{2}-\d{2}\/hang-loi\/[0-9a-f-]{36}\.jpg$/;

export function thamChieuDrive(id: string): string {
  return `drive:${id}`;
}

export function laAnhDrive(thamChieu: unknown): thamChieu is string {
  return typeof thamChieu === "string" && MAU_ANH_DRIVE.test(thamChieu);
}

/** Link mở ảnh trên Drive từ tham chiếu `drive:<id>`; không phải ảnh Drive thì null. */
export function linkAnhDrive(thamChieu: unknown): string | null {
  return laAnhDrive(thamChieu)
    ? `https://drive.google.com/file/d/${thamChieu.slice("drive:".length)}/view`
    : null;
}

/**
 * Link ảnh được phép gắn vào thẻ `<a href>`: chỉ http(s) (chặn `javascript:`, `data:`...).
 * Lớp chặn thứ 2 ở giao diện; server đã chỉ trả link Drive / URL ký của bucket.
 */
export function laLinkAnhAnToan(link: unknown): link is string {
  return typeof link === "string" && /^https?:\/\/[^\s]+$/i.test(link);
}

/**
 * Tên file trên Drive: `<ngày>_<loại>_<mã ngắn phiếu hoặc dòng>_<thứ tự>.jpg`,
 * vd `2026-12-11_ban-giao_8b04b988_1.jpg`. Mã chỉ giữ chữ, số (tối đa 8 ký tự).
 */
export function tenFileAnh(ngay: string, loai: LoaiAnhCa, ma: string, thuTu: number): string {
  const maNgan = (ma ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 8) || "x";
  const so = Number.isInteger(thuTu) && thuTu > 0 ? thuTu : 1;
  return `${ngay}_${loai}_${maNgan}_${so}.jpg`;
}
