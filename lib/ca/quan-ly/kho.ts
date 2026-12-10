/**
 * Kho đọc/ghi riêng của màn Quản lý + Lịch sử (#195). Không sửa `lib/ca/kho-ca.ts`:
 * phần dùng chung (phiếu theo ngày, tiền, nhân viên, ghi chú ngày) vẫn qua `KhoCa`.
 *
 * - Supabase: service role (`layAdmin()`), như `KhoCaSupabase`.
 * - Kho tạm (dev/e2e): đọc/ghi thẳng dữ liệu kho tạm của `KhoCaTam` (cùng khoang) để mục
 *   checklist thêm ở đây hiện ngay ở phiếu mới; bình luận, nhật ký đọc từ đó. Vật tư, cấu hình
 *   sản phẩm giữ ở kho tạm riêng của màn này (kho tạm `KhoCaTam` dùng vật tư mẫu cố định).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { layAdmin, choPhepKhoTam } from "@/lib/supabase/admin";
import { KhoCaTam, LoiKhoCa } from "@/lib/ca/kho-ca";
import type {
  BangDong,
  CaMucChecklist,
  CaPhieu,
  CaVatTu,
  DongTheoBang,
} from "@/lib/ca/types";

/** ca_cau_hinh_san_pham (kèm cột quy đổi POS, migration 20261209020000). */
export interface CauHinhSanPham {
  san_pham_id: string;
  nhom_chu_luc: boolean;
  so_chuan_ke: number | null;
  ghi_chu: string | null;
  so_cai_moi_don_vi_pos: number;
  cap_nhat_luc?: string;
}

/** ca_ton_pos */
export interface TonPosDong {
  id: number;
  lo: string;
  ngay: string;
  san_pham_id: string | null;
  ma_hang: string;
  ton: number;
  nguoi: string;
  luc: string;
}

export type TonPosMoi = Omit<TonPosDong, "id" | "luc">;

/** ca_nhat_ky */
export interface DongNhatKy {
  id: number;
  bang: string;
  ban_ghi_id: string | null;
  hanh_dong: "INSERT" | "UPDATE" | "DELETE";
  nguoi: string | null;
  luc: string;
  cu: Record<string, unknown> | null;
  moi: Record<string, unknown> | null;
}

/** ca_binh_luan */
export interface BinhLuanPhieu {
  id: number;
  phieu_id: string;
  nguoi: string;
  noi_dung: string;
  luc: string;
}

export type MucChecklistMoi = Omit<CaMucChecklist, "id" | "tao_luc">;
export type SuaMucChecklist = Partial<Omit<CaMucChecklist, "id" | "tao_luc">>;
export type VatTuMoi = Omit<CaVatTu, "id">;
export type SuaVatTu = Partial<Omit<CaVatTu, "id">>;

export interface KhoQuanLy {
  /** Phiếu có `ngay` trong [tu, den] (mọi trạng thái). */
  layPhieuKhoang(tu: string, den: string): Promise<CaPhieu[]>;
  layDongKhoang<B extends BangDong>(bang: B, tu: string, den: string): Promise<DongTheoBang[B][]>;
  /** Mọi mục checklist (cả mục đang ẩn). */
  layChecklistTatCa(): Promise<CaMucChecklist[]>;
  themChecklist(m: MucChecklistMoi): Promise<CaMucChecklist>;
  suaChecklist(id: number, sua: SuaMucChecklist): Promise<CaMucChecklist | null>;
  /** Mọi vật tư (cả mục đang ẩn). */
  layVatTuTatCa(): Promise<CaVatTu[]>;
  themVatTu(v: VatTuMoi): Promise<CaVatTu>;
  suaVatTu(id: number, sua: SuaVatTu): Promise<CaVatTu | null>;
  layCauHinh(ids: string[]): Promise<CauHinhSanPham[]>;
  layCauHinhTatCa(): Promise<CauHinhSanPham[]>;
  luuCauHinh(c: Omit<CauHinhSanPham, "cap_nhat_luc">): Promise<CauHinhSanPham>;
  luuLoTonPos(dong: readonly TonPosMoi[]): Promise<TonPosDong[]>;
  layLoTonPosMoiNhat(): Promise<TonPosDong[]>;
  /** Nhật ký của các bản ghi (bảng + id), mới nhất trước. */
  layNhatKy(bang: string[], banGhiId: string): Promise<DongNhatKy[]>;
  layBinhLuan(phieuId: string): Promise<BinhLuanPhieu[]>;
}

