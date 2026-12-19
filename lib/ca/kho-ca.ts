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
import { laQuanTriSua } from "./quan-tri-sua";
import { nguoiLapConTrongCa } from "./hien-thi";
import type {
  BangDong,
  CaBinhLuan,
  CaNhapMay,
  CaNhatKy,
  CaLichTruc,
  CaMucChecklist,
  CaNgay,
  CaPhieu,
  CaTien,
  CaTienGhi,
  CaVatTu,
  CaYeuCauSua,
  DongTheoBang,
  LoaiPhieu,
  NhanVienCa,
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
    /** #206: chuyển người lập khi phiếu còn nháp; huỷ phiếu nháp. */
    | "nguoi_lap"
    | "huy_boi"
    | "ly_do_huy"
    /** #212: server đặt sau khi kiểm vai trò quản trị (bỏ khoá 15 phút). */
    | "quan_tri_sua_boi"
    | "quan_tri_sua_luc"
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
  /** Mọi dòng của 1 bảng (mọi ngày, cả bản cũ), theo giờ ghi — cho Tồn hàng (#207). */
  layDongTatCa<B extends BangDong>(bang: B): Promise<DongTheoBang[B][]>;
  /** Đã có dòng khác `thay_cho` dòng này chưa. */
  coDongThayCho(bang: BangDong, id: number): Promise<boolean>;
  /** Mọi nhân viên (id, tên, vai trò, cờ tài khoản thử). */
  layNhanVien(): Promise<NhanVienCa[]>;
  /** Email đăng nhập của nhân viên (để gửi nhắc đóng ca), khóa = id. */
  layEmailNhanVien(ids: string[]): Promise<Record<string, string>>;
  /** Lịch trực từ ngày tới ngày (gồm 2 đầu). */
  layLichTruc(tuNgay: string, denNgay: string): Promise<CaLichTruc[]>;
  /** Thay lịch của các ngày trong `ngay` bằng `lich` (ngày không có dòng nào thì thành trống). */
  luuLichTruc(ngay: string[], lich: CaLichTruc[], nguoi: string): Promise<void>;
  /** URL ký hạn để xem ảnh CŨ trong bucket `ca-anh` (ảnh mới lưu Drive, #205); không có thì null. */
  urlAnh(duongDan: string, giay: number): Promise<string | null>;
  /** Bình luận của các phiếu (#212), theo giờ. */
  layBinhLuan(phieuIds: string[]): Promise<CaBinhLuan[]>;
  /** Thêm bình luận (không có sửa / xoá). */
  themBinhLuan(b: Pick<CaBinhLuan, "phieu_id" | "nguoi" | "noi_dung">): Promise<CaBinhLuan>;
  /** Nhật ký thay đổi phiếu + tiền của 1 phiếu (`ca_nhat_ky`), theo giờ. */
  layNhatKyPhieu(phieuId: string): Promise<CaNhatKy[]>;
  /** Ghi (đè) nháp còn trên máy của 1 người cho 1 phiếu đã khoá (`ca_nhap_may`, BOD 13/12). */
  luuNhapMay(x: Pick<CaNhapMay, "phieu_id" | "nguoi" | "du_lieu" | "luu_tren_may_luc">): Promise<CaNhapMay>;
  /** Nháp còn trên máy của các phiếu. */
  layNhapMay(phieuIds: string[]): Promise<CaNhapMay[]>;
  /** W097: Danh sách yêu cầu sửa của 1 phiếu (mới nhất trước). */
  layYeuCauSuaTheoPhieu(phieuId: string): Promise<CaYeuCauSua[]>;
  /** W097: Tạo yêu cầu sửa phiếu sau khi khoá (tối đa 3 yêu cầu cho_duyet / phiếu). */
  taoYeuCauSua(input: { phieu_id: string; nguoi_gui: string; noi_dung: string }): Promise<CaYeuCauSua>;
  /** W097: Quản trị xem toàn bộ yêu cầu chờ duyệt + lịch sử xử lý trong `soNgayLichSu` ngày gần nhất. */
  layYeuCauSuaQuanLy(soNgayLichSu?: number): Promise<CaYeuCauSua[]>;
  /** W097: Quản trị duyệt cho_duyet → dong_y / tu_choi. */
  duyetYeuCauSua(input: {
    id: string;
    trang_thai: "dong_y" | "tu_choi";
    phan_hoi: string | null;
    duyet_boi: string;
  }): Promise<CaYeuCauSua | null>;
}

