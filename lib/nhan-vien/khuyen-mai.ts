/**
 * Tab "Khuyến mãi" của khu nhân viên (BOD 12/12): mọi deal đang chạy hôm nay, trình bày theo
 * 1 mẫu thẻ cố định để mỗi lần dữ liệu đổi không thành 1 kiểu trình bày khác. Dữ liệu đọc thẳng
 * bảng `deal` (Supabase), nên quản lý sửa deal là tab tự đổi theo.
 *
 * "Khác so với trước": máy lưu bản tóm tắt các thẻ lúc nhân viên bấm "Đã nắm"; lần sau mở tab
 * thấy rõ deal mới, deal đã hết và từng dòng đã đổi (kèm giá trị cũ).
 */
import type { Deal, LoaiDeal, SanPham } from "@/lib/data/types";
import { dinhDangTienGio } from "@/lib/dinh-dang";
import { hienThi } from "@/lib/deals/hien-thi";

/** Nhãn ngắn của từng kiểu deal (giữ cố định để nhân viên nhớ). */
export const KIEU_DEAL: Record<LoaiDeal, string> = {
  combo: "Combo",
  qua_khi_mua: "Tặng quà",
  qua_theo_nguong_nhan: "Quà theo mốc",
  qua_theo_nguong_don: "Quà theo hoá đơn",
  mua_x_tang_y: "Mua tặng",
  giam_khi_mua_kem: "Giảm khi mua kèm",
  khong_can_mua: "Không cần mua",
  may_rui: "Bốc thăm",
};

/** Các dòng của 1 thẻ, theo đúng thứ tự hiện. Dòng trống thì thẻ ẩn dòng đó. */
export interface DongThe {
  /** Mã nhập trên POS (`ma_pos` của deal), trống nếu chưa có. */
  maPos: string;
  /** Câu nói với khách (hook) hoặc tên deal. */
  noiVoiKhach: string;
  /** Giá ưu đãi (vd "249.000đ cho 2 sản phẩm"). */
  gia: string;
  /** Quà tặng. */
  qua: string;
  /** Sản phẩm áp dụng. */
  apDung: string;
  dieuKien: string;
  /** "11/12 – 03/01". */
  thoiGian: string;
}

export const TEN_DONG: Record<keyof DongThe, string> = {
  maPos: "Mã POS",
  noiVoiKhach: "Nói với khách",
  gia: "Giá",
  qua: "Quà",
  apDung: "Áp dụng",
  dieuKien: "Điều kiện",
  thoiGian: "Thời gian",
};

export const THU_TU_DONG: Array<keyof DongThe> = ["maPos", "noiVoiKhach", "gia", "qua", "apDung", "dieuKien", "thoiGian"];

export interface TheKhuyenMai {
  id: string;
  ten: string;
  kieu: string;
  nhan: string;
  /** Dòng tóm tắt hiện khi thẻ đóng: giá, mua gì tặng gì. */
  tomTat: string;
  dong: DongThe;
  hetQua: boolean;
  /** Bắt đầu trong 3 ngày gần đây. */
  moiBatDau: boolean;
  /** Kết thúc trong 3 ngày tới (tính cả hôm nay). */
  sapHet: boolean;
  ketThuc: string | null;
}

export interface NhomNhan {
  nhan: string;
  the: TheKhuyenMai[];
}

