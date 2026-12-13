/**
 * Dữ liệu tĩnh BẢN CÔNG KHAI, dành cho mọi mã chạy trên trình duyệt (bảo mật 13/12).
 *
 * Gói JS của web ai cũng tải về được, nên mã phía trình duyệt KHÔNG nhập `@/lib/data` (bản đầy đủ có
 * số tồn và ghi chú nội bộ) mà nhập tệp này. Hai tệp `*.cong-khai.json` do `scripts/build-data.mjs`
 * sinh ra cùng lúc với bản đầy đủ: cùng khung dữ liệu, `ton` và `ghi_chu` của sản phẩm luôn là null,
 * deal bỏ các ghi chú nội bộ. Mã server (service role) vẫn dùng `@/lib/data`.
 */
import dealsJson from "./deals.cong-khai.json";
import doanhNghiepJson from "./doanh-nghiep.json";
import productsJson from "./products.cong-khai.json";
import type { Deal, DoanhNghiep, SanPham } from "./types";

export const SAN_PHAM: SanPham[] = productsJson as SanPham[];
export const DEALS: Deal[] = dealsJson as Deal[];
export const DOANH_NGHIEP: DoanhNghiep = doanhNghiepJson as DoanhNghiep;

/**
 * Lọc sản phẩm đủ điều kiện hiển thị trên web:
 * hien_thi = true, con_hang khác "false", và có đường dẫn ảnh.
 */
export function laySanPhamHienThi(danhSach: SanPham[] = SAN_PHAM): SanPham[] {
  return danhSach.filter(
    (sp) =>
      sp.hien_thi &&
      sp.con_hang !== "false" &&
      Boolean(sp.anh && sp.anh.trim().length > 0)
  );
}

/** Tìm sản phẩm theo mã id (hoặc barcode). */
export function timSanPhamTheoId(
  id: string,
  danhSach: SanPham[] = SAN_PHAM
): SanPham | undefined {
  return danhSach.find((sp) => sp.id === id);
}

/** Tìm deal theo mã id. */
export function timDealTheoId(id: string, danhSach: Deal[] = DEALS): Deal | undefined {
  return danhSach.find((d) => d.id === id);
}

/**
 * Các cột bảng `san_pham` mà trình duyệt được đọc (khách vãng lai lẫn nhân viên).
 * Không có `ton`, `ghi_chu` và các cột nội bộ khác: quyền đọc các cột đó đã thu lại ở database,
 * nên `select("*")` từ trình duyệt sẽ bị từ chối. Thêm cột mới vào đây thì phải cấp quyền đọc cột đó.
 */
export const COT_SAN_PHAM_CONG_KHAI =
  "id,barcode,thuong_hieu,ten_goc,ten_hien_thi,ten_en,quy_cach,gia_goc,gia_ban,giam_tren_tag,danh_muc,van_de,thanh_phan,loai_da,mo_ta,mo_ta_en,con_hang,hien_thi,anh,pho_bien";

/** Dòng `san_pham` đọc từ trình duyệt không có `ton`, `ghi_chu`: điền null để khớp khung `SanPham`. */
export function dienCotNoiBoTrong(row: Record<string, unknown>): Record<string, unknown> {
  return { ...row, ton: null, ghi_chu: null };
}
