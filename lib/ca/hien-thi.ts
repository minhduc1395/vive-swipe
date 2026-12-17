/**
 * Hàm thuần cho giao diện app "Ca làm việc" (WEB-023 J2): chip trạng thái, nhắc giờ,
 * quỹ đầu ca gợi ý, người đang trực, quyền sửa trong 15 phút. Không đọc DB.
 */
import { conSuaDuoc, dongMoiNhat, ngayVN } from "./tinh";
import { quaGioTuDong } from "./tu-dong-dong";
import type {
  CaPhieu,
  CaTien,
  CaVatTu,
  GiaTriVatTu,
  LoaiPhieu,
  MucVatTu,
  VatTuPhieu,
} from "./types";

export type ChipThe = "chua_lam" | "dang_lam" | "cho_nhan" | "xong" | "lech" | "huy";

export const NHAN_CHIP: Record<ChipThe, string> = {
  chua_lam: "Chưa làm",
  dang_lam: "Đang làm",
  cho_nhan: "Chờ nhận",
  xong: "Xong",
  lech: "Lệch",
  huy: "Đã huỷ",
};

export const TEN_PHIEU: Record<LoaiPhieu, string> = {
  mo_ca: "Mở ca",
  giao_ca: "Giao ca",
  ket_ca: "Kết ca",
};

/** Mức vật tư: 2 = Đủ, 1 = Còn ít, 0 = Hết. */
export const MUC_VAT_TU: ReadonlyArray<{ so: MucVatTu; nhan: string }> = [
  { so: 2, nhan: "Đủ" },
  { so: 1, nhan: "Còn ít" },
  { so: 0, nhan: "Hết" },
];

export const GHI_CHU_VAT_TU_TOI_DA = 500;

function laMuc(x: unknown): x is MucVatTu {
  return x === 0 || x === 1 || x === 2;
}

/**
 * Chuẩn hóa `ca_phieu.vat_tu`: nhận cả dạng cũ `{ "<id>": 2 }` (số) và dạng mới
 * `{ "<id>": { muc, ghi_chu, co } }`. Bỏ giá trị lạ, ghi chú rỗng, ô không có gì.
 */
export function chuanHoaVatTu(tho: unknown): VatTuPhieu {
  const kq: VatTuPhieu = {};
  if (typeof tho !== "object" || tho === null || Array.isArray(tho)) return kq;
  for (const [k, v] of Object.entries(tho as Record<string, unknown>)) {
    if (laMuc(v)) {
      kq[k] = { muc: v };
      continue;
    }
    if (typeof v !== "object" || v === null || Array.isArray(v)) continue;
    const o = v as Record<string, unknown>;
    const gt: GiaTriVatTu = {};
    if (laMuc(o.muc)) gt.muc = o.muc;
    if (o.co === true) gt.co = true;
    if (typeof o.ghi_chu === "string" && o.ghi_chu.trim())
      gt.ghi_chu = o.ghi_chu.trim().slice(0, GHI_CHU_VAT_TU_TOI_DA);
    if (Object.keys(gt).length > 0) kq[k] = gt;
  }
  return kq;
}

/** Vật tư này đang thiếu (Còn ít / Hết, hoặc "Khác" có tích). */
export function vatTuDangThieu(vt: Pick<CaVatTu, "kieu">, gt: GiaTriVatTu | undefined): boolean {
  if (!gt) return false;
  return vt.kieu === "khac" ? gt.co === true : gt.muc === 0 || gt.muc === 1;
}

/** Vật tư này bắt buộc ghi chú với giá trị đang chọn. */
export function vatTuCanGhiChu(
  vt: Pick<CaVatTu, "kieu" | "ghi_chu_khi_thieu">,
  gt: GiaTriVatTu | undefined,
): boolean {
  return (vt.kieu === "khac" || vt.ghi_chu_khi_thieu) && vatTuDangThieu(vt, gt);
}

