/**
 * Kho dữ liệu app "Ca làm việc": bản Supabase (service role, `layAdmin()`) và kho tạm trong bộ nhớ
 * cho máy dev/e2e (`choPhepKhoTam()`), cùng cách `lib/giu-hang/kho-giu-hang.ts`.
 *
 * Luật khóa 15 phút do trigger DB giữ; kho tạm chép lại đúng luật đó (cùng mã lỗi
 * `CA_QUA_15_PHUT` / `CA_KHONG_DOI_DUOC`) để dev/e2e chạy giống production.
 * Kho không có hàm xóa dòng.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { layAdmin, choPhepKhoTam } from "@/lib/supabase/admin";
import { layDanhSachDonGiuHangHomNay } from "@/lib/giu-hang/kho-giu-hang";
import { SAN_PHAM } from "@/lib/data";
import { MS_DUOC_SUA, chenhLechKet } from "./tinh";
import type {
  BangDong,
  CaMucChecklist,
  CaNgay,
  CaPhieu,
  CaTien,
  CaTienGhi,
  CaVatTu,
  DongTheoBang,
  LoaiPhieu,
  TrangThaiPhieu,
} from "./types";

export class LoiKhoCa extends Error {
  constructor(
    message: string,
    public ma?: string,
  ) {
    super(message);
    this.name = "LoiKhoCa";
  }
}

/** Lỗi khóa 15 phút / cột không đổi được từ trigger DB (hoặc kho tạm). */
export function laLoiKhoa15Phut(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e ?? "");
  return msg.includes("CA_QUA_15_PHUT") || msg.includes("CA_KHONG_DOI_DUOC");
}

export interface PhieuMoi {
  ngay: string;
  loai: LoaiPhieu;
  nguoi_lap: string;
  checklist: CaPhieu["checklist"];
  vat_tu: CaPhieu["vat_tu"];
  ghi_chu: string | null;
  thay_cho: string | null;
}

/** Ô của phiếu được đổi qua kho (không có người lập, ngày, loại, giờ tạo). */
export type SuaPhieu = Partial<
  Pick<
    CaPhieu,
    | "trang_thai"
    | "nguoi_nhan"
    | "hoan_tat_luc"
    | "nhan_luc"
    | "checklist"
    | "vat_tu"
    | "ghi_chu"
    | "ly_do_lech"
    | "anh"
  >
>;

/** Dòng mới: mọi cột trừ id, luc, sua_luc (kho/DB đặt). */
export type DongMoi<B extends BangDong> = Omit<DongTheoBang[B], "id" | "luc" | "sua_luc">;

export interface KhoCa {
  readonly loai: "supabase" | "tam";
  layPhieuTheoNgay(ngay: string): Promise<CaPhieu[]>;
  layPhieu(id: string): Promise<CaPhieu | null>;
  taoPhieu(p: PhieuMoi): Promise<CaPhieu>;
  /** Đổi phiếu. Có `khiTrangThai` thì chỉ đổi khi phiếu đang ở trạng thái đó; không khớp trả null. */
  capNhatPhieu(id: string, sua: SuaPhieu, khiTrangThai?: TrangThaiPhieu): Promise<CaPhieu | null>;
  layTien(phieuId: string): Promise<CaTien | null>;
  luuTien(tien: CaTienGhi): Promise<CaTien>;
  layMucChecklist(loai: LoaiPhieu): Promise<CaMucChecklist[]>;
  /** Tiền của nhiều phiếu (J2: màn Hôm nay, quỹ đầu ca). */
  layTienNhieuPhieu(phieuIds: string[]): Promise<CaTien[]>;
  /** Vật tư đang dùng, theo thứ tự. */
  layVatTu(): Promise<CaVatTu[]>;
  /** Tên nhân viên theo id (để hiện người lập, người nhận). */
  layTenNhanVien(ids: string[]): Promise<Record<string, string>>;
  layNgay(ngay: string): Promise<CaNgay | null>;
  luuGhiChuNgay(ngay: string, ghiChu: string | null, nguoi: string): Promise<CaNgay>;
  /** Số đơn giữ hàng đang chờ (mới / đã soạn). Chỉ đếm. */
  demDonGiuHangCho(): Promise<number>;
  themDong<B extends BangDong>(bang: B, dong: DongMoi<B>): Promise<DongTheoBang[B]>;
  layDong<B extends BangDong>(bang: B, id: number): Promise<DongTheoBang[B] | null>;
  suaDong<B extends BangDong>(
    bang: B,
    id: number,
    sua: Partial<DongTheoBang[B]>,
  ): Promise<DongTheoBang[B]>;
  layDongTheoNgay<B extends BangDong>(bang: B, ngay: string): Promise<DongTheoBang[B][]>;
  /** Đã có dòng khác `thay_cho` dòng này chưa. */
  coDongThayCho(bang: BangDong, id: number): Promise<boolean>;
  /** Tải ảnh (JPEG đã nén) lên bucket riêng tư `ca-anh`. */
  taiAnh(duongDan: string, bytes: Uint8Array, kieu: string): Promise<void>;
  /** URL ký hạn để xem ảnh trong bucket `ca-anh`; không có ảnh thì null. */
  urlAnh(duongDan: string, giay: number): Promise<string | null>;
}

