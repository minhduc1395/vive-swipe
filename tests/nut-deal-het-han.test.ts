import { describe, expect, it } from "vitest";
import { DEALS, SAN_PHAM } from "@/lib/data";
import { TRANG_CHU_CONFIG } from "@/lib/trang-chu";
import { nutChoDeal } from "@/lib/trang-chu/nut-deal";

/** #202: deal hết hạn thì nút "Xem deal" thành "Xem sản phẩm" về trang nhãn; có deal thì tự quay lại. */
const deal = DEALS.find((d) => d.id === "LOPOE-COMBO-BO3")!;

describe("#202 nutChoDeal", () => {
  it("deal đang chạy (20/11): Xem deal → /deal?id=", () => {
    const k = nutChoDeal({ dealId: deal.id, deal, thuongHieu: "LOPOE", homNay: "2026-11-20", ngonNgu: "vi" });
    expect(k).toEqual({ den: "/deal?id=LOPOE-COMBO-BO3", chu: "Xem deal", loai: "deal" });
  });
  it("deal hết hạn (08/12): Xem sản phẩm → /danh-muc?thuong-hieu=", () => {
    const k = nutChoDeal({ dealId: deal.id, deal, thuongHieu: "LOPOE", homNay: "2026-12-08", ngonNgu: "vi" });
    expect(k).toEqual({ den: "/danh-muc?thuong-hieu=LOPOE", chu: "Xem sản phẩm", loai: "san-pham" });
  });
  it("hết hạn, không có thương hiệu: /danh-muc", () => {
    expect(nutChoDeal({ dealId: deal.id, deal, homNay: "2026-12-08", ngonNgu: "vi" }).den).toBe("/danh-muc");
  });
  it("không tìm thấy deal: coi như không chạy", () => {
    expect(nutChoDeal({ dealId: "X", deal: undefined, thuongHieu: "A B", homNay: "2026-11-20", ngonNgu: "vi" }).den).toBe(
      "/danh-muc?thuong-hieu=A%20B",
    );
  });
  it("deal đợt 2 gia hạn thì quay lại Xem deal (không sửa tay)", () => {
    const dot2 = { ...deal, bat_dau: "2026-12-11", ket_thuc: "2027-01-03" };
    expect(nutChoDeal({ dealId: deal.id, deal: dot2, thuongHieu: "LOPOE", homNay: "2026-12-12", ngonNgu: "vi" }).loai).toBe("deal");
  });
  it("EN: View deal / View products", () => {
    expect(nutChoDeal({ dealId: deal.id, deal, thuongHieu: "LOPOE", homNay: "2026-11-20", ngonNgu: "en" }).chu).toBe("View deal");
    expect(nutChoDeal({ dealId: deal.id, deal, thuongHieu: "LOPOE", homNay: "2026-12-08", ngonNgu: "en" }).chu).toBe("View products");
  });
});

describe("#202 dữ liệu trang chủ", () => {
  // 12/12: nhãn mới nhập ở `hang_moi.thuong_hieu` (RUEM, JEEARA) có trong bảng san_pham trên Supabase, chưa có trong products.csv
  const thuongHieuCoThat = new Set([
    ...SAN_PHAM.map((p) => p.thuong_hieu),
    ...(TRANG_CHU_CONFIG.hang_moi?.thuong_hieu ?? []),
  ]);
  const mucTieu = [
    ...TRANG_CHU_CONFIG.luoi_doi.filter((o) => o.deal_id).map((o) => ({ id: o.deal_id!, th: o.thuong_hieu })),
    { id: TRANG_CHU_CONFIG.qua_lopoe.deal_id, th: TRANG_CHU_CONFIG.qua_lopoe.thuong_hieu },
    ...TRANG_CHU_CONFIG.truot_combo.the.map((t) => ({ id: t.deal_id, th: t.thuong_hieu })),
  ];
  it.each(mucTieu.map((m) => [m.id, m.th] as const))("%s có thuong_hieu hợp lệ", (_id, th) => {
    expect(th, "thiếu thuong_hieu").toBeTruthy();
    expect(thuongHieuCoThat.has(th!)).toBe(true);
  });
});
