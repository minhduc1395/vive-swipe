import cauHinhJson from "@/lib/data/giu-hang.json";
import type { CauHinhGiuHang } from "@/lib/data/types";
import { layHomNay } from "@/lib/deals/hom-nay";
import { chuanHoaNgay } from "@/lib/deals/hien-thi";

/** #177: cấu hình giữ hàng sinh từ data/giu-hang.yaml (`npm run build:data`). */
export const CAU_HINH_GIU_HANG = cauHinhJson as CauHinhGiuHang;

/**
 * #177 (BOD 04/12): booth đóng thì web tạm dừng tạo đơn giữ hàng.
 * Đang tạm dừng khi `tam_dung.bat` và ngày hôm nay theo giờ Việt Nam nằm trong [tu_ngay, den_het_ngay] (tính cả 2 đầu).
 * Qua `den_het_ngay` thì tự mở lại, không cần deploy. Dùng chung cho client (ẩn form, nút) và server (chặn tạo đơn).
 */
export function dangTamDungGiuHang(
  homNay: string | Date = layHomNay(),
  cauHinh: CauHinhGiuHang = CAU_HINH_GIU_HANG,
): boolean {
  const td = cauHinh.tam_dung;
  if (!td?.bat) return false;
  const ngay = chuanHoaNgay(homNay);
  return ngay >= td.tu_ngay && ngay <= td.den_het_ngay;
}