export const BUCKET_ANH = "ca-anh";

// ===================== Supabase =====================

type LoiPostgrest = { message: string; code?: string } | null;

function nem(error: LoiPostgrest): void {
  if (error) throw new LoiKhoCa(error.message, error.code);
}

/** Bỏ cột tính để không ghi vào `chenh_lech`. */
function tienDeGhi(t: CaTienGhi): CaTienGhi {
  const ghi: Record<string, unknown> = { ...t };
  delete ghi.chenh_lech;
  delete ghi.cap_nhat_luc;
  return ghi as unknown as CaTienGhi;
}

export class KhoCaSupabase implements KhoCa {
  readonly loai = "supabase" as const;
  constructor(private db: SupabaseClient) {}

  async layPhieuTheoNgay(ngay: string) {
    const { data, error } = await this.db
      .from("ca_phieu")
      .select("*")
      .eq("ngay", ngay)
      .order("tao_luc", { ascending: true });
    nem(error);
    return (data ?? []) as CaPhieu[];
  }

  async layPhieu(id: string) {
    const { data, error } = await this.db.from("ca_phieu").select("*").eq("id", id).maybeSingle();
    nem(error);
    return (data as CaPhieu | null) ?? null;
  }

  async taoPhieu(p: PhieuMoi) {
    const { data, error } = await this.db.from("ca_phieu").insert(p).select("*").single();
    nem(error);
    return data as CaPhieu;
  }

  async capNhatPhieu(id: string, sua: SuaPhieu, khiTrangThai?: TrangThaiPhieu) {
    let q = this.db.from("ca_phieu").update(sua).eq("id", id);
    if (khiTrangThai) q = q.eq("trang_thai", khiTrangThai);
    const { data, error } = await q.select("*").maybeSingle();
    nem(error);
    return (data as CaPhieu | null) ?? null;
  }

  async layTien(phieuId: string) {
    const { data, error } = await this.db
      .from("ca_tien")
      .select("*")
      .eq("phieu_id", phieuId)
      .maybeSingle();
    nem(error);
    return (data as CaTien | null) ?? null;
  }

  async luuTien(tien: CaTienGhi) {
    const { data, error } = await this.db
      .from("ca_tien")
      .upsert(tienDeGhi(tien), { onConflict: "phieu_id" })
      .select("*")
      .single();
    nem(error);
    return data as CaTien;
  }

  async layMucChecklist(loai: LoaiPhieu) {
    const { data, error } = await this.db
      .from("ca_muc_checklist")
      .select("*")
      .eq("loai_phieu", loai)
      .eq("dang_dung", true)
      .order("thu_tu", { ascending: true });
    nem(error);
    return (data ?? []) as CaMucChecklist[];
  }

  async layTienNhieuPhieu(phieuIds: string[]) {
    if (phieuIds.length === 0) return [];
    const { data, error } = await this.db.from("ca_tien").select("*").in("phieu_id", phieuIds);
    nem(error);
    return (data ?? []) as CaTien[];
  }

