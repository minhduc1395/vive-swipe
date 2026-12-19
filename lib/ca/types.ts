/**
 * Kiểu dữ liệu app "Ca làm việc" (WEB-023, HR-006).
 * Khớp bảng trong supabase/migrations/20261207210000_ca_lam_viec.sql.
 * Tiền là số nguyên đồng. Ngày dạng "YYYY-MM-DD" (giờ Asia/Ho_Chi_Minh). Giờ là chuỗi ISO.
 */

export type LoaiPhieu = "mo_ca" | "giao_ca" | "ket_ca";
export type TrangThaiPhieu = "nhap" | "cho_nhan" | "xong" | "bao_lech" | "huy";
export type KieuMucChecklist = "tich" | "so" | "anh" | "ghi_chu";
export type CheDoDem = "ke" | "kho" | "kiem_ke";
export type ChieuXuatNhap = "ra_ke" | "nhap_kho" | "tra_nhan";
export type LoaiHangLoi = "hong_tai_quay" | "loi_nsx" | "khach_tra" | "tester";

export const LOAI_PHIEU: LoaiPhieu[] = ["mo_ca", "giao_ca", "ket_ca"];
export const CHE_DO_DEM: CheDoDem[] = ["ke", "kho", "kiem_ke"];
export const CHIEU_XUAT_NHAP: ChieuXuatNhap[] = ["ra_ke", "nhap_kho", "tra_nhan"];
export const LOAI_HANG_LOI: LoaiHangLoi[] = [
  "hong_tai_quay",
  "loi_nsx",
  "khach_tra",
  "tester",
];
/** Loại hàng lỗi bắt buộc có ảnh (ràng buộc DB). */
export const HANG_LOI_CAN_ANH: LoaiHangLoi[] = ["hong_tai_quay", "loi_nsx"];

/** ca_muc_checklist */
export interface CaMucChecklist {
  id: number;
  loai_phieu: LoaiPhieu;
  noi_dung: string;
  kieu: KieuMucChecklist;
  bat_buoc: boolean;
  thu_tu: number;
  dang_dung: boolean;
  tao_luc: string;
}

/** ca_vat_tu */
export interface CaVatTu {
  id: number;
  ten: string;
  don_vi: string | null;
  dang_dung: boolean;
  thu_tu: number;
  /** Chọn Còn ít / Hết thì bắt buộc ghi chú (vd Sample: loại nào sắp hết). */
  ghi_chu_khi_thieu: boolean;
  /** 'muc': chọn Đủ / Còn ít / Hết. 'khac': ô tích "có món khác sắp hết" + ghi chú. */
  kieu: KieuVatTu;
}

export type KieuVatTu = "muc" | "khac";
export type MucVatTu = 0 | 1 | 2;

/** Giá trị 1 vật tư trong phiếu (BOD 08/12). `muc`: 2 = Đủ, 1 = Còn ít, 0 = Hết. */
export interface GiaTriVatTu {
  muc?: MucVatTu;
  ghi_chu?: string;
  /** Chỉ cho vật tư kiểu 'khac': có món khác sắp hết. */
  co?: boolean;
}

/** `ca_phieu.vat_tu` đã chuẩn hóa, khóa = id vật tư. */
export type VatTuPhieu = Record<string, GiaTriVatTu>;

/** ca_cau_hinh_san_pham */
export interface CaCauHinhSanPham {
  san_pham_id: string;
  nhom_chu_luc: boolean;
  so_chuan_ke: number | null;
  ghi_chu: string | null;
  cap_nhat_luc: string;
}

/** ca_ngay */
export interface CaNgay {
  ngay: string;
  ghi_chu_dau_ca: string | null;
  cap_nhat_boi: string | null;
  cap_nhat_luc: string;
}

/** Giá trị checklist trong phiếu: khóa = id mục (chuỗi). */
export type GiaTriChecklist = boolean | number | string | null;

