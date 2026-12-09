/** Trợ giúp chung cho test app Ca (kho tạm). */
import { layKhoCa } from "@/lib/ca/kho-ca";
import { ngayVN } from "@/lib/ca/tinh";
import type { CaPhieu } from "@/lib/ca/types";

/**
 * Tạo sẵn 1 phiếu Mở ca đã xong của `nguoi` trong kho tạm: từ #206, giao ca / kết ca chỉ
 * người đang trong ca làm được.
 */
export async function moCaXongTam(nguoi = "dev-nv"): Promise<CaPhieu> {
  const kho = layKhoCa();
  const p = await kho.taoPhieu({
    ngay: ngayVN(),
    loai: "mo_ca",
    nguoi_lap: nguoi,
    checklist: {},
    vat_tu: {},
    ghi_chu: null,
    thay_cho: null,
  });
  const xong = await kho.capNhatPhieu(
    p.id,
    { trang_thai: "xong", hoan_tat_luc: new Date().toISOString() },
    "nhap",
  );
  if (!xong) throw new Error("Không tạo được phiếu mở ca mẫu");
  return xong;
}