  async layVatTu() {
    const { data, error } = await this.db
      .from("ca_vat_tu")
      .select("*")
      .eq("dang_dung", true)
      .order("thu_tu", { ascending: true });
    nem(error);
    return (data ?? []) as CaVatTu[];
  }

  async layTenNhanVien(ids: string[]) {
    if (ids.length === 0) return {};
    const { data, error } = await this.db.from("nhan_vien").select("id, ten").in("id", ids);
    nem(error);
    const kq: Record<string, string> = {};
    for (const nv of (data ?? []) as Array<{ id: string; ten: string | null }>)
      kq[nv.id] = nv.ten || "Nhân viên";
    return kq;
  }

  async layNgay(ngay: string) {
    const { data, error } = await this.db.from("ca_ngay").select("*").eq("ngay", ngay).maybeSingle();
    nem(error);
    return (data as CaNgay | null) ?? null;
  }

  async luuGhiChuNgay(ngay: string, ghiChu: string | null, nguoi: string) {
    const { data, error } = await this.db
      .from("ca_ngay")
      .upsert(
        {
          ngay,
          ghi_chu_dau_ca: ghiChu,
          cap_nhat_boi: nguoi,
          cap_nhat_luc: new Date().toISOString(),
        },
        { onConflict: "ngay" },
      )
      .select("*")
      .single();
    nem(error);
    return data as CaNgay;
  }

  async demDonGiuHangCho() {
    const { count, error } = await this.db
      .from("giu_hang")
      .select("id", { count: "exact", head: true })
      .in("trang_thai", ["moi", "da_soan"]);
    nem(error);
    return count ?? 0;
  }

  async themDong<B extends BangDong>(bang: B, dong: DongMoi<B>) {
    const { data, error } = await this.db.from(bang).insert(dong as never).select("*").single();
    nem(error);
    return data as DongTheoBang[B];
  }

  async layDong<B extends BangDong>(bang: B, id: number) {
    const { data, error } = await this.db.from(bang).select("*").eq("id", id).maybeSingle();
    nem(error);
    return (data as DongTheoBang[B] | null) ?? null;
  }

  async suaDong<B extends BangDong>(bang: B, id: number, sua: Partial<DongTheoBang[B]>) {
    const { data, error } = await this.db.from(bang).update(sua as never).eq("id", id).select("*").single();
    nem(error);
    return data as DongTheoBang[B];
  }

  async layDongTheoNgay<B extends BangDong>(bang: B, ngay: string) {
    const { data, error } = await this.db
      .from(bang)
      .select("*")
      .eq("ngay", ngay)
      .order("luc", { ascending: true })
      .limit(2000);
    nem(error);
    return (data ?? []) as DongTheoBang[B][];
  }

  async coDongThayCho(bang: BangDong, id: number) {
    const { count, error } = await this.db
      .from(bang)
      .select("id", { count: "exact", head: true })
      .eq("thay_cho", id);
    nem(error);
    return (count ?? 0) > 0;
  }

  async taiAnh(duongDan: string, bytes: Uint8Array, kieu: string) {
    const { error } = await this.db.storage
      .from(BUCKET_ANH)
      .upload(duongDan, bytes, { contentType: kieu, upsert: false });
    if (error) throw new LoiKhoCa(error.message);
  }

  async urlAnh(duongDan: string, giay: number) {
    const { data, error } = await this.db.storage.from(BUCKET_ANH).createSignedUrl(duongDan, giay);
    if (error) return null;
    return data?.signedUrl ?? null;
  }
}

// ===================== Kho tạm (dev/e2e) =====================

