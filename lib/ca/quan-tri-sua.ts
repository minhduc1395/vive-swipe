/**
 * #212 (BOD 09/12): quản trị sửa mọi phiếu (kể cả đã khoá) + bình luận phiếu.
 * Hàm thuần, dùng ở server (actions, kho tạm) và ở máy (PhieuCa).
 */
import type { CaBinhLuan, CaNhatKy, CaPhieu } from "./types";

/** Cửa sổ trigger DB chấp nhận `quan_tri_sua_luc` (private.ca_la_quan_tri_sua). */
export const MS_QUAN_TRI_SUA = 2 * 60 * 1000;
export const BINH_LUAN_TOI_DA = 1000;

/**
 * Giống private.ca_la_quan_tri_sua: có người sửa là quản trị, mốc sửa mới khác mốc cũ và
 * trong 2 phút qua. Kho tạm dùng để chép luật trigger.
 */
export function laQuanTriSua(
  boi: string | null | undefined,
  lucMoi: string | null | undefined,
  lucCu: string | null | undefined,
  laQuanTri: (id: string) => boolean,
  bayGio: number = Date.now(),
): boolean {
  if (!boi || !lucMoi || lucMoi === (lucCu ?? null)) return false;
  const t = new Date(lucMoi).getTime();
  if (!Number.isFinite(t) || t <= bayGio - MS_QUAN_TRI_SUA) return false;
  return laQuanTri(boi);
}

/** Quản trị được mở chế độ sửa: mọi phiếu trừ phiếu đã huỷ. */
export function quanTriSuaDuoc(p: Pick<CaPhieu, "trang_thai">): boolean {
  return p.trang_thai !== "huy";
}

const DINH_DANG_NGAY_GIO = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit",
  minute: "2-digit",
  day: "2-digit",
  month: "2-digit",
  hour12: false,
});

/** "hh:mm dd/MM" giờ Việt Nam. */
export function gioNgayVN(t: Date | string | number): string {
  const phan: Record<string, string> = {};
  for (const x of DINH_DANG_NGAY_GIO.formatToParts(new Date(t))) phan[x.type] = x.value;
  return `${phan.hour}:${phan.minute} ${phan.day}/${phan.month}`;
}

/** Mốc giờ (ms); chuỗi ISO từ Supabase có thể là "+00:00" và micro giây nên không so chuỗi. */
function ms(t: string): number {
  const x = new Date(t).getTime();
  return Number.isFinite(x) ? x : 0;
}

// ===================== Nhật ký thay đổi =====================

/** Cột không hiện trong nhật ký (dấu hệ thống). */
const COT_BO_QUA = new Set(["cap_nhat_luc", "quan_tri_sua_boi", "quan_tri_sua_luc", "chenh_lech"]);

/** Tên cột dễ đọc cho nhật ký. */
export const TEN_COT: Record<string, string> = {
  checklist: "Checklist",
  vat_tu: "Vật tư",
  ghi_chu: "Ghi chú",
  trang_thai: "Trạng thái",
  ly_do_lech: "Sai sót",
  tien_mat_pos: "Tiền mặt (POS)",
  the_pos: "Thẻ (POS)",
  chuyen_khoan_pos: "Chuyển khoản (POS)",
  vi_khac_pos: "Ví / khác (POS)",
  hoan_tien_pos: "Hoàn tiền (POS)",
  hoan_tien_mat: "Hoàn tiền mặt",
  tien_mat_thuc: "Tổng tiền mặt hiện có",
  hoa_don_do: "Hoá đơn đỏ",
  quy_dau: "Quỹ đầu ca",
};

export interface ThayDoiCot {
  cot: string;
  ten: string;
  cu: unknown;
  moi: unknown;
}

