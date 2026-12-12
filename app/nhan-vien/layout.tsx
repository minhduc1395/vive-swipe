import { KhungGiangSinh } from "./_giang-sinh/KhungGiangSinh";

/**
 * Khung chung của khu nhân viên. Hiện chỉ để bọc trang trí mùa lễ (tự tắt theo ngày, xem _giang-sinh/mua-le.ts).
 * Ngoài mùa lễ KhungGiangSinh trả lại nguyên trang, không thêm thẻ nào.
 */
export default function KhungNhanVien({ children }: { children: React.ReactNode }) {
  return <KhungGiangSinh>{children}</KhungGiangSinh>;
}