/** Checklist mẫu, chép từ seed của migration (bản nháp chờ OPI-008). */
const CHECKLIST_MAU: Array<[LoaiPhieu, string, CaMucChecklist["kieu"], boolean, number]> = [
  ["mo_ca", "Nhận quầy từ bảo vệ: tủ, kệ còn khóa, bạt còn che như lúc về", "tich", true, 10],
  ["mo_ca", "Bật đèn LED, nhạc", "tich", true, 20],
  ["mo_ca", "POS, máy in bill (in thử), máy cà thẻ, QR chuyển khoản, máy tính bảng /nhan-vien", "tich", true, 30],
  ["mo_ca", "Lau chỗ ca trước sót: kệ, gương, bàn", "tich", true, 40],
  ["mo_ca", "Tester: sát khuẩn cồn, đúng vị trí, còn hạn, có nhãn, nhãn nào cũng có", "tich", true, 50],
  ["mo_ca", "Kệ từng nhãn đúng sơ đồ; tag giá khớp POS", "tich", true, 60],
  ["mo_ca", "Dựng standee, POSM đúng chỗ", "tich", true, 70],
  ["mo_ca", "Đọc ghi chú đầu ca: KM đang chạy, việc giao hôm nay", "tich", true, 80],
  ["mo_ca", "Chụp 1 ảnh quầy", "anh", true, 90],
  ["mo_ca", "10:00 mở cửa", "tich", true, 100],
  ["giao_ca", "Kệ đã bù đủ, tester đúng chỗ, không rác, không thùng trong tầm mắt khách", "tich", true, 10],
  ["giao_ca", "Hàng sắp hết, sự cố, việc dở", "ghi_chu", false, 20],
  ["ket_ca", "Lau quầy, bàn, gương", "tich", true, 10],
  ["ket_ca", "Thu tester, lau sạch, cất tủ", "tich", true, 20],
  ["ket_ca", "Hàng lỗi, hỏng trong ngày để khu cách ly", "tich", true, 30],
  ["ket_ca", "Khóa két", "tich", true, 40],
  ["ket_ca", "Dọn rác, đổ đúng nơi tòa nhà", "tich", true, 50],
  ["ket_ca", "Che kệ, khóa tủ, tắt đèn, nhạc, thiết bị", "tich", true, 60],
  ["ket_ca", "Ghi chú cho ca sáng mai", "ghi_chu", false, 70],
  ["ket_ca", "Bàn giao bảo vệ", "tich", true, 80],
];

/** Vật tư mẫu, khớp danh sách BOD 08/12 (migration 20261208080000_ca_vat_tu_ghi_chu). */
const VAT_TU_MAU: CaVatTu[] = (
  [
    ["Bông tẩy trang", "gói"],
    ["Nước tẩy trang", "chai"],
    ["Sample", "gói"],
    ["Túi giấy VIVE", "cái"],
    ["Giấy in bill", "cuộn"],
    ["Nước lọc", "chai"],
    ["Ghim", "hộp"],
    ["Băng keo", "cuộn"],
    ["Khác", null],
  ] as const
).map(([ten, don_vi], i) => ({
  id: i + 1,
  ten,
  don_vi,
  dang_dung: true,
  thu_tu: (i + 1) * 10,
  ghi_chu_khi_thieu: ten === "Sample" || ten === "Khác",
  kieu: ten === "Khác" ? ("khac" as const) : ("muc" as const),
}));

/** Tài khoản thử của `xacThucNhanVien` (máy dev/e2e). */
const TEN_NHAN_VIEN_THU: Record<string, string> = {
  "dev-nv": "Quầy VIVE (thử)",
  "dev-kho": "Kho VIVE (thử)",
  dev: "Quản trị VIVE (thử)",
};

interface KhoTamDuLieu {
  phieu: CaPhieu[];
  tien: Map<string, CaTien>;
  ngay: Map<string, CaNgay>;
  checklist: CaMucChecklist[];
  dong: { [B in BangDong]: DongTheoBang[B][] };
  soTiep: number;
  /** Ảnh tải lên ở dev/e2e: đường dẫn → data URL. */
  anh: Map<string, string>;
}

declare global {
  var __VIVE_CA_DEV__: KhoTamDuLieu | undefined;
}

function taoDuLieuTam(): KhoTamDuLieu {
  const bay = new Date().toISOString();
  return {
    phieu: [],
    tien: new Map(),
    ngay: new Map(),
    checklist: CHECKLIST_MAU.map(([loai_phieu, noi_dung, kieu, bat_buoc, thu_tu], i) => ({
      id: i + 1,
      loai_phieu,
      noi_dung,
      kieu,
      bat_buoc,
      thu_tu,
      dang_dung: true,
      tao_luc: bay,
    })),
    dong: { ca_dem_hang: [], ca_xuat_nhap_kho: [], ca_hang_loi: [] },
    soTiep: 1,
    anh: new Map(),
  };
}

