import giaChuongTrinh from "@/data/qr-gia-chuong-trinh.json";
import quaTangQr from "@/data/qr-qua-tang.json";
import type { NgonNgu } from "@/i18n/ngon-ngu";
import { anhTrongRepo, duongDanAnhCoThat } from "@/lib/anh";
import { SAN_PHAM } from "@/lib/data";
import type { DanhMuc, SanPham } from "@/lib/data/types";
import { dinhDangGia } from "@/lib/dinh-dang";
import { choPhepKhoTam, layAdmin } from "@/lib/supabase/admin";
import quetEn from "@/messages/en/quet.json";
import quetVi from "@/messages/vi/quet.json";

export const MA_QR_SAN_PHAM_RE = /^sp[0-9]{4,}$/;

export function laMaQrSanPham(ma: string): boolean {
  return MA_QR_SAN_PHAM_RE.test(ma);
}

export interface SanPhamQr {
  id: string;
  ma_qr: string;
  thuong_hieu: string;
  ten_hien_thi: string;
  ten_en?: string | null;
  quy_cach: string | null;
  gia_goc: number | null;
  gia_ban: number;
  giam_tren_tag: string | null;
  danh_muc: DanhMuc;
  thanh_phan: string[];
  con_hang: SanPham["con_hang"];
  hien_thi: boolean;
  anh: string | null;
  anh_phu: string[];
  video: string | null;
  diem_noi_bat: string[];
  diem_noi_bat_en: string[];
  cach_dung: string | null;
  cach_dung_en: string | null;
  nguon_noi_dung: string | null;
  pho_bien?: number;
  /** PRD-005 (W085). Cột có thể chưa có trên Supabase: thiếu thì coi là trống. */
  mo_ta?: string | null;
  mo_ta_en?: string | null;
  loai_da?: string[];
  thanh_phan_noi_bat?: string[];
  thanh_phan_noi_bat_en?: string[];
  thanh_phan_day_du?: string | null;
  khuyen_dung?: string | null;
  khuyen_dung_en?: string | null;
  loai_da_phu_hop_nhat?: string[];
  xuat_xu?: string | null;
  xuat_xu_en?: string | null;
  nha_phan_phoi?: string | null;
  so_cong_bo?: string | null;
}

export interface SanPhamGoiYQr {
  id: string;
  ma_qr: string | null;
  thuong_hieu: string;
  ten_hien_thi: string;
  ten_en?: string | null;
  quy_cach: string | null;
  gia_ban: number;
  gia_goc: number | null;
  giam_tren_tag: string | null;
  anh: string | null;
  danh_muc: DanhMuc;
}

export interface KetQuaTrangQr {
  sanPham: SanPhamQr;
  goiY: SanPhamGoiYQr[];
}

export function laTamNgung(sp: Pick<SanPhamQr, "hien_thi" | "con_hang">): boolean {
  return !sp.hien_thi || sp.con_hang === "false";
}

export function layTenHienThiQr(
  sp: Pick<SanPhamQr, "ten_hien_thi" | "ten_en">,
  ngonNgu: NgonNgu,
): string {
  if (ngonNgu === "en" && sp.ten_en?.trim()) return sp.ten_en.trim();
  return sp.ten_hien_thi;
}

export function layGiaHienThi(
  sp: Pick<SanPhamQr, "gia_ban" | "gia_goc" | "giam_tren_tag">,
  ngonNgu: NgonNgu,
): { giaBan: string; giaGoc: string | null; giam: string | null } {
  const giaBan = dinhDangGia(sp.gia_ban, ngonNgu);
  const giaGoc =
    sp.gia_goc && sp.gia_goc > sp.gia_ban
      ? dinhDangGia(sp.gia_goc, ngonNgu)
      : null;
  const giam = sp.giam_tren_tag?.trim() ? sp.giam_tren_tag.trim() : null;
  return { giaBan, giaGoc, giam };
}

/** Có giá để hiện: gia_ban là số dương (null, 0, NaN đều coi là chưa có giá). */
export function coGiaHienThi(sp: { gia_ban: number | null }): boolean {
  return typeof sp.gia_ban === "number" && Number.isFinite(sp.gia_ban) && sp.gia_ban > 0;
}

