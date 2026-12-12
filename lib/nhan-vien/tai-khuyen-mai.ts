/**
 * Tải deal cho tab Khuyến mãi (BOD 12/12): đọc thẳng bảng `deal` mỗi lần mở tab / mỗi 5 phút,
 * không dùng cache chung của trang khách. Không kết nối được thì dùng `lib/data/deals.json`.
 */
import { DEALS } from "@/lib/data";
import { DealSchema, type Deal } from "@/lib/data/types";
import { laySupabase } from "@/lib/supabase/client";
import { hopNhatDongDeal } from "@/lib/supabase/du-lieu";

export interface DealTai {
  deals: Deal[];
  /** "supabase": dữ liệu quản lý dự án; "tinh": bản dự phòng trong mã. */
  nguon: "supabase" | "tinh";
  /** Lần sửa gần nhất trên bảng `deal` (ISO), nếu có. */
  suaGanNhat: string | null;
}

export async function taiDealKhuyenMai(): Promise<DealTai> {
  const duPhong: DealTai = { deals: DEALS, nguon: "tinh", suaGanNhat: null };
  const sb = laySupabase();
  if (!sb) return duPhong;
  try {
    const { data, error } = await sb.from("deal").select("*").order("id");
    if (error || !data || data.length === 0) return duPhong;
    const deals: Deal[] = [];
    let suaGanNhat: string | null = null;
    for (const row of data as Array<Record<string, unknown>>) {
      const kq = DealSchema.safeParse(hopNhatDongDeal(row));
      if (kq.success) deals.push(kq.data);
      const cn = typeof row.cap_nhat === "string" ? row.cap_nhat : null;
      if (cn && (!suaGanNhat || cn > suaGanNhat)) suaGanNhat = cn;
    }
    return deals.length > 0 ? { deals, nguon: "supabase", suaGanNhat } : duPhong;
  } catch {
    return duPhong;
  }
}