function duLieuTam(): KhoTamDuLieu {
  if (!globalThis.__VIVE_CA_DEV__) globalThis.__VIVE_CA_DEV__ = taoDuLieuTam();
  return globalThis.__VIVE_CA_DEV__;
}

/** Xóa sạch kho tạm (chỉ cho test). */
export function datLaiKhoCaTam(): void {
  globalThis.__VIVE_CA_DEV__ = taoDuLieuTam();
}

const banSao = <T>(x: T): T => structuredClone(x);

function quaMoc(moc: string | null): boolean {
  return moc !== null && new Date(moc).getTime() < Date.now() - MS_DUOC_SUA;
}

/** Giống private.ca_moc_khoa_phieu. */
function mocKhoaPhieu(p: CaPhieu): string | null {
  if (p.trang_thai === "xong" || p.trang_thai === "bao_lech") return p.nhan_luc ?? p.hoan_tat_luc;
  if (p.trang_thai === "cho_nhan") return p.hoan_tat_luc;
  return null;
}

/** Ràng buộc check của bảng ca_phieu. */
function kiemRangBuocPhieu(p: CaPhieu): void {
  if (p.loai !== "giao_ca" && !["nhap", "xong"].includes(p.trang_thai))
    throw new LoiKhoCa("ca_phieu_check: chỉ giao ca có bước nhận", "23514");
  if (p.trang_thai !== "nhap" && !p.hoan_tat_luc)
    throw new LoiKhoCa("ca_phieu_check: thiếu hoan_tat_luc", "23514");
  if (p.trang_thai === "bao_lech" && !(p.ly_do_lech ?? "").trim())
    throw new LoiKhoCa("ca_phieu_check: báo lệch cần lý do", "23514");
  if (
    p.loai === "giao_ca" &&
    (p.trang_thai === "xong" || p.trang_thai === "bao_lech") &&
    (!p.nguoi_nhan || !p.nhan_luc)
  )
    throw new LoiKhoCa("ca_phieu_check: thiếu người nhận", "23514");
}

const COT_NHAN_CA = ["trang_thai", "nguoi_nhan", "nhan_luc", "ly_do_lech"];

function boCot(p: CaPhieu, cot: string[]): string {
  const o: Record<string, unknown> = { ...p };
  for (const c of cot) delete o[c];
  return JSON.stringify(o, Object.keys(o).sort());
}

/** Ràng buộc check của 3 bảng dòng. */
function kiemRangBuocDong(bang: BangDong, d: DongTheoBang[BangDong]): void {
  const min = bang === "ca_dem_hang" ? 0 : 1;
  if (!Number.isInteger(d.so_luong) || d.so_luong < min)
    throw new LoiKhoCa(`${bang}_check: số lượng không hợp lệ`, "23514");
  if (bang === "ca_hang_loi") {
    const h = d as DongTheoBang["ca_hang_loi"];
    if ((h.loai === "hong_tai_quay" || h.loai === "loi_nsx") && !h.anh_path)
      throw new LoiKhoCa("ca_hang_loi_check: cần ảnh", "23514");
  }
}

function kiemSanPham(id: string): void {
  if (!SAN_PHAM.some((sp) => sp.id === id))
    throw new LoiKhoCa(`Không có sản phẩm ${id}`, "23503");
}

export class KhoCaTam implements KhoCa {
  readonly loai = "tam" as const;

  async layPhieuTheoNgay(ngay: string) {
    return banSao(duLieuTam().phieu.filter((p) => p.ngay === ngay));
  }

  async layPhieu(id: string) {
    const p = duLieuTam().phieu.find((x) => x.id === id);
    return p ? banSao(p) : null;
  }