export const BUCKET_ANH = "ca-anh";

const TRANG_DONG = 1000;
/** Chặn trên khi đọc mọi dòng 1 bảng (đủ cho nhiều năm của 1 quầy). */
const SO_DONG_TON_TOI_DA = 50_000;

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

  async layDongTatCa<B extends BangDong>(bang: B) {
    // PostgREST trả tối đa 1000 dòng/lần: đọc theo trang
    const kq: DongTheoBang[B][] = [];
    for (let tu = 0; tu < SO_DONG_TON_TOI_DA; tu += TRANG_DONG) {
      const { data, error } = await this.db
        .from(bang)
        .select("*")
        .order("id", { ascending: true })
        .range(tu, tu + TRANG_DONG - 1);
      nem(error);
      const trang = (data ?? []) as DongTheoBang[B][];
      kq.push(...trang);
      if (trang.length < TRANG_DONG) break;
    }
    return kq;
  }

  async coDongThayCho(bang: BangDong, id: number) {
    const { count, error } = await this.db
      .from(bang)
      .select("id", { count: "exact", head: true })
      .eq("thay_cho", id);
    nem(error);
    return (count ?? 0) > 0;
  }

  async layNhanVien() {
    const { data, error } = await this.db
      .from("nhan_vien")
      .select("id, ten, vai_tro, la_tai_khoan_thu")
      .order("ten", { ascending: true });
    nem(error);
    return ((data ?? []) as Array<Partial<NhanVienCa> & { id: string }>).map((nv) => ({
      id: nv.id,
      ten: nv.ten || "Nhân viên",
      vai_tro: nv.vai_tro ?? "nhan_vien",
      la_tai_khoan_thu: nv.la_tai_khoan_thu === true,
    }));
  }

  async layEmailNhanVien(ids: string[]) {
    const kq: Record<string, string> = {};
    for (const id of ids) {
      const { data, error } = await this.db.auth.admin.getUserById(id);
      if (!error && data.user?.email) kq[id] = data.user.email;
    }
    return kq;
  }

  async layLichTruc(tuNgay: string, denNgay: string) {
    const { data, error } = await this.db
      .from("ca_lich_truc")
      .select("ngay, vai, nhan_vien_id, ghi_chu")
      .gte("ngay", tuNgay)
      .lte("ngay", denNgay)
      .order("ngay", { ascending: true });
    nem(error);
    return (data ?? []) as CaLichTruc[];
  }

  async luuLichTruc(ngay: string[], lich: CaLichTruc[], nguoi: string) {
    if (ngay.length === 0) return;
    // Lịch là bảng cấu hình: thay cả ngày (nhật ký DB vẫn ghi từng dòng xoá / thêm)
    const { error } = await this.db.from("ca_lich_truc").delete().in("ngay", ngay);
    nem(error);
    if (lich.length === 0) return;
    const { error: loiThem } = await this.db
      .from("ca_lich_truc")
      .insert(lich.map((l) => ({ ...l, cap_nhat_boi: nguoi })));
    nem(loiThem);
  }

  async urlAnh(duongDan: string, giay: number) {
    const { data, error } = await this.db.storage.from(BUCKET_ANH).createSignedUrl(duongDan, giay);
    if (error) return null;
    return data?.signedUrl ?? null;
  }

  async layBinhLuan(phieuIds: string[]) {
    if (phieuIds.length === 0) return [];
    const { data, error } = await this.db
      .from("ca_binh_luan")
      .select("*")
      .in("phieu_id", phieuIds)
      .order("luc", { ascending: true })
      .limit(2000);
    nem(error);
    return (data ?? []) as CaBinhLuan[];
  }

  async themBinhLuan(b: Pick<CaBinhLuan, "phieu_id" | "nguoi" | "noi_dung">) {
    const { data, error } = await this.db.from("ca_binh_luan").insert(b).select("*").single();
    nem(error);
    return data as CaBinhLuan;
  }

  async luuNhapMay(x: Pick<CaNhapMay, "phieu_id" | "nguoi" | "du_lieu" | "luu_tren_may_luc">) {
    const { data, error } = await this.db
      .from("ca_nhap_may")
      .upsert({ ...x, gui_luc: new Date().toISOString() }, { onConflict: "phieu_id,nguoi" })
      .select("*")
      .single();
    nem(error);
    return data as CaNhapMay;
  }

  async layNhapMay(phieuIds: string[]) {
    if (phieuIds.length === 0) return [];
    const { data, error } = await this.db
      .from("ca_nhap_may")
      .select("*")
      .in("phieu_id", phieuIds)
      .order("gui_luc", { ascending: true })
      .limit(2000);
    nem(error);
    return (data ?? []) as CaNhapMay[];
  }

  async layYeuCauSuaTheoPhieu(phieuId: string) {
    const { data, error } = await this.db
      .from("ca_yeu_cau_sua")
      .select("*")
      .eq("phieu_id", phieuId)
      .order("gui_luc", { ascending: false })
      .limit(100);
    nem(error);
    return (data ?? []) as CaYeuCauSua[];
  }

  async taoYeuCauSua(input: { phieu_id: string; nguoi_gui: string; noi_dung: string }) {
    const { count, error: errDem } = await this.db
      .from("ca_yeu_cau_sua")
      .select("id", { count: "exact", head: true })
      .eq("phieu_id", input.phieu_id)
      .eq("trang_thai", "cho_duyet");
    nem(errDem);
    if ((count ?? 0) >= 3) {
      throw new LoiKhoCa("Phiếu này đã có tối đa 3 yêu cầu đang chờ duyệt.", "CA_YEU_CAU_TOI_DA");
    }
    const { data, error } = await this.db
      .from("ca_yeu_cau_sua")
      .insert({
        phieu_id: input.phieu_id,
        nguoi_gui: input.nguoi_gui,
        noi_dung: input.noi_dung,
        trang_thai: "cho_duyet",
      })
      .select("*")
      .single();
    if (error) {
      if (error.code === "42501") {
        throw new LoiKhoCa("Không gửi được yêu cầu (chỉ người lập phiếu, tối đa 3 yêu cầu đang chờ).", "CA_YEU_CAU_TOI_DA");
      }
      nem(error);
    }
    return data as CaYeuCauSua;
  }

  async layYeuCauSuaQuanLy(soNgayLichSu = 30) {
    const moc = new Date(Date.now() - soNgayLichSu * 86_400_000).toISOString();
    const { data, error } = await this.db
      .from("ca_yeu_cau_sua")
      .select("*")
      .or(`trang_thai.eq.cho_duyet,gui_luc.gte.${moc}`)
      .order("gui_luc", { ascending: false })
      .limit(500);
    nem(error);
    return (data ?? []) as CaYeuCauSua[];
  }

  async duyetYeuCauSua(input: {
    id: string;
    trang_thai: "dong_y" | "tu_choi";
    phan_hoi: string | null;
    duyet_boi: string;
  }) {
    const { data, error } = await this.db
      .from("ca_yeu_cau_sua")
      .update({
        trang_thai: input.trang_thai,
        phan_hoi: input.phan_hoi,
        duyet_boi: input.duyet_boi,
        duyet_luc: new Date().toISOString(),
      })
      .eq("id", input.id)
      .eq("trang_thai", "cho_duyet")
      .select("*")
      .maybeSingle();
    nem(error);
    return (data ?? null) as CaYeuCauSua | null;
  }

  async layNhatKyPhieu(phieuId: string) {
    const { data, error } = await this.db
      .from("ca_nhat_ky")
      .select("*")
      .in("bang", ["ca_phieu", "ca_tien"])
      .eq("ban_ghi_id", phieuId)
      .order("luc", { ascending: true })
      .limit(500);
    nem(error);
    return (data ?? []) as CaNhatKy[];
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

/** Tài khoản của `xacThucNhanVien` trên máy dev/e2e. */
const NHAN_VIEN_DEV: Array<Omit<NhanVienCa, "la_tai_khoan_thu">> = [
  { id: "dev-nv", ten: "Quầy VIVE (thử)", vai_tro: "nhan_vien" },
  { id: "dev-kho", ten: "Kho VIVE (thử)", vai_tro: "kho" },
  { id: "dev", ten: "Quản trị VIVE (thử)", vai_tro: "quan_tri" },
];
const EMAIL_NHAN_VIEN_DEV: Record<string, string> = {
  "dev-nv": "booth@vive.vn",
  "dev-kho": "kho@vive.vn",
  dev: "admin@vive.vn",
};
const TEN_NHAN_VIEN_THU: Record<string, string> = Object.fromEntries(
  NHAN_VIEN_DEV.map((nv) => [nv.id, nv.ten]),
);

interface KhoTamDuLieu {
  phieu: CaPhieu[];
  tien: Map<string, CaTien>;
  ngay: Map<string, CaNgay>;
  checklist: CaMucChecklist[];
  dong: { [B in BangDong]: DongTheoBang[B][] };
  soTiep: number;
  /** Ảnh tải lên ở dev/e2e: đường dẫn → data URL. */
  anh: Map<string, string>;
  lich: CaLichTruc[];
  /** Id tài khoản dev đang đóng vai "tài khoản thử" (`la_tai_khoan_thu`). */
  taiKhoanThu: Set<string>;
  binhLuan: CaBinhLuan[];
  /** Nhật ký (chỉ phiếu, tiền, bình luận) như trigger private.ca_ghi_nhat_ky. */
  nhatKy: CaNhatKy[];
  /** `ca_nhap_may` (BOD 13/12). */
  nhapMay?: CaNhapMay[];
  /** `ca_yeu_cau_sua` (W097, BOD 19/12). */
  yeuCauSua?: CaYeuCauSua[];
}

declare global {
  var __VIVE_CA_DEV__: KhoTamDuLieu | undefined;
  /** Kho tạm tách theo khoang (mỗi test e2e 1 khoang, xem `KhoCaTam`). */
  var __VIVE_CA_DEV_KHOANG__: Map<string, KhoTamDuLieu> | undefined;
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
    lich: [],
    taiKhoanThu: new Set(),
    binhLuan: [],
    nhatKy: [],
    nhapMay: [],
  };
}