/** ca_phieu */
export interface CaPhieu {
  id: string;
  ngay: string;
  loai: LoaiPhieu;
  trang_thai: TrangThaiPhieu;
  nguoi_lap: string;
  nguoi_nhan: string | null;
  bat_dau_luc: string;
  hoan_tat_luc: string | null;
  nhan_luc: string | null;
  checklist: Record<string, GiaTriChecklist>;
  /** Phiếu trước 08/12 lưu số (`{ "<id>": 2 }`); đọc qua `chuanHoaVatTu`. */
  vat_tu: Record<string, GiaTriVatTu | number>;
  ghi_chu: string | null;
  ly_do_lech: string | null;
  anh: string[];
  thay_cho: string | null;
  tao_luc: string;
  /** Phiếu nháp bị huỷ (#206): người huỷ + lý do ngắn (không bắt buộc). */
  huy_boi: string | null;
  ly_do_huy: string | null;
  /** #212: quản trị sửa phiếu (server đặt sau khi kiểm vai trò; bỏ khoá 15 phút ở trigger). */
  quan_tri_sua_boi?: string | null;
  quan_tri_sua_luc?: string | null;
}

/** Vai trong lịch trực (ca_lich_truc.vai). */
export type VaiLichTruc = "mo_ca" | "ket_ca";
export const VAI_LICH_TRUC: VaiLichTruc[] = ["mo_ca", "ket_ca"];

/** ca_lich_truc: 1 dòng = 1 người trực 1 vai trong 1 ngày. */
export interface CaLichTruc {
  ngay: string;
  vai: VaiLichTruc;
  nhan_vien_id: string;
  ghi_chu: string | null;
}

/** Nhân viên (bảng nhan_vien) với cờ tài khoản thử (#206). */
export interface NhanVienCa {
  id: string;
  ten: string;
  vai_tro: string;
  la_tai_khoan_thu: boolean;
}

/** Mệnh giá đếm két: {"500000": 2, ..., "khac": 3000} (khac là số đồng lẻ). */
export type MenhGia = Partial<Record<string, number>>;

/** ca_tien (chenh_lech là cột tính ở DB, không ghi). */
export interface CaTien {
  phieu_id: string;
  tien_mat_pos: number;
  the_pos: number;
  chuyen_khoan_pos: number;
  vi_khac_pos: number;
  hoan_tien_pos: number;
  hoan_tien_mat: number;
  so_hoa_don: number | null;
  bill_tu: string | null;
  bill_den: string | null;
  bill_huy: number;
  ly_do_bill_huy: string | null;
  quy_dau: number;
  menh_gia: MenhGia;
  tien_mat_thuc: number | null;
  chenh_lech: number | null;
  ly_do_chenh_lech: string | null;
  /** Ghi chú số hoá đơn đỏ (VAT) cần xuất trong ca (BOD 09/12). */
  hoa_don_do: string | null;
  tien_nop: number;
  quy_ban_giao: number | null;
  /** #212: dấu quản trị sửa (như `ca_phieu`). */
  quan_tri_sua_boi?: string | null;
  quan_tri_sua_luc?: string | null;
  cap_nhat_luc: string;
}

/** Phần tiền được ghi (không có cột tính, không có mốc cập nhật). */
export type CaTienGhi = Omit<CaTien, "chenh_lech" | "cap_nhat_luc">;

/** ca_dem_hang */
export interface CaDemHang {
  id: number;
  ngay: string;
  phieu_id: string | null;
  che_do: CheDoDem;
  san_pham_id: string;
  so_luong: number;
  nguoi: string;
  luc: string;
  sua_luc: string | null;
  thay_cho: number | null;
}

/** ca_xuat_nhap_kho */
export interface CaXuatNhapKho {
  id: number;
  ngay: string;
  chieu: ChieuXuatNhap;
  san_pham_id: string;
  so_luong: number;
  ghi_chu: string | null;
  nguoi: string;
  luc: string;
  sua_luc: string | null;
  thay_cho: number | null;
}

