/**
 * Nháp phiếu ca trên máy nhân viên tự gửi lên server (BOD 13/12).
 *
 * Vì sao: phiếu Kết ca 12/12 thiếu tiền cuối ca. Số chỉ nằm trong localStorage của máy (bản cũ chỉ
 * gửi tiền khi bấm Hoàn tất), nhân viên quên bấm, 22:00 hệ thống tự đóng với số trên server = rỗng.
 *
 * Cách làm:
 * - Mỗi lần nhập / tích: ghi ngay vào localStorage (không mất khi tải lại trang, tắt máy).
 * - Gửi lên server khi ngừng tay `CHO_GUI_MS` (10 giây): đủ lâu để không gửi giữa lúc đang gõ một
 *   số (mỗi phím cách nhau dưới 1–2 giây), mà vẫn rất ngắn so với lúc trình duyệt có thể xoá bộ nhớ
 *   (Safari xoá localStorage sau 7 ngày không mở trang). Phần gửi lên vẫn là NHÁP (chưa hoàn tất),
 *   nên lỡ gửi giữa chừng cũng không sao: lần gửi sau ghi đè.
 * - Gửi ngay (không chờ) khi ẩn tab, khoá màn hình, chuyển app, đóng trang (`visibilitychange`,
 *   `pagehide`, `fetch keepalive`), khi rời màn phiếu, và khi có mạng lại. Điện thoại hay tắt tab
 *   nền, nên đây là lúc quan trọng nhất.
 * - Mở app: nháp còn sót trên máy (cả nháp tiền kiểu cũ `vive_ca_tien_<id>`) được gửi lên. Phiếu đã
 *   khoá thì server KHÔNG đổi phiếu mà cất vào `ca_nhap_may` để quản trị xem và tự quyết.
 *
 * File này chỉ có hàm thuần + hàm localStorage/fetch nhỏ (chạy ở máy), không đọc DB.
 */
import { tienGonTuKho, tongDoanhThuCa } from "./tinh";
import type { CaMucChecklist, CaPhieu, CaTien, GiaTriChecklist } from "./types";

/** Ngừng tay bao lâu thì gửi nháp lên server. */
export const CHO_GUI_MS = 10_000;
/** Còn nháp chưa gửi được (mất mạng) thì thử lại sau mỗi khoảng này. */
export const THU_LAI_MS = 60_000;

export const TIEN_TO_NHAP_MAY = "vive_ca_nhap_";
/** Nháp kiểu cũ (trước 13/12): chỉ có tiền, khoá theo id phiếu. */
export const TIEN_TO_TIEN_CU = "vive_ca_tien_";
export const DUONG_GUI_NHAP = "/api/ca/luu-nhap";

/** Các ô tiền nháp được gửi (giống `tienGuiLen` ở PhieuCa). */
export const COT_TIEN_NHAP = [
  "tien_mat_pos",
  "the_pos",
  "chuyen_khoan_pos",
  "vi_khac_pos",
  "hoan_tien_pos",
  "hoan_tien_mat",
  "tien_mat_thuc",
  "quy_dau",
] as const;
type CotTienNhap = (typeof COT_TIEN_NHAP)[number];

export type TienNhapMay = Partial<Record<CotTienNhap, number>> & { hoa_don_do?: string };

export interface NhapMay {
  phieuId: string;
  /** Giờ máy ghi nháp lần cuối (ISO); nháp kiểu cũ không có. */
  luc: string | null;
  /** Server đã nhận bản này chưa. */
  daGui: boolean;
  tien?: TienNhapMay;
  checklist?: Record<string, GiaTriChecklist>;
  vat_tu?: Record<string, unknown>;
  ghi_chu?: string | null;
}

/** Phần gửi lên server (bỏ cờ của máy). */
export type GoiNhap = Pick<NhapMay, "luc" | "tien" | "checklist" | "vat_tu" | "ghi_chu">;

/** Server làm gì với nháp: ghi vào phiếu / cất chờ quản trị / giống server / bỏ. */
export type CachLuuNhap = "phieu" | "cho_duyet" | "trung" | "bo";