const SO_KHOANG_TOI_DA = 200;

function duLieuTam(khoang?: string): KhoTamDuLieu {
  if (!khoang) {
    if (!globalThis.__VIVE_CA_DEV__) globalThis.__VIVE_CA_DEV__ = taoDuLieuTam();
    return globalThis.__VIVE_CA_DEV__;
  }
  const tatCa = (globalThis.__VIVE_CA_DEV_KHOANG__ ??= new Map());
  let d = tatCa.get(khoang);
  if (!d) {
    // Server dev chạy lâu: bỏ khoang cũ nhất để không phình bộ nhớ
    if (tatCa.size >= SO_KHOANG_TOI_DA) tatCa.delete(tatCa.keys().next().value as string);
    d = taoDuLieuTam();
    tatCa.set(khoang, d);
  }
  return d;
}

/** Xóa sạch kho tạm (chỉ cho test). */
export function datLaiKhoCaTam(): void {
  globalThis.__VIVE_CA_DEV__ = taoDuLieuTam();
  globalThis.__VIVE_CA_DEV_KHOANG__ = new Map();
}

/** Đặt tài khoản dev nào là "tài khoản thử" trong kho tạm (chỉ cho test). */
export function datTaiKhoanThuTam(ids: string[], khoang?: string): void {
  duLieuTam(khoang).taiKhoanThu = new Set(ids);
}