/** Câu lỗi vật tư đầu tiên còn thiếu ghi chú; đủ thì null. Dùng ở máy và ở server. */
export function loiVatTu(ds: readonly CaVatTu[], vatTu: VatTuPhieu): string | null {
  for (const vt of ds) {
    const gt = vatTu[String(vt.id)];
    if (vatTuCanGhiChu(vt, gt) && !(gt?.ghi_chu ?? "").trim())
      return vt.kieu === "khac"
        ? "Vật tư khác: ghi món nào sắp hết"
        : `${vt.ten}: ghi loại nào sắp hết`;
  }
  return null;
}

/** Các vật tư đang thiếu của 1 phiếu, để nhắc: "Sample còn ít (mặt nạ)". */
export function vatTuThieu(ds: readonly CaVatTu[], vatTu: VatTuPhieu): string[] {
  const kq: string[] = [];
  for (const vt of ds) {
    const gt = vatTu[String(vt.id)];
    if (!vatTuDangThieu(vt, gt)) continue;
    const ghiChu = gt?.ghi_chu ? ` (${gt.ghi_chu})` : "";
    if (vt.kieu === "khac") kq.push(`Khác${ghiChu}`);
    else kq.push(`${vt.ten} ${gt?.muc === 0 ? "hết" : "còn ít"}${ghiChu}`);
  }
  return kq;
}

export function chipCuaPhieu(p: CaPhieu | null | undefined): ChipThe {
  if (!p) return "chua_lam";
  switch (p.trang_thai) {
    case "nhap":
      return "dang_lam";
    case "cho_nhan":
      return "cho_nhan";
    case "bao_lech":
      return "lech";
    case "huy":
      return "huy";
    default:
      return "xong";
  }
}

/**
 * Phiếu còn hiệu lực của 1 loại (bỏ phiếu huỷ và phiếu đã bị phiếu khác thay), cũ trước mới sau.
 * Bỏ phiếu huỷ trước: phiếu thay bị huỷ thì phiếu cũ vẫn còn hiệu lực.
 */
export function phieuHienHanh(ds: readonly CaPhieu[], loai: LoaiPhieu): CaPhieu[] {
  return dongMoiNhat(ds.filter((p) => p.trang_thai !== "huy"))
    .filter((p) => p.loai === loai)
    .sort((a, b) => a.tao_luc.localeCompare(b.tao_luc));
}

/** Phiếu nháp đã huỷ của 1 loại (hiện gạch ngang), cũ trước mới sau. */
export function phieuDaHuy(ds: readonly CaPhieu[], loai: LoaiPhieu): CaPhieu[] {
  return ds
    .filter((p) => p.loai === loai && p.trang_thai === "huy")
    .sort((a, b) => a.tao_luc.localeCompare(b.tao_luc));
}

const DINH_DANG_GIO = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** "HH:mm" theo giờ Việt Nam. */
export function gioPhutVN(t: Date | string | number): string {
  return DINH_DANG_GIO.format(new Date(t));
}

/** Số phút từ 00:00 theo giờ Việt Nam. */
export function phutTrongNgayVN(t: Date | string | number = Date.now()): number {
  const [g, p] = gioPhutVN(t).split(":").map(Number);
  return (g % 24) * 60 + p;
}

export const PHUT_NHAC_MO_CA = 10 * 60 + 5;
export const PHUT_NHAC_KET_CA = 21 * 60 + 45;

/** Câu nhắc: sau 10:05 chưa mở ca, sau 21:45 chưa kết ca. */
export function nhacNho(ds: readonly CaPhieu[], bayGio: Date | string | number = Date.now()): string[] {
  const phut = phutTrongNgayVN(bayGio);
  const daXong = (loai: LoaiPhieu) =>
    phieuHienHanh(ds, loai).some((p) => p.trang_thai === "xong");
  const kq: string[] = [];
  if (phut >= PHUT_NHAC_MO_CA && !daXong("mo_ca")) kq.push("Đã quá 10:05, chưa mở ca");
  if (phut >= PHUT_NHAC_KET_CA && !daXong("ket_ca")) kq.push("Đã quá 21:45, chưa kết ca");
  return kq;
}