type LoiPostgrest = { message: string; code?: string } | null;

function nem(error: LoiPostgrest): void {
  if (error) throw new LoiKhoCa(error.message, error.code);
}

const TRANG = 1000;
const SO_DONG_TOI_DA = 20_000;

export class KhoQuanLySupabase implements KhoQuanLy {
  constructor(private db: SupabaseClient) {}

  async layPhieuKhoang(tu: string, den: string) {
    const kq: CaPhieu[] = [];
    for (let i = 0; i < SO_DONG_TOI_DA; i += TRANG) {
      const { data, error } = await this.db
        .from("ca_phieu")
        .select("*")
        .gte("ngay", tu)
        .lte("ngay", den)
        .order("tao_luc", { ascending: true })
        .range(i, i + TRANG - 1);
      nem(error);
      const trang = (data ?? []) as CaPhieu[];
      kq.push(...trang);
      if (trang.length < TRANG) break;
    }
    return kq;
  }

  async layDongKhoang<B extends BangDong>(bang: B, tu: string, den: string) {
    const kq: DongTheoBang[B][] = [];
    for (let i = 0; i < SO_DONG_TOI_DA; i += TRANG) {
      const { data, error } = await this.db
        .from(bang)
        .select("*")
        .gte("ngay", tu)
        .lte("ngay", den)
        .order("id", { ascending: true })
        .range(i, i + TRANG - 1);
      nem(error);
      const trang = (data ?? []) as DongTheoBang[B][];
      kq.push(...trang);
      if (trang.length < TRANG) break;
    }
    return kq;
  }

  async layChecklistTatCa() {
    const { data, error } = await this.db
      .from("ca_muc_checklist")
      .select("*")
      .order("loai_phieu", { ascending: true })
      .order("thu_tu", { ascending: true });
    nem(error);
    return (data ?? []) as CaMucChecklist[];
  }

  async themChecklist(m: MucChecklistMoi) {
    const { data, error } = await this.db.from("ca_muc_checklist").insert(m).select("*").single();
    nem(error);
    return data as CaMucChecklist;
  }

  async suaChecklist(id: number, sua: SuaMucChecklist) {
    const { data, error } = await this.db
      .from("ca_muc_checklist")
      .update(sua)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    nem(error);
    return (data as CaMucChecklist | null) ?? null;
  }

  async layVatTuTatCa() {
    const { data, error } = await this.db
      .from("ca_vat_tu")
      .select("*")
      .order("thu_tu", { ascending: true });
    nem(error);
    return (data ?? []) as CaVatTu[];
  }

  async themVatTu(v: VatTuMoi) {
    const { data, error } = await this.db.from("ca_vat_tu").insert(v).select("*").single();
    nem(error);
    return data as CaVatTu;
  }

  async suaVatTu(id: number, sua: SuaVatTu) {
    const { data, error } = await this.db
      .from("ca_vat_tu")
      .update(sua)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    nem(error);
    return (data as CaVatTu | null) ?? null;
  }

  async layCauHinh(ids: string[]) {
    if (ids.length === 0) return [];
    const { data, error } = await this.db
      .from("ca_cau_hinh_san_pham")
      .select("*")
      .in("san_pham_id", ids);
    nem(error);
    return (data ?? []) as CauHinhSanPham[];
  }

  async layCauHinhTatCa() {
    const kq: CauHinhSanPham[] = [];
    for (let i = 0; i < SO_DONG_TOI_DA; i += TRANG) {
      const { data, error } = await this.db
        .from("ca_cau_hinh_san_pham")
        .select("*")
        .order("san_pham_id", { ascending: true })
        .range(i, i + TRANG - 1);
      nem(error);
      const trang = (data ?? []) as CauHinhSanPham[];
      kq.push(...trang);
      if (trang.length < TRANG) break;
    }
    return kq;
  }

  async luuCauHinh(c: Omit<CauHinhSanPham, "cap_nhat_luc">) {
    const { data, error } = await this.db
      .from("ca_cau_hinh_san_pham")
      .upsert({ ...c, cap_nhat_luc: new Date().toISOString() }, { onConflict: "san_pham_id" })
      .select("*")
      .single();
    nem(error);
    return data as CauHinhSanPham;
  }

