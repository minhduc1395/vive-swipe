/**
 * Danh sách sản phẩm cho Server Action của app Ca (Quản lý, Lịch sử, gợi ý tìm): bảng `san_pham`
 * trên Supabase gộp với bản tĩnh `data/products.json` (dòng DB đè dòng tĩnh cùng id). Mã chỉ có
 * trên DB (vd RUEM, JEEARA) vẫn tìm, cấu hình, đối chiếu POS và hiện tên được.
 *
 * Đọc bằng khóa service role (`layAdmin`), cache ngắn để mỗi action không đọc lại cả bảng.
 * Không có khóa (máy dev, e2e, unit test) hoặc lỗi kết nối thì dùng bản tĩnh; test đặt thêm
 * dòng "DB" giả bằng `datSanPhamDbTam`.
 */
import { SAN_PHAM } from "@/lib/data";
import { SanPhamSchema, type SanPham } from "@/lib/data/types";
import { layAdmin } from "@/lib/supabase/admin";

/** Gộp sản phẩm: dòng DB đè dòng tĩnh cùng id, giữ dòng tĩnh DB chưa có. */
export function gopSanPhamServer(tinh: readonly SanPham[], db: readonly SanPham[]): SanPham[] {
  const m = new Map(tinh.map((sp) => [sp.id, sp]));
  for (const sp of db) m.set(sp.id, sp);
  return [...m.values()];
}

const CACHE_MS = 60_000;
let cache: { luc: number; ds: SanPham[] } | null = null;
let dangTai: Promise<SanPham[]> | null = null;
let dbTam: SanPham[] | null = null;

/** Chỉ cho test / máy không có Supabase: dòng giả lập bảng `san_pham`; null là bỏ. */
export function datSanPhamDbTam(ds: readonly SanPham[] | null): void {
  dbTam = ds ? [...ds] : null;
  cache = null;
}

async function taiTuDb(): Promise<SanPham[]> {
  const admin = layAdmin();
  if (!admin) return dbTam ? gopSanPhamServer(SAN_PHAM, dbTam) : SAN_PHAM;
  try {
    const { data, error } = await admin.from("san_pham").select("*");
    if (error || !data) {
      if (error) console.warn("[ca] Lỗi tải san_pham, dùng dữ liệu tĩnh:", error.message);
      return SAN_PHAM;
    }
    const db: SanPham[] = [];
    for (const row of data) {
      const kq = SanPhamSchema.safeParse(row);
      if (kq.success) db.push(kq.data);
    }
    const ds = gopSanPhamServer(SAN_PHAM, db);
    cache = { luc: Date.now(), ds };
    return ds;
  } catch {
    return SAN_PHAM;
  }
}

/** Sản phẩm cho app Ca ở server (tĩnh + bảng `san_pham`). */
export function laySanPhamCaServer(): Promise<SanPham[]> {
  if (cache && Date.now() - cache.luc < CACHE_MS) return Promise.resolve(cache.ds);
  if (dangTai) return dangTai;
  const lan = taiTuDb().finally(() => {
    if (dangTai === lan) dangTai = null;
  });
  dangTai = lan;
  return lan;
}
