import { describe, expect, it, vi } from "vitest";

type LoiGoi = [string, ...unknown[]];

/** Supabase giả: ghi lại mọi lời gọi nối chuỗi theo từng bảng, trả kết quả rỗng. */
const ghiNhan = vi.hoisted(() => {
  const cacTruyVan: Array<{ bang: string; goi: LoiGoi[] }> = [];
  const taoTruyVan = (bang: string) => {
    const goi: LoiGoi[] = [];
    cacTruyVan.push({ bang, goi });
    const proxy: unknown = new Proxy(
      {},
      {
        get(_muc, ten) {
          if (ten === "then") {
            return (xong: (kq: unknown) => unknown) =>
              Promise.resolve({ data: [], error: null, count: 0 }).then(xong);
          }
          return (...thamSo: unknown[]) => {
            goi.push([String(ten), ...thamSo]);
            return proxy;
          };
        },
      },
    );
    return proxy;
  };
  return { cacTruyVan, taoTruyVan };
});

vi.mock("@/lib/supabase/admin", () => ({
  layAdmin: () => ({ from: (bang: string) => ghiNhan.taoTruyVan(bang) }),
  choPhepKhoTam: () => false,
}));

import { layDuLieuQuanTriServer } from "@/lib/admin/kho-quan-tri";

describe("Bảo mật quản trị · lịch sử thao tác quản trị (A2)", () => {
  it("chỉ đọc su_kien do server ghi (khach_id null), không lấy dòng khách tự chèn tên quan_tri_%", async () => {
    const duLieu = await layDuLieuQuanTriServer();
    expect(duLieu.cheDoDatabase).toBe("supabase");

    const truyVanSuKien = ghiNhan.cacTruyVan.filter((t) => t.bang === "su_kien");
    expect(truyVanSuKien).toHaveLength(1);
    const { goi } = truyVanSuKien[0];
    expect(goi).toContainEqual(["like", "ten", "quan_tri_%"]);
    expect(goi).toContainEqual(["is", "khach_id", null]);
  });
});