/**
 * Quỹ đầu ca gợi ý cho phiếu giao ca / kết ca: quỹ bàn giao của lần giao ca gần nhất
 * (đã giao), chưa có thì quỹ đầu ca của phiếu mở ca, chưa có nữa thì 0.
 */
export function quyDauGoiY(
  ds: readonly CaPhieu[],
  tien: Readonly<Record<string, CaTien | undefined>>,
  boQuaPhieuId?: string,
): number {
  const giao = phieuHienHanh(ds, "giao_ca").filter(
    (p) => p.id !== boQuaPhieuId && p.trang_thai !== "nhap",
  );
  for (let i = giao.length - 1; i >= 0; i--) {
    const q = tien[giao[i].id]?.quy_ban_giao;
    if (q !== null && q !== undefined) return q;
  }
  const mo = phieuHienHanh(ds, "mo_ca");
  for (let i = mo.length - 1; i >= 0; i--) {
    const t = tien[mo[i].id];
    if (t) return t.quy_dau;
  }
  return 0;
}

/**
 * Người đang trong ca (#206), tính từ chuỗi phiếu hôm nay (phiếu huỷ, phiếu bị thay không tính):
 * chưa mở ca xong → không có; Mở ca xong → người lập Mở ca; mỗi Giao ca được nhận
 * (`xong` / `bao_lech`) → người nhận; Kết ca xong → không có (đã kết ca).
 * Truyền vào phiếu của đúng "thế giới" người xem (xem `phieuCungTheGioi`).
 */
export function nguoiDangTrongCa(ds: readonly CaPhieu[]): { id: string | null; daKetCa: boolean } {
  if (phieuHienHanh(ds, "ket_ca").some((p) => p.trang_thai === "xong"))
    return { id: null, daKetCa: true };
  const mo = phieuHienHanh(ds, "mo_ca").filter((p) => p.trang_thai === "xong");
  if (mo.length === 0) return { id: null, daKetCa: false };
  const nhan = phieuHienHanh(ds, "giao_ca")
    .filter((p) => (p.trang_thai === "xong" || p.trang_thai === "bao_lech") && p.nguoi_nhan)
    .sort((a, b) => (a.nhan_luc ?? "").localeCompare(b.nhan_luc ?? ""));
  if (nhan.length > 0) return { id: nhan[nhan.length - 1].nguoi_nhan, daKetCa: false };
  return { id: mo[mo.length - 1].nguoi_lap, daKetCa: false };
}

/**
 * Mốc bắt đầu ca của người đang trong ca (BOD 12/12): lúc nhận ca gần nhất, chưa ai nhận thì lúc
 * hoàn tất Mở ca. Không ai trong ca → null.
 */
export function batDauCaHienTai(ds: readonly CaPhieu[]): string | null {
  if (nguoiDangTrongCa(ds).id === null) return null;
  const nhan = phieuHienHanh(ds, "giao_ca")
    .filter((p) => (p.trang_thai === "xong" || p.trang_thai === "bao_lech") && p.nguoi_nhan && p.nhan_luc)
    .map((p) => p.nhan_luc as string)
    .sort();
  if (nhan.length > 0) return nhan[nhan.length - 1];
  const mo = phieuHienHanh(ds, "mo_ca")
    .filter((p) => p.trang_thai === "xong" && p.hoan_tat_luc)
    .map((p) => p.hoan_tat_luc as string)
    .sort();
  return mo.length > 0 ? mo[mo.length - 1] : null;
}