interface DongGiaChuongTrinh {
  gia: number;
  vi: string;
  en: string;
}

interface GiaChuongTrinh {
  chi_mua: DongGiaChuongTrinh;
  /** Bỏ từ QD-SALE-018 (11/12): LOPOE chỉ còn "Mua 2 tính tiền 1". */
  mua_kem?: DongGiaChuongTrinh;
}

export interface GiaChuongTrinhHienThi {
  /** Số lớn nổi bật, theo chi_mua.gia. */
  giaLon: string;
  /** Các dòng nguyên văn trong file: [chi_mua] hoặc [chi_mua, mua_kem]. */
  dong: string[];
}

/**
 * Giá chương trình cho sản phẩm trong data/qr-gia-chuong-trinh.json
 * (LOPOE, QD-SALE-018: 1 dòng "Mua 2 tính tiền 1"). Sản phẩm khác trả null.
 */
export function layGiaChuongTrinh(
  idSanPham: string,
  ngonNgu: NgonNgu,
  nguon: Record<string, GiaChuongTrinh> = giaChuongTrinh.san_pham,
): GiaChuongTrinhHienThi | null {
  if (!Object.prototype.hasOwnProperty.call(nguon, idSanPham)) return null;
  const ct = nguon[idSanPham];
  if (!ct?.chi_mua) return null;
  const cau = (d: DongGiaChuongTrinh) => (ngonNgu === "en" && d.en?.trim() ? d.en : d.vi);
  const dong = [cau(ct.chi_mua)];
  if (ct.mua_kem) dong.push(cau(ct.mua_kem));
  return {
    giaLon: dinhDangGia(ct.chi_mua.gia, ngonNgu),
    dong,
  };
}

export interface CauQuaTang {
  vi: string;
  en?: string | null;
}

/**
 * Dòng quà tặng của nhãn cho sản phẩm trong data/qr-qua-tang.json
 * (QD-SALE-016/017). EN thiếu thì dùng VI; id lạ trả [].
 */
export function layQuaTangQr(
  idSanPham: string,
  ngonNgu: NgonNgu,
  nguon: Record<string, CauQuaTang[]> = quaTangQr.san_pham as Record<
    string,
    CauQuaTang[]
  >,
): string[] {
  if (!Object.prototype.hasOwnProperty.call(nguon, idSanPham)) return [];
  const ds = nguon[idSanPham];
  if (!Array.isArray(ds)) return [];
  const ketQua: string[] = [];
  for (const c of ds) {
    const vi = c?.vi?.trim() ?? "";
    const en = c?.en?.trim() ?? "";
    const cau = ngonNgu === "en" && en ? en : vi;
    if (cau) ketQua.push(cau);
  }
  return ketQua;
}

export function layDiemNoiBatQr(
  sp: Pick<SanPhamQr, "diem_noi_bat" | "diem_noi_bat_en">,
  ngonNgu: NgonNgu,
): string[] {
  const ds =
    ngonNgu === "en" && sp.diem_noi_bat_en.length > 0
      ? sp.diem_noi_bat_en
      : sp.diem_noi_bat;
  return ds.map((s) => s.trim()).filter(Boolean);
}

export function layCachDungQr(
  sp: Pick<SanPhamQr, "cach_dung" | "cach_dung_en">,
  ngonNgu: NgonNgu,
): string | null {
  const raw =
    ngonNgu === "en" && sp.cach_dung_en?.trim()
      ? sp.cach_dung_en
      : sp.cach_dung;
  const sach = raw?.trim();
  return sach ? sach : null;
}

export function layDanhSachMediaQr(
  sp: Pick<SanPhamQr, "anh" | "anh_phu" | "video"> & { id?: string },
): { anh: string[]; video: string | null } {
  const seen = new Set<string>();
  const anh: string[] = [];
  // Cột anh trống mà repo có ảnh thẻ theo id (PRD 11/12: 8 SP bổ sung tag QR) thì dùng ảnh repo.
  const anhChinh = sp.anh?.trim() ? sp.anh : anhTrongRepo(sp.id ?? null);
  for (const nguon of [anhChinh, ...sp.anh_phu]) {
    const src = duongDanAnhCoThat(nguon, "the");
    if (src && !seen.has(src)) {
      seen.add(src);
      anh.push(src);
    }
  }
  const vidRaw = sp.video?.trim() ?? "";
  const video =
    vidRaw.startsWith("https://") || vidRaw.startsWith("/") ? vidRaw : null;
  return { anh, video };
}