export const khoaNhapMay = (phieuId: string) => `${TIEN_TO_NHAP_MAY}${phieuId}`;

const laDoiTuong = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x);

/** Chỉ giữ các ô tiền nháp hợp lệ (số nguyên ≥ 0, hoá đơn đỏ ≤ 500 ký tự). */
export function locTienNhap(x: unknown): TienNhapMay | undefined {
  if (!laDoiTuong(x)) return undefined;
  const kq: TienNhapMay = {};
  for (const k of COT_TIEN_NHAP) {
    const v = x[k];
    if (typeof v === "number" && Number.isSafeInteger(v) && v >= 0) kq[k] = v;
  }
  if (typeof x.hoa_don_do === "string") kq.hoa_don_do = x.hoa_don_do.slice(0, 500);
  return kq;
}

/** Đọc 1 khoá localStorage thành nháp phiếu; không phải nháp / hỏng → null. */
export function docNhapMay(khoa: string, raw: string | null): NhapMay | null {
  if (!raw) return null;
  let x: unknown;
  try {
    x = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!laDoiTuong(x)) return null;
  if (khoa.startsWith(TIEN_TO_NHAP_MAY)) {
    const id = khoa.slice(TIEN_TO_NHAP_MAY.length);
    if (!id || x.phieuId !== id) return null;
    return {
      phieuId: id,
      luc: typeof x.luc === "string" ? x.luc : null,
      daGui: x.daGui === true,
      tien: locTienNhap(x.tien),
      checklist: laDoiTuong(x.checklist) ? (x.checklist as Record<string, GiaTriChecklist>) : undefined,
      vat_tu: laDoiTuong(x.vat_tu) ? x.vat_tu : undefined,
      ghi_chu: typeof x.ghi_chu === "string" ? x.ghi_chu : undefined,
    };
  }
  if (khoa.startsWith(TIEN_TO_TIEN_CU)) {
    const id = khoa.slice(TIEN_TO_TIEN_CU.length);
    if (!id) return null;
    return { phieuId: id, luc: null, daGui: false, tien: locTienNhap(x) };
  }
  return null;
}

/** Tiền nháp đã có số nào chưa (máy mới mở phiếu, chưa gõ gì thì toàn 0). */
export function tienCoSo(t: TienNhapMay | null | undefined): boolean {
  if (!t) return false;
  return COT_TIEN_NHAP.some((k) => (t[k] ?? 0) > 0) || Boolean(t.hoa_don_do?.trim());
}

/** Tiền nháp có ô nào khác số đang lưu trên server không (chỉ so các ô nháp có). */
export function tienKhacServer(t: TienNhapMay, server: Partial<CaTien> | null | undefined): boolean {
  for (const k of COT_TIEN_NHAP) {
    if (t[k] === undefined) continue;
    if ((t[k] ?? 0) !== ((server?.[k] as number | null | undefined) ?? 0)) return true;
  }
  if (t.hoa_don_do !== undefined && t.hoa_don_do.trim() !== (server?.hoa_don_do ?? "").trim()) return true;
  return false;
}

function mucDaLam(kieu: CaMucChecklist["kieu"], v: GiaTriChecklist | undefined): boolean {
  if (kieu === "tich" || kieu === "anh") return v === true || (typeof v === "string" && v !== "");
  if (kieu === "so") return typeof v === "number";
  return typeof v === "string" && v.trim() !== "";
}

/**
 * Phần còn thiếu của 1 phiếu đã chốt (BOD 13/12), để Lịch sử / Xem phiếu hiện rõ.
 * Phiếu nháp / đã huỷ không tính (đã có nhãn trạng thái).
 */