  async luuLoTonPos(dong: readonly TonPosMoi[]) {
    if (dong.length === 0) return [];
    const kq: TonPosDong[] = [];
    const KICH_THUOC = 500;
    for (let i = 0; i < dong.length; i += KICH_THUOC) {
      const { data, error } = await this.db
        .from("ca_ton_pos")
        .insert(dong.slice(i, i + KICH_THUOC))
        .select("*");
      nem(error);
      kq.push(...((data ?? []) as TonPosDong[]));
    }
    return kq;
  }

  async layLoTonPosMoiNhat() {
    const { data: moiNhat, error: errLo } = await this.db
      .from("ca_ton_pos")
      .select("lo")
      .order("luc", { ascending: false })
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle();
    nem(errLo);
    const lo = (moiNhat as { lo: string } | null)?.lo;
    if (!lo) return [];
    const kq: TonPosDong[] = [];
    for (let i = 0; i < SO_DONG_TOI_DA; i += TRANG) {
      const { data, error } = await this.db
        .from("ca_ton_pos")
        .select("*")
        .eq("lo", lo)
        .order("id", { ascending: true })
        .range(i, i + TRANG - 1);
      nem(error);
      const trang = (data ?? []) as TonPosDong[];
      kq.push(...trang);
      if (trang.length < TRANG) break;
    }
    return kq;
  }

  async layNhatKy(bang: string[], banGhiId: string) {
    const { data, error } = await this.db
      .from("ca_nhat_ky")
      .select("*")
      .in("bang", bang)
      .eq("ban_ghi_id", banGhiId)
      .order("luc", { ascending: false })
      .limit(200);
    nem(error);
    return (data ?? []) as DongNhatKy[];
  }

  async layBinhLuan(phieuId: string) {
    const { data, error } = await this.db
      .from("ca_binh_luan")
      .select("*")
      .eq("phieu_id", phieuId)
      .order("luc", { ascending: true })
      .limit(500);
    nem(error);
    return (data ?? []) as BinhLuanPhieu[];
  }
}

// ===================== Kho tạm (dev/e2e) =====================

interface QuanLyTam {
  vatTu: CaVatTu[] | null;
  cauHinh: Map<string, CauHinhSanPham>;
  tonPos: TonPosDong[];
}

declare global {
  var __VIVE_CA_QUAN_LY_DEV__: Map<string, QuanLyTam> | undefined;
}

const banSao = <T>(x: T): T => structuredClone(x);

function phanTam(khoang: string): QuanLyTam {
  const tatCa = (globalThis.__VIVE_CA_QUAN_LY_DEV__ ??= new Map());
  let d = tatCa.get(khoang);
  if (!d) {
    if (tatCa.size >= 200) tatCa.delete(tatCa.keys().next().value as string);
    d = { vatTu: null, cauHinh: new Map(), tonPos: [] };
    tatCa.set(khoang, d);
  }
  return d;
}

/** Đặt lại phần kho tạm riêng của màn Quản lý (chỉ cho test). */
export function datLaiQuanLyTam(): void {
  globalThis.__VIVE_CA_QUAN_LY_DEV__ = new Map();
}

export class KhoQuanLyTam implements KhoQuanLy {
  private ca: KhoCaTam;
  constructor(private khoang?: string) {
    this.ca = new KhoCaTam(khoang);
  }

  /** Dữ liệu kho tạm của `KhoCaTam` cùng khoang (gọi 1 hàm đọc để chắc đã khởi tạo). */
  private async duLieuCa() {
    await this.ca.layNgay("1970-01-01");
    const d = this.khoang
      ? globalThis.__VIVE_CA_DEV_KHOANG__?.get(this.khoang)
      : globalThis.__VIVE_CA_DEV__;
    if (!d) throw new LoiKhoCa("Kho tạm chưa sẵn sàng");
    return d;
  }

  private get rieng() {
    return phanTam(this.khoang ?? "");
  }

  async layPhieuKhoang(tu: string, den: string) {
    const d = await this.duLieuCa();
    return banSao(d.phieu.filter((p) => p.ngay >= tu && p.ngay <= den));
  }

  async layDongKhoang<B extends BangDong>(bang: B, tu: string, den: string) {
    const d = await this.duLieuCa();
    return banSao((d.dong[bang] as DongTheoBang[B][]).filter((x) => x.ngay >= tu && x.ngay <= den));
  }

  async layChecklistTatCa() {
    const d = await this.duLieuCa();
    return banSao(
      [...d.checklist].sort((a, b) => a.loai_phieu.localeCompare(b.loai_phieu) || a.thu_tu - b.thu_tu),
    );
  }

