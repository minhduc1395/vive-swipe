import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEALS, SAN_PHAM } from "@/lib/data";
import {
  COT_SAN_PHAM_CONG_KHAI,
  DEALS as DEALS_CONG_KHAI,
  SAN_PHAM as SAN_PHAM_CONG_KHAI,
  dienCotNoiBoTrong,
} from "@/lib/data/cong-khai";
import { SanPhamSchema } from "@/lib/data/types";

/**
 * Bảo mật 13/12: gói JS của web ai cũng tải được, nên mã chạy trên trình duyệt chỉ được nhập
 * `@/lib/data/cong-khai`. Chỉ các tệp server dưới đây được nhập bản đầy đủ `@/lib/data`.
 * Thêm tệp vào danh sách này phải chắc chắn tệp đó không bao giờ vào gói trình duyệt.
 */
const DUOC_NHAP_BAN_DAY_DU = [
  "lib/admin/kho-quan-tri.ts",
  "lib/ca/kho-ca.ts",
  "lib/ca/san-pham-server.ts",
  "lib/giu-hang/tao-giu-hang.ts",
  "lib/goi-y/san-pham-qr.ts",
];

function duyet(dir: string): string[] {
  const kq: string[] = [];
  for (const ten of readdirSync(dir)) {
    if (ten === "node_modules" || ten.startsWith(".")) continue;
    const p = join(dir, ten);
    if (statSync(p).isDirectory()) kq.push(...duyet(p));
    else if (/\.(ts|tsx|mts|js|jsx|mjs)$/.test(ten)) kq.push(p.replace(/\\/g, "/"));
  }
  return kq;
}

describe("Dữ liệu tĩnh bản công khai", () => {
  it("sản phẩm công khai giống bản đầy đủ, trừ số tồn và ghi chú nội bộ luôn là null", () => {
    expect(SAN_PHAM_CONG_KHAI).toHaveLength(SAN_PHAM.length);
    expect(SAN_PHAM_CONG_KHAI).toEqual(SAN_PHAM.map((sp) => ({ ...sp, ton: null, ghi_chu: null })));
    expect(SAN_PHAM.some((sp) => sp.ton !== null || sp.ghi_chu !== null)).toBe(true);
  });

  it("deal công khai không còn ghi chú nội bộ", () => {
    expect(DEALS_CONG_KHAI.map((d) => d.id)).toEqual(DEALS.map((d) => d.id));
    for (const d of DEALS_CONG_KHAI) {
      expect(d).not.toHaveProperty("ghi_chu_noi_dung");
      expect(d).not.toHaveProperty("can_xac_nhan");
      for (const g of d.goi_y ?? []) expect(g).not.toHaveProperty("ghi_chu");
    }
  });

  it("danh sách cột đọc từ trình duyệt không có cột nội bộ và đủ để dựng SanPham", () => {
    const cot = COT_SAN_PHAM_CONG_KHAI.split(",");
    for (const c of ["ton", "ghi_chu", "nguon_truong", "cap_nhat", "*"]) expect(cot).not.toContain(c);
    const dong = Object.fromEntries(
      Object.entries(SAN_PHAM[0]).filter(([k]) => cot.includes(k))
    );
    const kq = SanPhamSchema.safeParse(dienCotNoiBoTrong(dong));
    expect(kq.success).toBe(true);
    if (kq.success) {
      expect(kq.data.ton).toBeNull();
      expect(kq.data.ghi_chu).toBeNull();
    }
  });

  it("chỉ các tệp server trong danh sách được nhập bản đầy đủ @/lib/data", () => {
    const nhap = /from\s+["'](@\/lib\/data|@\/lib\/data\/index|(\.\.?\/)+(lib\/)?data(\/index)?)["']/;
    const jsonDayDu = /["'][^"']*\/(products|deals)\.json["']/;
    const viPham: string[] = [];
    for (const tep of [...duyet("app"), ...duyet("components"), ...duyet("lib")]) {
      if (tep === "lib/data/index.ts") continue;
      const noiDung = readFileSync(tep, "utf8");
      for (const dong of noiDung.split("\n")) {
        if (/^\s*import\s+type\s/.test(dong)) continue;
        if ((nhap.test(dong) || jsonDayDu.test(dong)) && !DUOC_NHAP_BAN_DAY_DU.includes(tep)) {
          viPham.push(`${tep}: ${dong.trim()}`);
        }
      }
    }
    expect(viPham).toEqual([]);
  });

  it("trình duyệt không còn đọc select(\"*\") trên bảng san_pham", () => {
    for (const tep of ["lib/supabase/du-lieu.ts", "lib/nhan-vien/tai-khuyen-mai.ts"]) {
      const noiDung = readFileSync(tep, "utf8");
      expect(noiDung).not.toMatch(/from\("san_pham"\)\s*(\/\/[^\n]*\n\s*)*\.select\("\*"\)/);
    }
  });
});
