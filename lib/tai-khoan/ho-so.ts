import { chuanHoaNgay } from "@/lib/deals/hien-thi";
import {
  chuanHoaSoDienThoai,
  kiemTraSoDienThoaiVN,
  kiemTraTenKhach,
} from "@/lib/giu-hang/tao-giu-hang";

export interface HoSoKhachTaiKhoan {
  ten: string | null;
  ngay_sinh: string | null;
  sdt: string | null;
  dong_y_chinh_sach_luc: string | null;
}

export interface DuLieuHoSoInput {
  ten: string;
  ngaySinh: string;
  sdt: string;
  dongYChinhSach: boolean;
}

export type MaLoiHoSo =
  | "ten"
  | "ngaySinh"
  | "sdt"
  | "chinhSach"
  | "sdtTrung"
  | "chuaDangNhap"
  | "chung";

export type KetQuaKiemTraHoSo =
  | {
      ok: true;
      duLieu: {
        ten: string;
        ngay_sinh: string;
        sdt: string;
      };
    }
  | { ok: false; loi: Exclude<MaLoiHoSo, "sdtTrung" | "chuaDangNhap" | "chung"> };

const NGAY_SINH_TOI_THIEU = "1900-01-01";

/**
 * Kiểm tra ngày sinh dạng YYYY-MM-DD, tồn tại trên lịch,
 * trong khoảng [1900-01-01, hôm nay (giờ VN)].
 */
export function laNgaySinhHopLe(
  ngaySinh: string | null | undefined,
  homNay: string = chuanHoaNgay(new Date())
): boolean {
  if (typeof ngaySinh !== "string") return false;
  const s = ngaySinh.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;

  const [namStr, thangStr, ngayStr] = s.split("-");
  const nam = Number(namStr);
  const thang = Number(thangStr);
  const ngay = Number(ngayStr);

  const d = new Date(Date.UTC(nam, thang - 1, ngay));
  if (
    d.getUTCFullYear() !== nam ||
    d.getUTCMonth() !== thang - 1 ||
    d.getUTCDate() !== ngay
  ) {
    return false;
  }

  return s >= NGAY_SINH_TOI_THIEU && s <= homNay;
}

/**
 * Khớp hàm SQL `public.ho_so_khach_du`: đủ tên hợp lệ, ngày sinh hợp lệ,
 * SĐT chuẩn VN và đã có mốc đồng ý chính sách.
 */
export function hoSoDu(
  hoSo: Partial<HoSoKhachTaiKhoan> | null | undefined,
  homNay?: string
): boolean {
  if (!hoSo) return false;
  const ten = typeof hoSo.ten === "string" ? hoSo.ten.trim() : "";
  if (!kiemTraTenKhach(ten)) return false;
  if (!laNgaySinhHopLe(hoSo.ngay_sinh, homNay)) return false;
  if (typeof hoSo.sdt !== "string" || !kiemTraSoDienThoaiVN(hoSo.sdt)) {
    return false;
  }
  if (
    typeof hoSo.dong_y_chinh_sach_luc !== "string" ||
    hoSo.dong_y_chinh_sach_luc.trim().length === 0
  ) {
    return false;
  }
  return true;
}

/**
 * Kiểm tra và chuẩn hóa dữ liệu form hồ sơ trước khi lưu.
 */
export function kiemTraDuLieuHoSo(
  input: DuLieuHoSoInput,
  homNay?: string
): KetQuaKiemTraHoSo {
  const ten = (input.ten ?? "").trim();
  if (!kiemTraTenKhach(ten)) {
    return { ok: false, loi: "ten" };
  }

  const ngaySinh = (input.ngaySinh ?? "").trim();
  if (!laNgaySinhHopLe(ngaySinh, homNay)) {
    return { ok: false, loi: "ngaySinh" };
  }

  const sdt = chuanHoaSoDienThoai(input.sdt ?? "");
  if (!kiemTraSoDienThoaiVN(sdt)) {
    return { ok: false, loi: "sdt" };
  }

  if (!input.dongYChinhSach) {
    return { ok: false, loi: "chinhSach" };
  }

  return {
    ok: true,
    duLieu: {
      ten,
      ngay_sinh: ngaySinh,
      sdt,
    },
  };
}

/**
 * Chỉ cho phép điều hướng tới đường dẫn nội bộ bắt đầu bằng `/` (không phải `//`).
 */
export function chuanHoaDuongDanTiep(
  tiep: string | null | undefined,
  macDinh = "/tai-khoan"
): string {
  if (typeof tiep !== "string") return macDinh;
  const s = tiep.trim();
  if (!s.startsWith("/") || s.startsWith("//") || s.startsWith("/\\")) {
    return macDinh;
  }
  return s;
}