const banSao = <T>(x: T): T => structuredClone(x);

/** Quản trị trong kho tạm (giống `nhan_vien.vai_tro = 'quan_tri'`). */
const laQuanTriTam = (id: string) => NHAN_VIEN_DEV.some((nv) => nv.id === id && nv.vai_tro === "quan_tri");

/** Ghi nhật ký như private.ca_ghi_nhat_ky (người: người sửa quản trị / người lập / người dòng). */
function ghiNhatKy(
  kho: KhoTamDuLieu,
  bang: string,
  banGhiId: string,
  cu: object | null,
  moi: object,
  nguoi: string | null,
): void {
  kho.nhatKy.push({
    id: kho.soTiep++,
    bang,
    ban_ghi_id: banGhiId,
    hanh_dong: cu ? "UPDATE" : "INSERT",
    nguoi,
    luc: new Date().toISOString(),
    cu: cu ? (banSao(cu) as Record<string, unknown>) : null,
    moi: banSao(moi) as Record<string, unknown>,
  });
}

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
  if (p.loai !== "giao_ca" && !["nhap", "xong", "huy"].includes(p.trang_thai))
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

/**
 * Kho tạm. `khoang`: tên khoang dữ liệu riêng (e2e đặt qua cookie để mỗi test 1 kho sạch);
 * bỏ trống là kho chung. `thuThem`: id tài khoản dev đóng vai tài khoản thử trong lần gọi này.
 */