/** "2026-12-11" → "11/12". */
export function ngayNgan(iso: string | null | undefined): string {
  if (!iso) return "";
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

function cachNgay(tu: string, den: string): number {
  return Math.round((Date.parse(`${den}T00:00:00Z`) - Date.parse(`${tu}T00:00:00Z`)) / 86_400_000);
}

function timSp(spTheoMa: ReadonlyMap<string, SanPham>, ma: string): SanPham | undefined {
  return spTheoMa.get(ma);
}

/** Map tra sản phẩm theo id và theo barcode. */
export function bangSanPham(sanPham: readonly SanPham[]): Map<string, SanPham> {
  const m = new Map<string, SanPham>();
  for (const sp of sanPham) {
    m.set(sp.id, sp);
    if (sp.barcode) m.set(sp.barcode, sp);
  }
  return m;
}

function maSanPhamCua(d: Deal): string[] {
  return [
    ...(d.thanh_phan ?? []).map((t) => t.id),
    ...(d.ap_dung_cho ?? []),
    ...Object.keys(d.gia_uu_dai ?? {}),
  ];
}

/** Nhãn (thương hiệu) của deal: theo sản phẩm áp dụng, rồi `nhan_tinh`; không rõ → "Chung". */
export function nhanCuaDeal(d: Deal, spTheoMa: ReadonlyMap<string, SanPham>): string {
  const ds = new Set(
    maSanPhamCua(d)
      .map((m) => timSp(spTheoMa, m)?.thuong_hieu)
      .filter((x): x is string => Boolean(x)),
  );
  const nhanTinh = d.nhan_tinh ?? [];
  for (const n of nhanTinh) ds.add(n);
  return ds.size > 0 ? [...ds].sort((a, b) => a.localeCompare(b, "vi")).join(" · ") : "Chung";
}

function tenSp(spTheoMa: ReadonlyMap<string, SanPham>, ma: string): string {
  return timSp(spTheoMa, ma)?.ten_hien_thi ?? ma;
}

function dongGia(d: Deal, spTheoMa: ReadonlyMap<string, SanPham>): string {
  if (d.het_qua && d.khi_het_qua?.gia_combo) return `${dinhDangTienGio(d.khi_het_qua.gia_combo)} (khi hết quà)`;
  if (d.gia_combo) {
    const soSp = (d.thanh_phan ?? []).reduce((s, t) => s + t.so_luong, 0);
    return soSp > 1 ? `${dinhDangTienGio(d.gia_combo)} cho ${soSp} sản phẩm` : dinhDangTienGio(d.gia_combo);
  }
  const uuDai = Object.entries(d.gia_uu_dai ?? {});
  if (uuDai.length > 0)
    return uuDai.map(([ma, gia]) => `${tenSp(spTheoMa, ma)}: ${dinhDangTienGio(gia)}`).join("; ");
  return "";
}

function dongQua(d: Deal): string {
  if (d.het_qua) return d.khi_het_qua?.qua ?? "Đã hết quà";
  const moc = d.moc ?? [];
  if (moc.length > 0)
    return moc
      .map((m) => `${m.tu ? `Từ ${dinhDangTienGio(m.tu)}` : `Trên ${dinhDangTienGio(m.tren ?? 0)}`}: ${m.qua}`)
      .join("; ");
  if (d.bang_qua?.length) return d.bang_qua.map((b) => b.qua).filter(Boolean).join("; ");
  return d.qua ?? "";
}

function dongApDung(d: Deal, spTheoMa: ReadonlyMap<string, SanPham>): string {
  if (d.thanh_phan?.length)
    return d.thanh_phan.map((t) => `${t.so_luong > 1 ? `${t.so_luong} × ` : ""}${tenSp(spTheoMa, t.id)}`).join(" + ");
  if (d.ap_dung_cho?.length) return [...new Set(d.ap_dung_cho.map((m) => tenSp(spTheoMa, m)))].join(", ");
  const nhanTinh = d.nhan_tinh ?? [];
  if (nhanTinh.length) return `Mọi sản phẩm ${nhanTinh.join(", ")}`;
  return "";
}

/** Dòng tóm tắt khi thẻ đóng (BOD 12/12): giá + quà; không có thì câu nói với khách. */
export function tomTatDeal(d: Deal): string {
  const phan: string[] = [];
  const giaCombo = d.het_qua && d.khi_het_qua?.gia_combo ? d.khi_het_qua.gia_combo : d.gia_combo;
  if (giaCombo) {
    const soSp = (d.thanh_phan ?? []).reduce((s, t) => s + t.so_luong, 0);
    phan.push(soSp > 1 ? `${dinhDangTienGio(giaCombo)} / ${soSp} sp` : dinhDangTienGio(giaCombo));
  } else {
    const uuDai = Object.values(d.gia_uu_dai ?? {});
    if (uuDai.length > 0) phan.push(`Giá ưu đãi từ ${dinhDangTienGio(Math.min(...uuDai))}`);
  }
  if (d.het_qua) phan.push(d.khi_het_qua?.qua ? `Tặng ${d.khi_het_qua.qua}` : "Hết quà");
  else if (d.moc?.length) {
    const m = d.moc[0];
    const muc = m.tu ? `Từ ${dinhDangTienGio(m.tu)}` : `Trên ${dinhDangTienGio(m.tren ?? 0)}`;
    phan.push(`${muc} tặng ${m.qua}${d.moc.length > 1 ? " …" : ""}`);
  } else if (d.qua) phan.push(`Tặng ${d.qua}`);
  return phan.length > 0 ? phan.join(" · ") : (d.hook ?? "");
}

/** Dựng 1 thẻ theo mẫu cố định. */
export function dungThe(d: Deal, spTheoMa: ReadonlyMap<string, SanPham>, homNay: string): TheKhuyenMai {
  const batDau = d.bat_dau ?? null;
  const ketThuc = d.ket_thuc ?? null;
  return {
    id: d.id,
    ten: d.ten,
    kieu: KIEU_DEAL[d.loai] ?? d.loai,
    nhan: nhanCuaDeal(d, spTheoMa),
    tomTat: tomTatDeal(d),
    dong: {
      maPos: d.ma_pos ?? "",
      noiVoiKhach: d.hook ?? "",
      gia: dongGia(d, spTheoMa),
      qua: dongQua(d),
      apDung: dongApDung(d, spTheoMa),
      dieuKien: d.dieu_kien ?? "",
      thoiGian:
        batDau && ketThuc
          ? `${ngayNgan(batDau)} – ${ngayNgan(ketThuc)}`
          : ketThuc
            ? `Đến ${ngayNgan(ketThuc)}`
            : batDau
              ? `Từ ${ngayNgan(batDau)}`
              : "",
    },
    hetQua: Boolean(d.het_qua),
    moiBatDau: batDau !== null && cachNgay(batDau, homNay) >= 0 && cachNgay(batDau, homNay) < 3,
    sapHet: ketThuc !== null && cachNgay(homNay, ketThuc) >= 0 && cachNgay(homNay, ketThuc) < 3,
    ketThuc,
  };
}

/** Deal đang chạy hôm nay → các nhóm theo nhãn (nhãn A–Z, "Chung" cuối; trong nhóm theo tên). */
export function nhomKhuyenMai(
  deals: readonly Deal[],
  sanPham: readonly SanPham[],
  homNay: string,
): NhomNhan[] {
  const spTheoMa = bangSanPham(sanPham);
  const theo = new Map<string, TheKhuyenMai[]>();
  for (const d of deals) {
    if (!hienThi(d, homNay)) continue;
    const t = dungThe(d, spTheoMa, homNay);
    theo.set(t.nhan, [...(theo.get(t.nhan) ?? []), t]);
  }
  return [...theo.entries()]
    .sort(([a], [b]) => (a === "Chung" ? 1 : b === "Chung" ? -1 : a.localeCompare(b, "vi")))
    .map(([nhan, the]) => ({ nhan, the: the.sort((x, y) => x.ten.localeCompare(y.ten, "vi")) }));
}

/** Các giai đoạn (bat_dau → ket_thuc) đang chạy, để hiện đầu tab. */
export function giaiDoan(nhom: readonly NhomNhan[]): string[] {
  const ds = new Set<string>();
  for (const n of nhom) for (const t of n.the) if (t.dong.thoiGian) ds.add(t.dong.thoiGian);
  return [...ds].sort();
}

// ===================== Khác so với lần trước =====================

/** Bản tóm tắt lưu ở máy: id → tên + các dòng của thẻ. */
export type BanLuuKhuyenMai = Record<string, { ten: string; dong: DongThe }>;

export const KHOA_BAN_LUU = "vive_khuyen_mai_da_nam";

export function banLuuTu(nhom: readonly NhomNhan[]): BanLuuKhuyenMai {
  const ban: BanLuuKhuyenMai = {};
  for (const n of nhom) for (const t of n.the) ban[t.id] = { ten: t.ten, dong: t.dong };
  return ban;
}

export function docBanLuu(chuoi: string | null): BanLuuKhuyenMai | null {
  if (!chuoi) return null;
  try {
    const v = JSON.parse(chuoi) as unknown;
    if (!v || typeof v !== "object" || Array.isArray(v)) return null;
    return v as BanLuuKhuyenMai;
  } catch {
    return null;
  }
}

export interface DongDoi {
  truong: keyof DongThe;
  truoc: string;
  sau: string;
}

export interface KhacBiet {
  /** id deal mới có so với lần trước. */
  moi: Set<string>;
  /** id → các dòng đã đổi. */
  doi: Map<string, DongDoi[]>;
  /** Deal lần trước có mà nay không còn. */
  daHet: Array<{ id: string; ten: string }>;
  tong: number;
}

/** So thẻ hiện tại với bản đã nắm. Chưa từng nắm (`truoc` null) → không báo khác. */
export function soKhacBiet(nhom: readonly NhomNhan[], truoc: BanLuuKhuyenMai | null): KhacBiet {
  const kq: KhacBiet = { moi: new Set(), doi: new Map(), daHet: [], tong: 0 };
  if (!truoc) return kq;
  const nay = banLuuTu(nhom);
  for (const [id, t] of Object.entries(nay)) {
    const cu = truoc[id];
    if (!cu) {
      kq.moi.add(id);
      continue;
    }
    const doi = THU_TU_DONG.filter((k) => (cu.dong?.[k] ?? "") !== t.dong[k]).map((k) => ({
      truong: k,
      truoc: cu.dong?.[k] ?? "",
      sau: t.dong[k],
    }));
    if (doi.length > 0) kq.doi.set(id, doi);
  }
  for (const [id, cu] of Object.entries(truoc)) if (!nay[id]) kq.daHet.push({ id, ten: cu.ten });
  kq.tong = kq.moi.size + kq.doi.size + kq.daHet.length;
  return kq;
}

// ===================== Hiện 1 dòng đã đổi: từ gì sang gì =====================

/** 1 mục khi so 2 danh sách: giữ nguyên, mới thêm, hoặc đã bỏ. */
export interface MucSoSanh {
  chu: string;
  trangThai: "giu" | "them" | "bo";
}

export type SoSanhGiaTri =
  | { kieu: "danh-sach"; noi: string; muc: MucSoSanh[] }
  | { kieu: "thay"; truoc: string; sau: string };

const NOI_DANH_SACH = ["; ", " + ", ", "] as const;

/**
 * So giá trị cũ và mới của 1 dòng (BOD 12/12: tóm tắt thay đổi phải ghi rõ đổi từ gì sang gì).
 * Dòng dạng danh sách (sản phẩm áp dụng, quà theo mốc...) mà còn chung mục thì so từng mục,
 * để chỉ phần thêm / bỏ nổi lên; còn lại hiện nguyên giá trị cũ → mới.
 */
export function soSanhGiaTri(truoc: string, sau: string): SoSanhGiaTri {
  for (const noi of NOI_DANH_SACH) {
    const cu = truoc ? truoc.split(noi) : [];
    const moi = sau ? sau.split(noi) : [];
    if (cu.length < 2 && moi.length < 2) continue;
    const boCu = new Set(cu);
    const boMoi = new Set(moi);
    if (!moi.some((m) => boCu.has(m))) continue;
    const muc: MucSoSanh[] = moi.map((m) => ({ chu: m, trangThai: boCu.has(m) ? "giu" : "them" }));
    for (const c of cu) if (!boMoi.has(c)) muc.push({ chu: c, trangThai: "bo" });
    return { kieu: "danh-sach", noi, muc };
  }
  return { kieu: "thay", truoc, sau };
}