  async themChecklist(m: MucChecklistMoi) {
    const d = await this.duLieuCa();
    if (!m.noi_dung.trim()) throw new LoiKhoCa("ca_muc_checklist_check: nội dung trống", "23514");
    const moi: CaMucChecklist = {
      ...banSao(m),
      id: d.checklist.reduce((x, c) => Math.max(x, c.id), 0) + 1,
      tao_luc: new Date().toISOString(),
    };
    d.checklist.push(moi);
    return banSao(moi);
  }

  async suaChecklist(id: number, sua: SuaMucChecklist) {
    const d = await this.duLieuCa();
    const i = d.checklist.findIndex((c) => c.id === id);
    if (i < 0) return null;
    d.checklist[i] = { ...d.checklist[i], ...banSao(sua) };
    return banSao(d.checklist[i]);
  }

  private async vatTu(): Promise<CaVatTu[]> {
    const r = this.rieng;
    if (!r.vatTu) r.vatTu = await this.ca.layVatTu();
    return r.vatTu;
  }

  async layVatTuTatCa() {
    return banSao([...(await this.vatTu())].sort((a, b) => a.thu_tu - b.thu_tu));
  }

  async themVatTu(v: VatTuMoi) {
    const ds = await this.vatTu();
    if (ds.some((x) => x.ten === v.ten)) throw new LoiKhoCa("duplicate key ca_vat_tu_ten_key", "23505");
    const moi: CaVatTu = { ...banSao(v), id: ds.reduce((x, c) => Math.max(x, c.id), 0) + 1 };
    ds.push(moi);
    return banSao(moi);
  }

  async suaVatTu(id: number, sua: SuaVatTu) {
    const ds = await this.vatTu();
    const i = ds.findIndex((x) => x.id === id);
    if (i < 0) return null;
    if (sua.ten !== undefined && ds.some((x) => x.id !== id && x.ten === sua.ten))
      throw new LoiKhoCa("duplicate key ca_vat_tu_ten_key", "23505");
    ds[i] = { ...ds[i], ...banSao(sua) };
    return banSao(ds[i]);
  }

  async layCauHinh(ids: string[]) {
    const m = this.rieng.cauHinh;
    return banSao(ids.flatMap((id) => m.get(id) ?? []));
  }

  async layCauHinhTatCa() {
    return banSao([...this.rieng.cauHinh.values()]);
  }

  async luuCauHinh(c: Omit<CauHinhSanPham, "cap_nhat_luc">) {
    const moi = { ...banSao(c), cap_nhat_luc: new Date().toISOString() };
    this.rieng.cauHinh.set(c.san_pham_id, moi);
    return banSao(moi);
  }

  async luuLoTonPos(dong: readonly TonPosMoi[]) {
    const ds = this.rieng.tonPos;
    let maxId = ds.reduce((x, d) => Math.max(x, d.id), 0);
    const luc = new Date().toISOString();
    const moi: TonPosDong[] = dong.map((d) => ({
      ...banSao(d),
      id: ++maxId,
      luc,
    }));
    ds.push(...moi);
    return banSao(moi);
  }

  async layLoTonPosMoiNhat() {
    const ds = this.rieng.tonPos;
    if (ds.length === 0) return [];
    let moi = ds[0];
    for (const d of ds) {
      if (d.luc > moi.luc || (d.luc === moi.luc && d.id > moi.id)) moi = d;
    }
    return banSao(ds.filter((d) => d.lo === moi.lo));
  }

  /** Nhật ký kho tạm do `KhoCaTam` ghi (#212: phiếu, tiền, bình luận). */
  async layNhatKy(bang: string[], banGhiId: string) {
    const d = await this.duLieuCa();
    return banSao(
      (d.nhatKy as DongNhatKy[])
        .filter((n) => bang.includes(n.bang) && n.ban_ghi_id === banGhiId)
        .sort((a, b) => b.luc.localeCompare(a.luc)),
    );
  }

  async layBinhLuan(phieuId: string) {
    return this.ca.layBinhLuan([phieuId]);
  }
}

/** Kho của màn Quản lý: Supabase khi có khóa service role, kho tạm khi được phép. */
export function layKhoQuanLy(dev?: { khoang?: string }): KhoQuanLy {
  const admin = layAdmin();
  if (admin) return new KhoQuanLySupabase(admin);
  if (choPhepKhoTam()) return new KhoQuanLyTam(dev?.khoang);
  throw new LoiKhoCa("Chưa cấu hình SUPABASE_SERVICE_ROLE_KEY trên server");
}
