import { layAdmin } from "@/lib/supabase/admin";
import { laMaQrSanPham } from "@/lib/goi-y/san-pham-qr";
import { duongDanSanPham } from "@/lib/seo/san-pham-url";

export interface DongSitemapSanPham {
  duong: string;
  capNhat: Date | null;
}

/**
 * Sản phẩm đưa vào sitemap: đang hiện (hien_thi), không hết hàng, có mã QR. Đọc từ Supabase lúc chạy
 * (không có khóa server thì trả rỗng, sitemap vẫn có các trang chính).
 */
export async function laySanPhamChoSitemap(): Promise<DongSitemapSanPham[]> {
  const sb = layAdmin();
  if (!sb) return [];
  const { data, error } = await sb
    .from("san_pham")
    .select("ma_qr,thuong_hieu,ten_hien_thi,cap_nhat")
    .eq("hien_thi", true)
    .neq("con_hang", "false")
    .not("ma_qr", "is", null)
    .order("ma_qr");
  if (error || !data) return [];
  return (data as Record<string, unknown>[])
    .filter((r) => typeof r.ma_qr === "string" && laMaQrSanPham(r.ma_qr))
    .map((r) => ({
      duong: duongDanSanPham({
        ma_qr: String(r.ma_qr),
        thuong_hieu: String(r.thuong_hieu ?? ""),
        ten_hien_thi: String(r.ten_hien_thi ?? ""),
      }),
      capNhat: typeof r.cap_nhat === "string" ? new Date(r.cap_nhat) : null,
    }));
}