export function thieuCuaPhieu(
  p: Pick<CaPhieu, "loai" | "trang_thai" | "checklist">,
  tien: Partial<CaTien> | null | undefined,
  muc: ReadonlyArray<Pick<CaMucChecklist, "id" | "loai_phieu" | "kieu" | "bat_buoc" | "dang_dung">>,
  opt: { tuDong?: boolean; coNhapMay?: boolean } = {},
): string[] {
  if (p.trang_thai === "nhap" || p.trang_thai === "huy") return [];
  const kq: string[] = [];
  if (opt.tuDong) kq.push("Hệ thống tự đóng (chưa bấm hoàn tất)");
  if (p.loai === "mo_ca") {
    if (!tien) kq.push("Chưa nhập quỹ đầu ca");
  } else {
    const g = tienGonTuKho(tien);
    const rong = !tien || (tongDoanhThuCa(g) === 0 && g.tien_mat_thuc === 0);
    if (rong) kq.push(p.loai === "ket_ca" ? "Chưa nhập tiền cuối ca" : "Chưa nhập tiền giao ca");
  }
  const thieuMuc = muc.filter(
    (m) =>
      m.loai_phieu === p.loai && m.bat_buoc && m.dang_dung && !mucDaLam(m.kieu, p.checklist[String(m.id)]),
  ).length;
  if (thieuMuc > 0) kq.push(`Thiếu ${thieuMuc} mục checklist bắt buộc`);
  if (opt.coNhapMay) kq.push("Có số nháp gửi từ máy, chưa xác nhận");
  return kq;
}

// ===================== Chạy ở máy (localStorage, fetch) =====================

export function ghiNhapMay(n: NhapMay): void {
  try {
    window.localStorage.setItem(khoaNhapMay(n.phieuId), JSON.stringify(n));
    window.localStorage.removeItem(`${TIEN_TO_TIEN_CU}${n.phieuId}`);
  } catch {
    /* máy đầy bộ nhớ / chặn localStorage: vẫn gửi server được */
  }
}

export function docNhapMayCua(phieuId: string): NhapMay | null {
  try {
    const moi = khoaNhapMay(phieuId);
    const cu = `${TIEN_TO_TIEN_CU}${phieuId}`;
    return (
      docNhapMay(moi, window.localStorage.getItem(moi)) ?? docNhapMay(cu, window.localStorage.getItem(cu))
    );
  } catch {
    return null;
  }
}

export function xoaNhapMay(phieuId: string): void {
  try {
    window.localStorage.removeItem(khoaNhapMay(phieuId));
    window.localStorage.removeItem(`${TIEN_TO_TIEN_CU}${phieuId}`);
  } catch {
    /* bỏ qua */
  }
}

/** Mọi nháp phiếu còn trên máy (cả kiểu cũ). */
export function dsNhapMay(): NhapMay[] {
  const kq = new Map<string, NhapMay>();
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k) continue;
      const n = docNhapMay(k, window.localStorage.getItem(k));
      // Có cả 2 kiểu cho 1 phiếu: giữ kiểu mới
      if (n && (!kq.has(n.phieuId) || k.startsWith(TIEN_TO_NHAP_MAY))) kq.set(n.phieuId, n);
    }
  } catch {
    /* máy chặn localStorage */
  }
  return [...kq.values()];
}

export function goiTuNhap(n: NhapMay): GoiNhap {
  return { luc: n.luc, tien: n.tien, checklist: n.checklist, vat_tu: n.vat_tu, ghi_chu: n.ghi_chu };
}

/**
 * Gửi 1 nháp lên server. `keepalive`: dùng khi trang sắp ẩn / đóng (trình duyệt vẫn gửi nốt).
 * Trả cách server xử lý, hoặc null khi không gửi được (mất mạng, hết phiên...).
 */
export async function guiNhapMay(
  token: string | null,
  n: NhapMay,
  keepalive = false,
): Promise<CachLuuNhap | null> {
  if (!token) return null;
  try {
    const res = await fetch(DUONG_GUI_NHAP, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token, phieuId: n.phieuId, goi: goiTuNhap(n) }),
      keepalive,
      credentials: "same-origin",
    });
    if (!res.ok) return null;
    const kq = (await res.json()) as { ok?: boolean; data?: { cach?: CachLuuNhap } };
    return kq.ok && kq.data?.cach ? kq.data.cach : null;
  } catch {
    return null;
  }
}