/** ca_hang_loi */
export interface CaHangLoi {
  id: number;
  ngay: string;
  san_pham_id: string;
  so_luong: number;
  loai: LoaiHangLoi;
  anh_path: string | null;
  so_hoa_don: string | null;
  ghi_chu: string | null;
  nguoi: string;
  luc: string;
  sua_luc: string | null;
  thay_cho: number | null;
}

/** ca_ton_pos */
export interface CaTonPos {
  id: number;
  lo: string;
  ngay: string;
  san_pham_id: string | null;
  ma_hang: string;
  ton: number;
  nguoi: string;
  luc: string;
}

/** 3 bảng dòng nhập có luật sửa 15 phút và "nhập lần mới" (thay_cho). */
export type BangDong = "ca_dem_hang" | "ca_xuat_nhap_kho" | "ca_hang_loi";
export const BANG_DONG: BangDong[] = ["ca_dem_hang", "ca_xuat_nhap_kho", "ca_hang_loi"];

export interface DongTheoBang {
  ca_dem_hang: CaDemHang;
  ca_xuat_nhap_kho: CaXuatNhapKho;
  ca_hang_loi: CaHangLoi;
}

/** Cột tự sinh / do server đặt: client không gửi. */
type CotHeThong = "id" | "ngay" | "nguoi" | "luc" | "sua_luc" | "thay_cho";

/** Nội dung 1 dòng khi thêm (server tự gắn người, ngày, giờ). */
export type NoiDungDong<B extends BangDong> = Omit<DongTheoBang[B], CotHeThong>;

/** Ô được sửa trong 15 phút. */
export type SuaDong<B extends BangDong> = Partial<NoiDungDong<B>>;

export type DongBatKy = CaDemHang | CaXuatNhapKho | CaHangLoi;

/** ca_binh_luan (#212): bình luận phiếu, không sửa / xoá. */
export interface CaBinhLuan {
  id: number;
  phieu_id: string;
  nguoi: string;
  noi_dung: string;
  luc: string;
}

/**
 * ca_nhap_may (BOD 13/12): nháp còn trên máy nhân viên, gửi lên SAU KHI phiếu đã khoá.
 * Không đổi phiếu; quản trị xem và tự quyết có dùng số đó không.
 */
export interface CaNhapMay {
  id: number;
  phieu_id: string;
  nguoi: string;
  du_lieu: {
    tien?: Record<string, unknown> | null;
    checklist?: Record<string, GiaTriChecklist> | null;
    vat_tu?: Record<string, unknown> | null;
    ghi_chu?: string | null;
  };
  luu_tren_may_luc: string | null;
  gui_luc: string;
}

/** ca_nhat_ky: nhật ký thay đổi do trigger DB ghi. */
export interface CaNhatKy {
  id: number;
  bang: string;
  ban_ghi_id: string | null;
  hanh_dong: "INSERT" | "UPDATE" | "DELETE";
  nguoi: string | null;
  luc: string;
  cu: Record<string, unknown> | null;
  moi: Record<string, unknown> | null;
}

/** W097: Trạng thái yêu cầu sửa phiếu ca sau khi khoá. */
export type TrangThaiYeuCauSua =
  | "cho_duyet"
  | "dong_y"
  | "tu_choi"
  | "da_sua"
  | "khong_sua_duoc";

/** public.ca_yeu_cau_sua (W097, BOD 19/12). */
export interface CaYeuCauSua {
  id: string;
  phieu_id: string;
  nguoi_gui: string;
  noi_dung: string;
  trang_thai: TrangThaiYeuCauSua;
  phan_hoi: string | null;
  gui_luc: string;
  duyet_boi: string | null;
  duyet_luc: string | null;
  xu_ly_luc: string | null;
  ghi_chu_xu_ly: string | null;
}