  async taoPhieu(p: PhieuMoi) {
    const kho = duLieuTam();
    if (p.thay_cho && !kho.phieu.some((x) => x.id === p.thay_cho))
      throw new LoiKhoCa("Phiếu thay_cho không tồn tại", "23503");
    const bay = new Date().toISOString();
    const moi: CaPhieu = {
      id: crypto.randomUUID(),
      ngay: p.ngay,
      loai: p.loai,
      trang_thai: "nhap",
      nguoi_lap: p.nguoi_lap,
      nguoi_nhan: null,
      bat_dau_luc: bay,
      hoan_tat_luc: null,
      nhan_luc: null,
      checklist: banSao(p.checklist ?? {}),
      vat_tu: banSao(p.vat_tu ?? {}),
      ghi_chu: p.ghi_chu,
      ly_do_lech: null,
      anh: [],
      thay_cho: p.thay_cho,
      tao_luc: bay,
    };
    kho.phieu.push(moi);
    return banSao(moi);
  }

  async capNhatPhieu(id: string, sua: SuaPhieu, khiTrangThai?: TrangThaiPhieu) {
    const kho = duLieuTam();
    const i = kho.phieu.findIndex((x) => x.id === id);
    if (i < 0) return null;
    const cu = kho.phieu[i];
    if (khiTrangThai && cu.trang_thai !== khiTrangThai) return null;
    const moi: CaPhieu = { ...cu, ...banSao(sua) };
    // private.ca_khoa_phieu
    const laNhanCa =
      cu.trang_thai === "cho_nhan" &&
      (moi.trang_thai === "xong" || moi.trang_thai === "bao_lech") &&
      boCot(moi, COT_NHAN_CA) === boCot(cu, COT_NHAN_CA);
    if (!laNhanCa && quaMoc(mocKhoaPhieu(cu)))
      throw new LoiKhoCa(`CA_QUA_15_PHUT: phiếu ${id} đã khóa, hãy lập phiếu mới (thay_cho)`, "P0001");
    kiemRangBuocPhieu(moi);
    kho.phieu[i] = moi;
    return banSao(moi);
  }

  async layTien(phieuId: string) {
    const t = duLieuTam().tien.get(phieuId);
    return t ? banSao(t) : null;
  }

  async luuTien(tien: CaTienGhi) {
    const kho = duLieuTam();
    const p = kho.phieu.find((x) => x.id === tien.phieu_id);
    if (!p) throw new LoiKhoCa("Phiếu không tồn tại", "23503");
    // private.ca_khoa_tien
    if (quaMoc(mocKhoaPhieu(p)))
      throw new LoiKhoCa(`CA_QUA_15_PHUT: tiền của phiếu ${p.id} đã khóa`, "P0001");
    if (tien.bill_huy > 0 && !(tien.ly_do_bill_huy ?? "").trim())
      throw new LoiKhoCa("ca_tien_check: hủy bill cần lý do", "23514");
    const ghi = tienDeGhi(tien);
    const moi: CaTien = {
      ...ghi,
      menh_gia: banSao(ghi.menh_gia ?? {}),
      chenh_lech: chenhLechKet(ghi),
      cap_nhat_luc: new Date().toISOString(),
    };
    kho.tien.set(tien.phieu_id, moi);
    return banSao(moi);
  }

  async layMucChecklist(loai: LoaiPhieu) {
    return banSao(
      duLieuTam()
        .checklist.filter((m) => m.loai_phieu === loai && m.dang_dung)
        .sort((a, b) => a.thu_tu - b.thu_tu),
    );
  }

  async layTienNhieuPhieu(phieuIds: string[]) {
    const kho = duLieuTam();
    return banSao(phieuIds.flatMap((id) => kho.tien.get(id) ?? []));
  }

  async layVatTu() {
    return banSao(VAT_TU_MAU);
  }

  async layTenNhanVien(ids: string[]) {
    const kq: Record<string, string> = {};
    for (const id of ids) kq[id] = TEN_NHAN_VIEN_THU[id] ?? "Nhân viên";
    return kq;
  }

  async layNgay(ngay: string) {
    const n = duLieuTam().ngay.get(ngay);
    return n ? banSao(n) : null;
  }

