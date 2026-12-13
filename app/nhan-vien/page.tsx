import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { TRANG_DAU_NHAN_VIEN } from "@/lib/nhan-vien/trang-dau";
import { NhanVienClient } from "./NhanVienClient";

export const dynamic = "force-dynamic";

/**
 * BOD 13/12: vào /nhan-vien thì mở thẳng tab Thông báo (chuyển ở máy chủ, cả khi chưa đăng nhập).
 * Chỉ ở lại trang Giữ hàng khi quét QR đơn (`?ma=`) hoặc quản trị bấm tab Giữ hàng (`?xem=giu-hang`).
 */
export default async function TrangNhanVien({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const q = await searchParams;
  if (!q.ma && q.xem !== "giu-hang") redirect(TRANG_DAU_NHAN_VIEN);
  return (
    <AppShell>
      <div className="w-full px-2 md:px-6 py-4">
        <NhanVienClient />
      </div>
    </AppShell>
  );
}
