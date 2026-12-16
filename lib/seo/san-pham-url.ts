/**
 * Địa chỉ trang sản phẩm cho Google (SEO 16/12): `/san-pham/<thuong-hieu-ten-san-pham>-<ma_qr>`.
 * Ví dụ: `/san-pham/medicube-toner-pad-zero-pore-pad-mild-sp0073`.
 *
 * Mã QR ở cuối là khóa thật; phần chữ phía trước chỉ để người đọc và Google hiểu. Đổi tên sản phẩm thì
 * phần chữ đổi theo, link cũ (kể cả `/san-pham/sp0073`) tự chuyển về địa chỉ mới. Link QR in sẵn `/q/<ma_qr>`
 * vẫn mở trang như cũ.
 */
import { laMaQrSanPham } from "@/lib/goi-y/san-pham-qr";

const DO_DAI_CHU_TOI_DA = 70;

/** "Rep!el Kem dưỡng Đậu" → "rep-el-kem-duong-dau" (bỏ dấu, chữ thường, chỉ a-z 0-9 và "-"). */
export function chuyenThanhSlug(chu: string): string {
  const s = chu
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (s.length <= DO_DAI_CHU_TOI_DA) return s;
  const cat = s.slice(0, DO_DAI_CHU_TOI_DA);
  const viTri = cat.lastIndexOf("-");
  return (viTri > 20 ? cat.slice(0, viTri) : cat).replace(/-+$/g, "");
}

export interface SanPhamCoMa {
  ma_qr: string;
  thuong_hieu: string;
  ten_hien_thi: string;
}

/** Phần cuối địa chỉ: "<chu>-<ma_qr>", hoặc chỉ "<ma_qr>" nếu tên trống. */
export function taoSlugSanPham(sp: SanPhamCoMa): string {
  const ten = sp.ten_hien_thi.trim();
  const hieu = sp.thuong_hieu.trim();
  // Tên đã có sẵn thương hiệu ở đầu thì không lặp lại
  const tenDayDu = hieu && !ten.toLowerCase().startsWith(hieu.toLowerCase()) ? `${hieu} ${ten}` : ten;
  const chu = chuyenThanhSlug(tenDayDu);
  return chu ? `${chu}-${sp.ma_qr}` : sp.ma_qr;
}

/** Đường dẫn tương đối của trang sản phẩm, vd "/san-pham/medicube-...-sp0073". */
export function duongDanSanPham(sp: SanPhamCoMa): string {
  return `/san-pham/${taoSlugSanPham(sp)}`;
}

/** Lấy mã QR từ phần cuối địa chỉ ("...-sp0073" hoặc "sp0073"). Sai mẫu thì null. */
export function layMaQrTuSlug(slug: string): string | null {
  const s = decodeURIComponent(slug).trim().toLowerCase();
  const m = /(?:^|-)(sp[0-9]{4,})$/.exec(s);
  if (!m || !laMaQrSanPham(m[1])) return null;
  return m[1];
}