function chuoiSach(v: string | null | undefined): string | null {
  const t = typeof v === "string" ? v.trim() : "";
  return t ? t : null;
}

function mangSach(v: string[] | null | undefined): string[] {
  return Array.isArray(v) ? v.map((x) => x.trim()).filter(Boolean) : [];
}

/** Chọn bản EN khi có, không thì bản VI (cột không có bản EN hiện nguyên văn). */
function chonNgonNgu(vi: string | null | undefined, en: string | null | undefined, ngonNgu: NgonNgu): string | null {
  if (ngonNgu === "en") return chuoiSach(en) ?? chuoiSach(vi);
  return chuoiSach(vi);
}

export function nhanLoaiDa(ma: string, ngonNgu: NgonNgu): string {
  const bang: Record<string, string> =
    ngonNgu === "en" ? quetEn.nhan.loaiDa : quetVi.nhan.loaiDa;
  return bang[ma] ?? ma;
}

export interface ThongTinThemQr {
  moTa: string | null;
  thanhPhanNoiBat: string[];
  khuyenDung: string | null;
  loaiDaDungDuoc: string[];
  loaiDaPhuHopNhat: string[];
  thanhPhanDayDu: string | null;
  xuatXu: string | null;
  nhaPhanPhoi: string | null;
  soCongBo: string | null;
}

/**
 * Dựng các khối thông tin thêm của trang /q/ (W085, PRD-005).
 * Trống thì trả null / mảng rỗng để trang ẩn khối (QD-BOD-106).
 * Số công bố chỉ hiện khi có dữ liệu (BOD 11/12 12:30).
 */
export function layThongTinThemQr(sp: SanPhamQr, ngonNgu: NgonNgu): ThongTinThemQr {
  const tpVi = mangSach(sp.thanh_phan_noi_bat);
  const tpEn = mangSach(sp.thanh_phan_noi_bat_en);
  return {
    moTa: chonNgonNgu(sp.mo_ta, sp.mo_ta_en, ngonNgu),
    thanhPhanNoiBat: ngonNgu === "en" && tpEn.length > 0 ? tpEn : tpVi,
    khuyenDung: chonNgonNgu(sp.khuyen_dung, sp.khuyen_dung_en, ngonNgu),
    loaiDaDungDuoc: mangSach(sp.loai_da).map((m) => nhanLoaiDa(m, ngonNgu)),
    loaiDaPhuHopNhat: mangSach(sp.loai_da_phu_hop_nhat).map((m) => nhanLoaiDa(m, ngonNgu)),
    thanhPhanDayDu: chuoiSach(sp.thanh_phan_day_du),
    xuatXu: chonNgonNgu(sp.xuat_xu, sp.xuat_xu_en, ngonNgu),
    nhaPhanPhoi: chuoiSach(sp.nha_phan_phoi),
    soCongBo: chuoiSach(sp.so_cong_bo),
  };
}

