import type { ItemGioHang } from "@/lib/kho-luu-tru";

export type NgayDen = "hom_nay" | "ngay_mai";

export type TrangThaiGiuHang = "moi" | "da_soan" | "da_lay" | "huy" | "het_han";

export interface ThongTinDatGiuHangInput {
  ten: string;
  sdt: string;
  email?: string;
  ngayDen: NgayDen;
  dongYEmail?: boolean;
  dongYChinhSach: boolean;
  gio: ItemGioHang[];
  khachId?: string;
  accessToken?: string;
}

export interface DongGiuHangXacNhan {
  id: string;
  ten: string;
  thuongHieu: string;
  soLuong: number;
  giaSauUuDai: number;
  loai: "san_pham" | "combo";
}

/** Mã lỗi để giao diện hiện đúng ngôn ngữ (messages `giu-hang.loi.may.<mã>`). */
export type MaLoiGiuHang =
  | "chinh_sach"
  | "ten"
  | "sdt"
  | "email"
  | "gio_trong"
  | "gioi_han"
  | "khong_hop_le"
  | "tam_dung"
  | "can_dang_nhap"
  | "he_thong";

export interface KetQuaTaoGiuHang {
  ok: boolean;
  loi?: string;
  maLoi?: MaLoiGiuHang;
  ma?: string;
  ngayDenStr?: string;
  hetHanIso?: string;
  hanGiuText?: string;
  tongUocTinh?: number;
  quaDuKien?: string | null;
  cacDong?: DongGiuHangXacNhan[];
  diaChi?: string;
  ten?: string;
  sdt?: string;
  email?: string;
}

export interface DonGiuHangChiTiet {
  id: string;
  ma: string;
  khachId?: string | null;
  ten: string;
  sdt: string;
  email?: string | null;
  ngayDen: string;
  hetHan: string;
  trangThai: TrangThaiGiuHang;
  tongUocTinh: number;
  quaDuKien?: string | null;
  ghiChu?: string | null;
  taoLuc: string;
  cacDong: DongGiuHangXacNhan[];
}

/**
 * Phần đơn giữ hàng được phép gửi xuống trình duyệt ở trang /giu-hang/[ma] (ai biết mã cũng mở được).
 * Không có tên, số điện thoại, email, mã khách, ghi chú nhân viên.
 */
export interface DonGiuHangCongKhai {
  ma: string;
  ngayDen: string;
  hetHan: string;
  tongUocTinh: number;
  quaDuKien: string | null;
  cacDong: DongGiuHangXacNhan[];
  coEmail: boolean;
}
