/**
 * Tải deal cho tab Khuyến mãi (BOD 12/12): đọc thẳng bảng `deal` và `san_pham` mỗi lần mở tab /
 * mỗi 5 phút, không dùng cache chung của trang khách. Không kết nối được thì dùng dữ liệu tĩnh.
 */
import {
  COT_SAN_PHAM_CONG_KHAI,
  DEALS,
  SAN_PHAM,
  dienCotNoiBoTrong,
} from "@/lib/data/cong-khai";
import { DealSchema, SanPhamSchema, type Deal, type SanPham } from "@/lib/data/types";
import { laySupabase } from "@/lib/supabase/client";
import { hopNhatDongDeal } from "@/lib/supabase/du-lieu";

export interface DealTai {
  deals: Deal[];
  /** Sản phẩm để ra tên / nhãn: bảng `san_pham` đè lên bản tĩnh (mã mới chỉ có trên DB vẫn có tên). */
  sanPham: SanPham[];
  /** "supabase": dữ liệu quản lý dự án; "tinh": bản dự phòng trong mã. */
  nguon: "supabase" | "tinh";
  /** Lần sửa gần nhất trên bảng `deal` (ISO), nếu có. */
  suaGanNhat: string | null;
}

/** Gộp sản phẩm: dòng DB đè dòng tĩnh cùng id, giữ dòng tĩnh DB chưa có. */
export function gopSanPham(tinh: readonly SanPham[], db: readonly SanPham[]): SanPham[] {
  const m = new Map(tinh.map((sp) => [sp.id, sp]));
  for (const sp of db) m.set(sp.id, sp);
  return [...m.values()];
}

async function taiSanPhamMoi(): Promise<SanPham[]> {
  const sb = laySupabase();
  if (!sb) return SAN_PHAM;
  try {
    const { data, error } = await sb.from("san_pham").select(COT_SAN_PHAM_CONG_KHAI);
    if (error || !data) return SAN_PHAM;
    const db: SanPham[] = [];
    for (const row of data) {
      const kq = SanPhamSchema.safeParse(
        dienCotNoiBoTrong(row as unknown as Record<string, unknown>)
      );
      if (kq.success) db.push(kq.data);
    }
    return gopSanPham(SAN_PHAM, db);
  } catch {
    return SAN_PHAM;
  }
}

async function taiDealMoi(): Promise<Omit<DealTai, "sanPham">> {
  const duPhong = { deals: DEALS, nguon: "tinh" as const, suaGanNhat: null };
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

export async function taiDealKhuyenMai(): Promise<DealTai> {
  const [d, sanPham] = await Promise.all([taiDealMoi(), taiSanPhamMoi()]);
  return { ...d, sanPham };
}