/** Tên miền ngắn để hiện ở dòng Nguồn thông tin (bỏ www.). Không phải URL thì null. */
export function tenMienNguon(url: string): string | null {
  if (!/^https?:\/\//i.test(url)) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export const DANH_MUC_NHAN_QR: Record<DanhMuc, { vi: string; en: string }> = {
  "sua-rua-mat": { vi: quetVi.qrSanPham.danhMuc["sua-rua-mat"], en: quetEn.qrSanPham.danhMuc["sua-rua-mat"] },
  "nuoc-can-bang": { vi: quetVi.qrSanPham.danhMuc["nuoc-can-bang"], en: quetEn.qrSanPham.danhMuc["nuoc-can-bang"] },
  "toner-pad": { vi: quetVi.qrSanPham.danhMuc["toner-pad"], en: quetEn.qrSanPham.danhMuc["toner-pad"] },
  "tinh-chat": { vi: quetVi.qrSanPham.danhMuc["tinh-chat"], en: quetEn.qrSanPham.danhMuc["tinh-chat"] },
  "kem-duong": { vi: quetVi.qrSanPham.danhMuc["kem-duong"], en: quetEn.qrSanPham.danhMuc["kem-duong"] },
  "mat-na": { vi: quetVi.qrSanPham.danhMuc["mat-na"], en: quetEn.qrSanPham.danhMuc["mat-na"] },
  "chong-nang": { vi: quetVi.qrSanPham.danhMuc["chong-nang"], en: quetEn.qrSanPham.danhMuc["chong-nang"] },
  "trang-diem": { vi: quetVi.qrSanPham.danhMuc["trang-diem"], en: quetEn.qrSanPham.danhMuc["trang-diem"] },
  "duong-the": { vi: quetVi.qrSanPham.danhMuc["duong-the"], en: quetEn.qrSanPham.danhMuc["duong-the"] },
  "duong-moi": { vi: quetVi.qrSanPham.danhMuc["duong-moi"], en: quetEn.qrSanPham.danhMuc["duong-moi"] },
  "mieng-dan": { vi: quetVi.qrSanPham.danhMuc["mieng-dan"], en: quetEn.qrSanPham.danhMuc["mieng-dan"] },
  "thiet-bi": { vi: quetVi.qrSanPham.danhMuc["thiet-bi"], en: quetEn.qrSanPham.danhMuc["thiet-bi"] },
  "dich-vu": { vi: quetVi.qrSanPham.danhMuc["dich-vu"], en: quetEn.qrSanPham.danhMuc["dich-vu"] },
};

export const NHAN_TRANG_QR = {
  vi: quetVi.qrSanPham,
  en: quetEn.qrSanPham,
} as const;

const COT_GOI_Y_QR = [
  "id",
  "ma_qr",
  "thuong_hieu",
  "ten_hien_thi",
  "ten_en",
  "quy_cach",
  "gia_ban",
  "gia_goc",
  "giam_tren_tag",
  "anh",
  "danh_muc",
].join(",");

function chuanHoaMangChuoi(v: unknown): string[] {
  return Array.isArray(v)
    ? v.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
    : [];
}

function chuoiHoacNull(v: unknown): string | null {
  return typeof v === "string" ? v : null;
}

export function chuanHoaSanPhamQr(row: Record<string, unknown>): SanPhamQr {
  return {
    id: String(row.id ?? ""),
    ma_qr: String(row.ma_qr ?? ""),
    thuong_hieu: String(row.thuong_hieu ?? ""),
    ten_hien_thi: String(row.ten_hien_thi ?? ""),
    ten_en: typeof row.ten_en === "string" ? row.ten_en : null,
    quy_cach: typeof row.quy_cach === "string" ? row.quy_cach : null,
    gia_goc: typeof row.gia_goc === "number" ? row.gia_goc : null,
    gia_ban: Number(row.gia_ban ?? 0),
    giam_tren_tag: typeof row.giam_tren_tag === "string" ? row.giam_tren_tag : null,
    danh_muc: row.danh_muc as DanhMuc,
    thanh_phan: chuanHoaMangChuoi(row.thanh_phan),
    con_hang: (row.con_hang as SanPham["con_hang"]) ?? "true",
    hien_thi: Boolean(row.hien_thi),
    anh: typeof row.anh === "string" ? row.anh : null,
    anh_phu: chuanHoaMangChuoi(row.anh_phu),
    video: typeof row.video === "string" ? row.video : null,
    diem_noi_bat: chuanHoaMangChuoi(row.diem_noi_bat),
    diem_noi_bat_en: chuanHoaMangChuoi(row.diem_noi_bat_en),
    cach_dung: typeof row.cach_dung === "string" ? row.cach_dung : null,
    cach_dung_en: typeof row.cach_dung_en === "string" ? row.cach_dung_en : null,
    nguon_noi_dung:
      typeof row.nguon_noi_dung === "string" ? row.nguon_noi_dung : null,
    pho_bien: typeof row.pho_bien === "number" ? row.pho_bien : undefined,
    mo_ta: chuoiHoacNull(row.mo_ta),
    mo_ta_en: chuoiHoacNull(row.mo_ta_en),
    loai_da: chuanHoaMangChuoi(row.loai_da),
    thanh_phan_noi_bat: chuanHoaMangChuoi(row.thanh_phan_noi_bat),
    thanh_phan_noi_bat_en: chuanHoaMangChuoi(row.thanh_phan_noi_bat_en),
    thanh_phan_day_du: chuoiHoacNull(row.thanh_phan_day_du),
    khuyen_dung: chuoiHoacNull(row.khuyen_dung),
    khuyen_dung_en: chuoiHoacNull(row.khuyen_dung_en),
    loai_da_phu_hop_nhat: chuanHoaMangChuoi(row.loai_da_phu_hop_nhat),
    xuat_xu: chuoiHoacNull(row.xuat_xu),
    xuat_xu_en: chuoiHoacNull(row.xuat_xu_en),
    nha_phan_phoi: chuoiHoacNull(row.nha_phan_phoi),
    so_cong_bo: chuoiHoacNull(row.so_cong_bo),
  };
}

function layDuLieuThuNghiemDev(maQr: string): KetQuaTrangQr | null {
  const daSap = [...SAN_PHAM].sort((a, b) =>
    a.thuong_hieu !== b.thuong_hieu
      ? a.thuong_hieu.localeCompare(b.thuong_hieu)
      : a.id.localeCompare(b.id),
  );
  const banDo = new Map<string, SanPham>();
  daSap.forEach((sp, i) => {
    banDo.set(`sp${String(i + 1).padStart(4, "0")}`, sp);
  });

  let goc: SanPham | undefined = banDo.get(maQr);
  let tamNgungMau = false;
  if (!goc && maQr === "sp9999" && daSap.length > 0) {
    goc = { ...daSap[0], hien_thi: false };
    tamNgungMau = true;
  }
  if (!goc && maQr === "sp9998" && daSap.length > 0) {
    // Mẫu thử e2e (QD-BOD-106): sản phẩm chỉ có tên, không giá, ảnh, nội dung.
    const g = daSap[0];
    return {
      sanPham: {
        id: "MAU-CHI-CO-TEN",
        ma_qr: maQr,
        thuong_hieu: "",
        ten_hien_thi: "San pham mau chi co ten",
        ten_en: null,
        quy_cach: null,
        gia_goc: null,
        gia_ban: 0,
        giam_tren_tag: null,
        danh_muc: g.danh_muc,
        thanh_phan: [],
        con_hang: "true",
        hien_thi: true,
        anh: null,
        anh_phu: [],
        video: null,
        diem_noi_bat: [],
        diem_noi_bat_en: [],
        cach_dung: null,
        cach_dung_en: null,
        nguon_noi_dung: null,
      },
      goiY: [],
    };
  }
  if (!goc) return null;

  const laMauSp0001 = maQr === "sp0001" && !tamNgungMau;
  const sanPham: SanPhamQr = {
    id: goc.id,
    ma_qr: maQr,
    thuong_hieu: goc.thuong_hieu,
    ten_hien_thi: goc.ten_hien_thi,
    ten_en: goc.ten_en ?? null,
    quy_cach: goc.quy_cach,
    gia_goc: goc.gia_goc,
    gia_ban: goc.gia_ban,
    giam_tren_tag: goc.giam_tren_tag,
    danh_muc: goc.danh_muc,
    thanh_phan: goc.thanh_phan,
    con_hang: goc.con_hang,
    hien_thi: goc.hien_thi,
    anh: goc.anh,
    anh_phu: [],
    video: null,
    diem_noi_bat: laMauSp0001
      ? [
          goc.mo_ta?.trim() || quetVi.qrSanPham.nguonMau,
          goc.quy_cach ? goc.quy_cach : "",
        ].filter(Boolean)
      : goc.mo_ta?.trim()
        ? [goc.mo_ta.trim()]
        : [],
    diem_noi_bat_en: laMauSp0001
      ? [
          goc.mo_ta_en?.trim() || quetEn.qrSanPham.nguonMau,
          goc.quy_cach ? goc.quy_cach : "",
        ].filter(Boolean)
      : goc.mo_ta_en?.trim()
        ? [goc.mo_ta_en.trim()]
        : [],
    cach_dung: laMauSp0001 ? quetVi.qrSanPham.cachDungMau : null,
    cach_dung_en: laMauSp0001 ? quetEn.qrSanPham.cachDungMau : null,
    nguon_noi_dung: laMauSp0001
      ? `${quetVi.qrSanPham.nguonMau} · ${goc.thuong_hieu}`
      : null,
    pho_bien: goc.pho_bien,
    loai_da: goc.loai_da ?? [],
  };

  const goiY: SanPhamGoiYQr[] = [];
  for (const [maGoiY, sp] of banDo.entries()) {
    if (sp.id === goc.id) continue;
    if (sp.danh_muc !== goc.danh_muc) continue;
    if (!sp.hien_thi || sp.con_hang === "false") continue;
    goiY.push({
      id: sp.id,
      ma_qr: maGoiY,
      thuong_hieu: sp.thuong_hieu,
      ten_hien_thi: sp.ten_hien_thi,
      ten_en: sp.ten_en ?? null,
      quy_cach: sp.quy_cach,
      gia_ban: sp.gia_ban,
      gia_goc: sp.gia_goc,
      giam_tren_tag: sp.giam_tren_tag,
      anh: sp.anh,
      danh_muc: sp.danh_muc,
    });
    if (goiY.length >= 4) break;
  }

  return { sanPham, goiY };
}

/**
 * Đọc dữ liệu trang `/q/<ma_qr>` ở server bằng service role (`layAdmin()`)
 * để mở được cả sản phẩm đã tắt `hien_thi`. Fallback dữ liệu tĩnh khi dev/e2e.
 */
export async function layDuLieuTrangQr(
  maQr: string,
): Promise<KetQuaTrangQr | null> {
  if (!laMaQrSanPham(maQr)) return null;

  const sb = layAdmin();
  if (!sb) {
    return choPhepKhoTam() ? layDuLieuThuNghiemDev(maQr) : null;
  }

  const { data, error } = await sb
    .from("san_pham")
    // select("*"): các cột PRD-005 có thể chưa có trên Supabase, đọc có kiểm kiểu.
    .select("*")
    .eq("ma_qr", maQr)
    .maybeSingle();

  if (error || !data) {
    return choPhepKhoTam() ? layDuLieuThuNghiemDev(maQr) : null;
  }

  const sanPham = chuanHoaSanPhamQr(data as unknown as Record<string, unknown>);

  const { data: goiYRows } = await sb
    .from("san_pham")
    .select(COT_GOI_Y_QR)
    .eq("danh_muc", sanPham.danh_muc)
    .eq("hien_thi", true)
    .neq("con_hang", "false")
    .neq("id", sanPham.id)
    .order("pho_bien", { ascending: false })
    .limit(4);

  const goiY: SanPhamGoiYQr[] = (goiYRows ?? []).map((r) => {
    const row = r as unknown as Record<string, unknown>;
    return {
      id: String(row.id ?? ""),
      ma_qr: typeof row.ma_qr === "string" ? row.ma_qr : null,
      thuong_hieu: String(row.thuong_hieu ?? ""),
      ten_hien_thi: String(row.ten_hien_thi ?? ""),
      ten_en: typeof row.ten_en === "string" ? row.ten_en : null,
      quy_cach: typeof row.quy_cach === "string" ? row.quy_cach : null,
      gia_ban: Number(row.gia_ban ?? 0),
      gia_goc: typeof row.gia_goc === "number" ? row.gia_goc : null,
      giam_tren_tag:
        typeof row.giam_tren_tag === "string" ? row.giam_tren_tag : null,
      anh: typeof row.anh === "string" ? row.anh : null,
      danh_muc: row.danh_muc as DanhMuc,
    };
  });

  return { sanPham, goiY };
}
