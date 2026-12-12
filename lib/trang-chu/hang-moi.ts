import type { SanPham } from "@/lib/data/types";
import { anhTrongRepo, duongDanAnhCoThat } from "@/lib/anh";

/** Ảnh thẻ của sản phẩm: ảnh trong repo theo mã trước, rồi ảnh trong bảng san_pham. Không có ảnh thì null. */
export function anhTheHangMoi(sp: SanPham): string | null {
  return anhTrongRepo(sp.id) ?? duongDanAnhCoThat(sp.anh);
}

/**
 * 12/12: chọn sản phẩm cho hàng "Hàng mới về" ở trang chủ.
 * Lấy sản phẩm thuộc các nhãn trong `thuongHieu` (không phân biệt hoa thường), đang hiển thị, còn hàng
 * và CÓ ẢNH (sản phẩm chưa có ảnh bị bỏ để trang không có ô trống), xáo ngẫu nhiên rồi lấy `soLuong` cái.
 * `ngauNhien` truyền vào để test cố định được thứ tự.
 */
export function chonHangMoi(
  danhSach: readonly SanPham[],
  thuongHieu: readonly string[],
  soLuong: number,
  ngauNhien: () => number = Math.random
): SanPham[] {
  const nhan = new Set(thuongHieu.map((t) => t.trim().toLowerCase()));
  const hopLe = danhSach.filter(
    (sp) =>
      nhan.has(sp.thuong_hieu.trim().toLowerCase()) &&
      sp.hien_thi &&
      sp.con_hang !== "false" &&
      anhTheHangMoi(sp) !== null
  );
  // Fisher–Yates
  const kq = [...hopLe];
  for (let i = kq.length - 1; i > 0; i -= 1) {
    const j = Math.floor(ngauNhien() * (i + 1));
    [kq[i], kq[j]] = [kq[j], kq[i]];
  }
  return kq.slice(0, Math.max(0, soLuong));
}