export class KhoCaTam implements KhoCa {
  readonly loai = "tam" as const;
  constructor(
    private khoang?: string,
    private thuThem: readonly string[] = [],
  ) {}

  async layPhieuTheoNgay(ngay: string) {
    return banSao(duLieuTam(this.khoang).phieu.filter((p) => p.ngay === ngay));
  }

  async layPhieu(id: string) {
    const p = duLieuTam(this.khoang).phieu.find((x) => x.id === id);
    return p ? banSao(p) : null;
  }

  async taoPhieu(p: PhieuMoi) {
    const kho = duLieuTam(this.khoang);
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
      huy_boi: null,
      ly_do_huy: null,
      quan_tri_sua_boi: null,
      quan_tri_sua_luc: null,
    };
    kho.phieu.push(moi);
    return banSao(moi);
  }

  async capNhatPhieu(id: string, sua: SuaPhieu, khiTrangThai?: TrangThaiPhieu) {
    const kho = duLieuTam(this.khoang);
    const i = kho.phieu.findIndex((x) => x.id === id);
    if (i < 0) return null;
    const cu = kho.phieu[i];
    if (khiTrangThai && cu.trang_thai !== khiTrangThai) return null;
    const moi: CaPhieu = { ...cu, ...banSao(sua) };
    const luu = () => {
      kiemRangBuocPhieu(moi);
      kho.phieu[i] = moi;
      ghiNhatKy(kho, "ca_phieu", id, cu, moi, moi.quan_tri_sua_boi ?? moi.nguoi_lap);
      return banSao(moi);
    };
    // private.ca_khoa_phieu (bản 20261209130000)
    if (laQuanTriSua(moi.quan_tri_sua_boi, moi.quan_tri_sua_luc, cu.quan_tri_sua_luc, laQuanTriTam))
      return luu();
    if (moi.nguoi_lap !== cu.nguoi_lap && cu.trang_thai !== "nhap")
      throw new LoiKhoCa("CA_KHONG_DOI_DUOC: chỉ chuyển người lập khi phiếu còn nháp", "P0001");
    if (cu.trang_thai === "huy") throw new LoiKhoCa("CA_KHONG_DOI_DUOC: phiếu đã huỷ", "P0001");
    if (cu.trang_thai === "nhap" && moi.trang_thai === "huy") return luu();
    const laNhanCa =
      cu.trang_thai === "cho_nhan" &&
      (moi.trang_thai === "xong" || moi.trang_thai === "bao_lech") &&
      boCot(moi, COT_NHAN_CA) === boCot(cu, COT_NHAN_CA);
    // BOD 17/12 (private.ca_nguoi_lap_trong_ca): người lập còn trong ca sửa nội dung, không đổi trạng thái
    const trongCa =
      moi.trang_thai === cu.trang_thai &&
      moi.nguoi_lap === cu.nguoi_lap &&
      nguoiLapConTrongCa(cu, kho.phieu, this.idThuTam());
    if (!laNhanCa && !trongCa && quaMoc(mocKhoaPhieu(cu)))
      throw new LoiKhoCa(`CA_QUA_15_PHUT: phiếu ${id} đã khóa, hãy lập phiếu mới (thay_cho)`, "P0001");
    return luu();
  }

  async layTien(phieuId: string) {
    const t = duLieuTam(this.khoang).tien.get(phieuId);
    return t ? banSao(t) : null;
  }

  async luuTien(tien: CaTienGhi) {
    const kho = duLieuTam(this.khoang);
    const p = kho.phieu.find((x) => x.id === tien.phieu_id);
    if (!p) throw new LoiKhoCa("Phiếu không tồn tại", "23503");
    // private.ca_khoa_tien (bản 20261209130000: quản trị sửa thì bỏ khoá)
    const cu = kho.tien.get(tien.phieu_id) ?? null;
    const quanTri = laQuanTriSua(tien.quan_tri_sua_boi, tien.quan_tri_sua_luc, cu?.quan_tri_sua_luc, laQuanTriTam);
    if (!quanTri && !nguoiLapConTrongCa(p, kho.phieu, this.idThuTam()) && quaMoc(mocKhoaPhieu(p)))
      throw new LoiKhoCa(`CA_QUA_15_PHUT: tiền của phiếu ${p.id} đã khóa`, "P0001");
    if (tien.bill_huy > 0 && !(tien.ly_do_bill_huy ?? "").trim())
      throw new LoiKhoCa("ca_tien_check: hủy bill cần lý do", "23514");
    const ghi = tienDeGhi(tien);
    // Upsert không gửi cột dấu quản trị thì giữ giá trị cũ (như PostgREST)
    const moi: CaTien = {
      quan_tri_sua_boi: cu?.quan_tri_sua_boi ?? null,
      quan_tri_sua_luc: cu?.quan_tri_sua_luc ?? null,
      ...ghi,
      menh_gia: banSao(ghi.menh_gia ?? {}),
      chenh_lech: chenhLechKet(ghi),
      cap_nhat_luc: new Date().toISOString(),
    };
    kho.tien.set(tien.phieu_id, moi);
    ghiNhatKy(kho, "ca_tien", tien.phieu_id, cu, moi, moi.quan_tri_sua_boi ?? p.nguoi_lap);
    return banSao(moi);
  }

  async layMucChecklist(loai: LoaiPhieu) {
    return banSao(
      duLieuTam(this.khoang)
        .checklist.filter((m) => m.loai_phieu === loai && m.dang_dung)
        .sort((a, b) => a.thu_tu - b.thu_tu),
    );
  }

  async layTienNhieuPhieu(phieuIds: string[]) {
    const kho = duLieuTam(this.khoang);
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
    const n = duLieuTam(this.khoang).ngay.get(ngay);
    return n ? banSao(n) : null;
  }

  async luuGhiChuNgay(ngay: string, ghiChu: string | null, nguoi: string) {
    const moi: CaNgay = {
      ngay,
      ghi_chu_dau_ca: ghiChu,
      cap_nhat_boi: nguoi,
      cap_nhat_luc: new Date().toISOString(),
    };
    duLieuTam(this.khoang).ngay.set(ngay, moi);
    return banSao(moi);
  }

  async demDonGiuHangCho() {
    const ds = await layDanhSachDonGiuHangHomNay();
    return ds.filter((d) => d.trangThai === "moi" || d.trangThai === "da_soan").length;
  }

  async themDong<B extends BangDong>(bang: B, dong: DongMoi<B>) {
    const kho = duLieuTam(this.khoang);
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
    const d = (duLieuTam(this.khoang).dong[bang] as DongTheoBang[B][]).find((x) => x.id === id);
    return d ? banSao(d) : null;
  }

  async suaDong<B extends BangDong>(bang: B, id: number, sua: Partial<DongTheoBang[B]>) {
    const ds = duLieuTam(this.khoang).dong[bang] as DongTheoBang[B][];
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
    return banSao((duLieuTam(this.khoang).dong[bang] as DongTheoBang[B][]).filter((d) => d.ngay === ngay));
  }

  async layDongTatCa<B extends BangDong>(bang: B) {
    return banSao(duLieuTam(this.khoang).dong[bang] as DongTheoBang[B][]);
  }

  async coDongThayCho(bang: BangDong, id: number) {
    return (duLieuTam(this.khoang).dong[bang] as Array<{ thay_cho: number | null }>).some(
      (d) => d.thay_cho === id,
    );
  }

  private idThuTam(): Set<string> {
    return new Set([...duLieuTam(this.khoang).taiKhoanThu, ...this.thuThem]);
  }

  async layNhanVien() {
    const thu = this.idThuTam();
    return NHAN_VIEN_DEV.map((nv) => ({ ...nv, la_tai_khoan_thu: thu.has(nv.id) }));
  }

  async layEmailNhanVien(ids: string[]) {
    const kq: Record<string, string> = {};
    for (const id of ids) if (EMAIL_NHAN_VIEN_DEV[id]) kq[id] = EMAIL_NHAN_VIEN_DEV[id];
    return kq;
  }

  async layLichTruc(tuNgay: string, denNgay: string) {
    return banSao(
      duLieuTam(this.khoang)
        .lich.filter((l) => l.ngay >= tuNgay && l.ngay <= denNgay)
        .sort((a, b) => a.ngay.localeCompare(b.ngay)),
    );
  }

  async luuLichTruc(ngay: string[], lich: CaLichTruc[]) {
    const kho = duLieuTam(this.khoang);
    for (const l of lich) {
      if (!NHAN_VIEN_DEV.some((nv) => nv.id === l.nhan_vien_id))
        throw new LoiKhoCa("ca_lich_truc: không có nhân viên", "23503");
    }
    kho.lich = [...kho.lich.filter((l) => !ngay.includes(l.ngay)), ...banSao(lich)];
  }

  async urlAnh(duongDan: string) {
    return duLieuTam(this.khoang).anh.get(duongDan) ?? null;
  }

  async layBinhLuan(phieuIds: string[]) {
    return banSao(duLieuTam(this.khoang).binhLuan.filter((b) => phieuIds.includes(b.phieu_id)));
  }

  async themBinhLuan(b: Pick<CaBinhLuan, "phieu_id" | "nguoi" | "noi_dung">) {
    const kho = duLieuTam(this.khoang);
    if (!kho.phieu.some((p) => p.id === b.phieu_id)) throw new LoiKhoCa("Phiếu không tồn tại", "23503");
    if (!b.noi_dung.trim()) throw new LoiKhoCa("ca_binh_luan_noi_dung_check", "23514");
    const moi: CaBinhLuan = { ...b, id: kho.soTiep++, luc: new Date().toISOString() };
    kho.binhLuan.push(moi);
    ghiNhatKy(kho, "ca_binh_luan", String(moi.id), null, moi, moi.nguoi);
    return banSao(moi);
  }

  async luuNhapMay(x: Pick<CaNhapMay, "phieu_id" | "nguoi" | "du_lieu" | "luu_tren_may_luc">) {
    const kho = duLieuTam(this.khoang);
    if (!kho.phieu.some((p) => p.id === x.phieu_id)) throw new LoiKhoCa("Phiếu không tồn tại", "23503");
    kho.nhapMay ??= [];
    const cu = kho.nhapMay.find((n) => n.phieu_id === x.phieu_id && n.nguoi === x.nguoi);
    const moi: CaNhapMay = { ...x, id: cu?.id ?? kho.soTiep++, gui_luc: new Date().toISOString() };
    kho.nhapMay = [...kho.nhapMay.filter((n) => n !== cu), moi];
    return banSao(moi);
  }

  async layNhapMay(phieuIds: string[]) {
    return banSao((duLieuTam(this.khoang).nhapMay ?? []).filter((n) => phieuIds.includes(n.phieu_id)));
  }

  async layYeuCauSuaTheoPhieu(phieuId: string) {
    const ds = (duLieuTam(this.khoang).yeuCauSua ?? []).filter((y) => y.phieu_id === phieuId);
    return banSao([...ds].sort((a, b) => b.gui_luc.localeCompare(a.gui_luc)));
  }

  async taoYeuCauSua(input: { phieu_id: string; nguoi_gui: string; noi_dung: string }) {
    const kho = duLieuTam(this.khoang);
    const phieu = kho.phieu.find((p) => p.id === input.phieu_id);
    if (!phieu) throw new LoiKhoCa("Phiếu không tồn tại", "23503");
    if (phieu.trang_thai === "nhap" || phieu.nguoi_lap !== input.nguoi_gui) {
      throw new LoiKhoCa("Chỉ người lập phiếu mới được gửi yêu cầu sửa sau khi phiếu đã khoá.", "42501");
    }
    const sach = input.noi_dung.trim();
    if (sach.length < 5 || sach.length > 1000) {
      throw new LoiKhoCa("Nội dung yêu cầu phải từ 5 đến 1000 ký tự.", "23514");
    }
    kho.yeuCauSua ??= [];
    const dangCho = kho.yeuCauSua.filter(
      (y) => y.phieu_id === input.phieu_id && y.trang_thai === "cho_duyet",
    ).length;
    if (dangCho >= 3) {
      throw new LoiKhoCa("Phiếu này đã có tối đa 3 yêu cầu đang chờ duyệt.", "CA_YEU_CAU_TOI_DA");
    }
    const moi: CaYeuCauSua = {
      id: `ycs-${kho.soTiep++}`,
      phieu_id: input.phieu_id,
      nguoi_gui: input.nguoi_gui,
      noi_dung: sach,
      trang_thai: "cho_duyet",
      phan_hoi: null,
      gui_luc: new Date().toISOString(),
      duyet_boi: null,
      duyet_luc: null,
      xu_ly_luc: null,
      ghi_chu_xu_ly: null,
    };
    kho.yeuCauSua.push(moi);
    return banSao(moi);
  }

  async layYeuCauSuaQuanLy(soNgayLichSu = 30) {
    const moc = Date.now() - soNgayLichSu * 86_400_000;
    const ds = (duLieuTam(this.khoang).yeuCauSua ?? []).filter(
      (y) => y.trang_thai === "cho_duyet" || new Date(y.gui_luc).getTime() >= moc,
    );
    return banSao([...ds].sort((a, b) => b.gui_luc.localeCompare(a.gui_luc)));
  }

  async duyetYeuCauSua(input: {
    id: string;
    trang_thai: "dong_y" | "tu_choi";
    phan_hoi: string | null;
    duyet_boi: string;
  }) {
    const kho = duLieuTam(this.khoang);
    kho.yeuCauSua ??= [];
    const cu = kho.yeuCauSua.find((y) => y.id === input.id);
    if (!cu || cu.trang_thai !== "cho_duyet") return null;
    cu.trang_thai = input.trang_thai;
    cu.phan_hoi = input.phan_hoi;
    cu.duyet_boi = input.duyet_boi;
    cu.duyet_luc = new Date().toISOString();
    return banSao(cu);
  }

  async layNhatKyPhieu(phieuId: string) {
    return banSao(
      duLieuTam(this.khoang).nhatKy.filter(
        (nk) => (nk.bang === "ca_phieu" || nk.bang === "ca_tien") && nk.ban_ghi_id === phieuId,
      ),
    );
  }
}

const khoTam = new KhoCaTam();

/**
 * Kho đang dùng: Supabase khi có khóa service role, kho tạm khi được phép, còn lại báo lỗi.
 * `dev` chỉ có tác dụng với kho tạm (máy dev/e2e): khoang dữ liệu riêng + tài khoản đóng vai thử.
 */
export function layKhoCa(dev?: { khoang?: string; thu?: readonly string[] }): KhoCa {
  const admin = layAdmin();
  if (admin) return new KhoCaSupabase(admin);
  if (choPhepKhoTam())
    return dev?.khoang || dev?.thu?.length ? new KhoCaTam(dev.khoang, dev.thu ?? []) : khoTam;
  throw new LoiKhoCa("Chưa cấu hình SUPABASE_SERVICE_ROLE_KEY trên server");
}