/** Id người đang trực (tên cũ, J2). Giữ cho code cũ; dùng `nguoiDangTrongCa`. */
export function nguoiDangTruc(ds: readonly CaPhieu[]): string | null {
  return nguoiDangTrongCa(ds).id;
}

/** Mốc bắt đầu 15 phút được sửa (lúc hoàn tất / giao ca); phiếu nháp hoặc đã nhận thì null. */
export function mocDongHo(p: CaPhieu): string | null {
  if (p.trang_thai === "nhap" || p.trang_thai === "huy") return null;
  if (p.loai === "giao_ca" && p.trang_thai !== "cho_nhan") return null;
  return p.hoan_tat_luc;
}

/** Người đang đăng nhập còn sửa được phiếu không (server và DB vẫn kiểm lại). */
export function phieuConSua(
  p: CaPhieu,
  toiId: string,
  bayGio: Date | string | number = Date.now(),
): boolean {
  if (p.nguoi_lap !== toiId) return false;
  // BOD 12/12: quá 22:00 phiếu tự đóng, chỉ quản trị sửa
  if (quaGioTuDong(p.ngay, bayGio)) return false;
  if (p.trang_thai === "nhap") return true;
  const moc = mocDongHo(p);
  return moc !== null && conSuaDuoc(moc, bayGio);
}

/**
 * BOD 17/12: người lập phiếu Mở ca / Kết ca đã hoàn tất (quá 15 phút) mà vẫn là người đang trong ca
 * (chưa giao ca cho người khác, chưa kết ca), hôm nay, trước 22:00 → vẫn sửa cả phiếu (checklist,
 * vật tư, tiền, ghi chú, số đếm). Giống `private.ca_nguoi_lap_trong_ca` (migration 20261217090000):
 * đổi một bên thì sửa bên kia. `phieuNgay`: mọi phiếu của ngày (cả 2 thế giới thật / thử).
 */
export function nguoiLapConTrongCa(
  p: CaPhieu,
  phieuNgay: readonly CaPhieu[],
  idThu: ReadonlySet<string>,
  bayGio: Date | string | number = Date.now(),
): boolean {
  if (p.loai === "giao_ca" || (p.trang_thai !== "xong" && p.trang_thai !== "bao_lech")) return false;
  if (p.ngay !== ngayVN(bayGio) || quaGioTuDong(p.ngay, bayGio)) return false;
  const thu = (q: CaPhieu) => idThu.has(q.nguoi_lap) || (q.nguoi_nhan !== null && idThu.has(q.nguoi_nhan));
  const laThu = thu(p);
  const trongCa = nguoiDangTrongCa(phieuNgay.filter((q) => q.ngay === p.ngay && thu(q) === laThu));
  return !trongCa.daKetCa && trongCa.id === p.nguoi_lap;
}

/**
 * Phía máy (người xem đã có `dangTrongCa` của thế giới mình): còn sửa phiếu của mình không —
 * trong 15 phút như cũ, hoặc quá 15 phút mà vẫn đang trong ca (BOD 17/12). Server và DB kiểm lại.
 */
export function phieuConSuaTrongCa(
  p: CaPhieu,
  toiId: string,
  dangTrongCa: { id: string | null; daKetCa: boolean },
  bayGio: Date | string | number = Date.now(),
): boolean {
  if (phieuConSua(p, toiId, bayGio)) return true;
  if (p.nguoi_lap !== toiId || p.loai === "giao_ca") return false;
  if (p.trang_thai !== "xong" && p.trang_thai !== "bao_lech") return false;
  if (p.ngay !== ngayVN(bayGio) || quaGioTuDong(p.ngay, bayGio)) return false;
  return !dangTrongCa.daKetCa && dangTrongCa.id === toiId;
}

/** "mm:ss" từ số giây. */
export function phutGiay(giay: number): string {
  const g = Math.max(0, Math.floor(giay));
  return `${String(Math.floor(g / 60)).padStart(2, "0")}:${String(g % 60).padStart(2, "0")}`;
}
