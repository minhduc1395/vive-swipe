import { layHomNay } from "@/lib/deals/hom-nay";

/** Tên các mùa lễ có giao diện riêng. Thêm mùa mới: thêm tên ở đây và viết CSS theo `html[data-mua="<tên>"]`. */
export type TenMua = "giang-sinh";

/**
 * Công tắc giao diện theo mùa lễ (BOD 13/12/2026: khoác áo Giáng sinh cho web, apps, game).
 *
 * Cách hoạt động: layout gốc gắn `data-mua="giang-sinh"` lên thẻ <html> khi mùa đang bật.
 * Toàn bộ màu và hình trang trí nằm trong components/mua-le/*.css, chỉ có hiệu lực khi có thuộc tính đó.
 *
 * - TẮT NGAY: đổi `bat` thành false rồi merge. Không cần sửa gì khác.
 * - TỰ TẮT: hết ngày `den` (giờ Việt Nam) thì web tự về giao diện thường, không cần deploy.
 * - XEM THỬ khi đang tắt: mở bất kỳ trang nào kèm `?mua=giang-sinh` (xem components/mua-le/XemThuMuaLe.tsx).
 */
export const MUA_LE: { ten: TenMua; bat: boolean; tu: string; den: string } = {
  ten: "giang-sinh",
  bat: false,
  // Trùng đợt Christmas Square 11/12 – 03/01
  tu: "2026-12-11T00:00:00+07:00",
  den: "2027-01-04T00:00:00+07:00",
};

/** Mùa lễ đang áp dụng tại thời điểm `homNay`, hoặc null nếu web đang ở giao diện thường. */
export function layMuaLe(homNay: Date = layHomNay(), cauHinh: typeof MUA_LE = MUA_LE): TenMua | null {
  if (!cauHinh.bat) return null;
  const luc = homNay.getTime();
  if (luc < Date.parse(cauHinh.tu) || luc >= Date.parse(cauHinh.den)) return null;
  return cauHinh.ten;
}