function giongNhau(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

/** Các cột đổi trong 1 dòng nhật ký (cũ → mới), bỏ cột hệ thống. */
export function thayDoiCua(nk: Pick<CaNhatKy, "cu" | "moi">): ThayDoiCot[] {
  const cu = nk.cu ?? {};
  const moi = nk.moi ?? {};
  const cot = new Set([...Object.keys(cu), ...Object.keys(moi)]);
  const kq: ThayDoiCot[] = [];
  for (const c of cot) {
    if (COT_BO_QUA.has(c)) continue;
    if (!(c in moi)) continue;
    if (nk.cu && giongNhau(cu[c], moi[c])) continue;
    if (!nk.cu && (moi[c] === null || moi[c] === undefined)) continue;
    kq.push({ cot: c, ten: TEN_COT[c] ?? c, cu: nk.cu ? (cu[c] ?? null) : null, moi: moi[c] ?? null });
  }
  return kq;
}

export interface LanQuanTriSua {
  luc: string;
  boi: string | null;
  bang: string;
  thayDoi: ThayDoiCot[];
}

/** Các lần quản trị sửa (dòng nhật ký có `quan_tri_sua_luc` mới), theo giờ. */
export function lanQuanTriSua(ds: readonly CaNhatKy[]): LanQuanTriSua[] {
  return ds
    .filter((nk) => {
      if (nk.hanh_dong === "DELETE" || !nk.moi) return false;
      const moi = nk.moi.quan_tri_sua_luc;
      return Boolean(moi) && moi !== (nk.cu?.quan_tri_sua_luc ?? null);
    })
    .map((nk) => ({
      luc: String(nk.moi?.quan_tri_sua_luc ?? nk.luc),
      boi: typeof nk.moi?.quan_tri_sua_boi === "string" ? (nk.moi.quan_tri_sua_boi as string) : null,
      bang: nk.bang,
      thayDoi: thayDoiCua(nk),
    }))
    .filter((l) => l.thayDoi.length > 0)
    .sort((a, b) => ms(a.luc) - ms(b.luc));
}

/** Giá trị ngắn gọn để hiện trong nhật ký. */
export function giaTriNgan(v: unknown): string {
  if (v === null || v === undefined || v === "") return "(trống)";
  if (typeof v === "boolean") return v ? "có" : "không";
  if (typeof v === "number") return v.toLocaleString("vi-VN");
  if (typeof v === "string") return v.length > 80 ? `${v.slice(0, 79)}…` : v;
  const s = JSON.stringify(v);
  return s.length > 80 ? `${s.slice(0, 79)}…` : s;
}

// ===================== Bình luận =====================

export interface NguoiBinhLuan {
  id: string;
  laQuanTri: boolean;
}

/**
 * Ai viết được bình luận: quản trị luôn được; người lập / người nhận phiếu trả lời được khi
 * phiếu đã có bình luận của quản trị; người khác chỉ xem.
 */
export function quyenBinhLuan(
  p: Pick<CaPhieu, "nguoi_lap" | "nguoi_nhan">,
  nguoi: NguoiBinhLuan,
  coBinhLuanQuanTri: boolean,
): { duoc: boolean; lyDo?: string } {
  if (nguoi.laQuanTri) return { duoc: true };
  const laNguoiCuaPhieu = p.nguoi_lap === nguoi.id || p.nguoi_nhan === nguoi.id;
  if (!laNguoiCuaPhieu) return { duoc: false, lyDo: "Chỉ quản trị và người lập / nhận phiếu được viết" };
  if (!coBinhLuanQuanTri) return { duoc: false, lyDo: "Chờ quản trị bình luận rồi mới trả lời được" };
  return { duoc: true };
}

/** Khoá localStorage lưu mốc đã xem bình luận của 1 phiếu (theo người xem). */
export const khoaDaXemBinhLuan = (toiId: string, phieuId: string) =>
  `vive_ca_bl_xem_${toiId}_${phieuId}`;

/** Giờ bình luận gần nhất của quản trị trong danh sách (null khi không có). */
export function binhLuanQuanTriMoiNhat(
  ds: readonly Pick<CaBinhLuan, "nguoi" | "luc">[],
  laQuanTri: (id: string) => boolean,
): string | null {
  let moi: string | null = null;
  for (const b of ds) if (laQuanTri(b.nguoi) && (!moi || ms(b.luc) > ms(moi))) moi = b.luc;
  return moi;
}

/** Có bình luận quản trị mới hơn mốc đã xem không (chấm đỏ). */
export function coBinhLuanChuaXem(mocQuanTri: string | null | undefined, daXemLuc: string | null): boolean {
  if (!mocQuanTri) return false;
  return !daXemLuc || ms(mocQuanTri) > ms(daXemLuc);
}