  async luuGhiChuNgay(ngay: string, ghiChu: string | null, nguoi: string) {
    const moi: CaNgay = {
      ngay,
      ghi_chu_dau_ca: ghiChu,
      cap_nhat_boi: nguoi,
      cap_nhat_luc: new Date().toISOString(),
    };
    duLieuTam().ngay.set(ngay, moi);
    return banSao(moi);
  }

  async demDonGiuHangCho() {
    const ds = await layDanhSachDonGiuHangHomNay();
    return ds.filter((d) => d.trangThai === "moi" || d.trangThai === "da_soan").length;
  }

  async themDong<B extends BangDong>(bang: B, dong: DongMoi<B>) {
    const kho = duLieuTam();
    kiemSanPham(dong.san_pham_id);
    const ds = kho.dong[bang] as DongTheoBang[B][];
    if (dong.thay_cho !== null && !ds.some((d) => d.id === dong.thay_cho))
      throw new LoiKhoCa("Dòng thay_cho không tồn tại", "23503");
    const moi = {
      ...banSao(dong),
      id: kho.soTiep++,
      luc: new Date().toISOString(),
      sua_luc: null,
    } as DongTheoBang[B];
    kiemRangBuocDong(bang, moi);
    ds.push(moi);
    return banSao(moi);
  }

  async layDong<B extends BangDong>(bang: B, id: number) {
    const d = (duLieuTam().dong[bang] as DongTheoBang[B][]).find((x) => x.id === id);
    return d ? banSao(d) : null;
  }

  async suaDong<B extends BangDong>(bang: B, id: number, sua: Partial<DongTheoBang[B]>) {
    const ds = duLieuTam().dong[bang] as DongTheoBang[B][];
    const i = ds.findIndex((x) => x.id === id);
    if (i < 0) throw new LoiKhoCa("Không tìm thấy dòng", "PGRST116");
    const cu = ds[i];
    // private.ca_khoa_dong_15_phut
    if (quaMoc(cu.luc))
      throw new LoiKhoCa(
        `CA_QUA_15_PHUT: dòng ${id} đã quá 15 phút, hãy nhập lần mới (thay_cho)`,
        "P0001",
      );
    const moi = { ...cu, ...banSao(sua) } as DongTheoBang[B];
    if (
      moi.id !== cu.id ||
      moi.nguoi !== cu.nguoi ||
      moi.luc !== cu.luc ||
      moi.thay_cho !== cu.thay_cho ||
      moi.ngay !== cu.ngay
    )
      throw new LoiKhoCa("CA_KHONG_DOI_DUOC: không đổi người, giờ, ngày, thay_cho", "P0001");
    if (moi.san_pham_id !== cu.san_pham_id) kiemSanPham(moi.san_pham_id);
    kiemRangBuocDong(bang, moi);
    moi.sua_luc = new Date().toISOString();
    ds[i] = moi;
    return banSao(moi);
  }

  async layDongTheoNgay<B extends BangDong>(bang: B, ngay: string) {
    return banSao((duLieuTam().dong[bang] as DongTheoBang[B][]).filter((d) => d.ngay === ngay));
  }

  async coDongThayCho(bang: BangDong, id: number) {
    return (duLieuTam().dong[bang] as Array<{ thay_cho: number | null }>).some(
      (d) => d.thay_cho === id,
    );
  }

  async taiAnh(duongDan: string, bytes: Uint8Array, kieu: string) {
    const kho = duLieuTam();
    if (kho.anh.has(duongDan)) throw new LoiKhoCa("Ảnh đã tồn tại", "23505");
    kho.anh.set(duongDan, `data:${kieu};base64,${Buffer.from(bytes).toString("base64")}`);
  }

  async urlAnh(duongDan: string) {
    return duLieuTam().anh.get(duongDan) ?? null;
  }
}

const khoTam = new KhoCaTam();

/** Kho đang dùng: Supabase khi có khóa service role, kho tạm khi được phép, còn lại báo lỗi. */
export function layKhoCa(): KhoCa {
  const admin = layAdmin();
  if (admin) return new KhoCaSupabase(admin);
  if (choPhepKhoTam()) return khoTam;
  throw new LoiKhoCa("Chưa cấu hình SUPABASE_SERVICE_ROLE_KEY trên server");
}
