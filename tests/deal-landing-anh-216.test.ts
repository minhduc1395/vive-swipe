import { describe, expect, it } from "vitest";
import { DEALS, timSanPhamTheoId } from "@/lib/data";
import { nutCuaDeal } from "@/components/landing/khoi/KhoiChuongTrinh";
import { duongDanAnhCoThat } from "@/lib/anh";

/** #216: liên kết deal trên /new-arrival theo ngày; ảnh tĩnh /products/ không có file thì không gọi. */
const pink = DEALS.find((d) => d.id === "COMBO-PINK")!;
const dc05 = DEALS.find((d) => d.id === "DC-05")!;

describe("#216 nutCuaDeal (landing)", () => {
  it("deal hết hạn (09/12): Xem sản phẩm về đúng nhãn", () => {
    expect(nutCuaDeal(pink, timSanPhamTheoId, "vi", "2026-12-09")).toEqual({
      den: "/danh-muc?thuong-hieu=Medicube",
      chu: "Xem sản phẩm",
      loai: "san-pham",
    });
    // DC-05 (Uniura mua 4 tặng 1) chạy tiếp đợt 2 tới 03/01/2027 (BOD 12/12): hết hạn từ 04/01/2027
    expect(nutCuaDeal(dc05, timSanPhamTheoId, "vi", "2026-12-09").den).toBe("/deal?id=DC-05");
    expect(nutCuaDeal(dc05, timSanPhamTheoId, "vi", "2027-01-04").den).toBe("/danh-muc?thuong-hieu=Uniura");
    expect(nutCuaDeal(dc05, timSanPhamTheoId, "en", "2027-01-04").chu).toBe("View products");
  });

  it("trong hạn deal (25/11): quay lại Xem deal", () => {
    expect(nutCuaDeal(pink, timSanPhamTheoId, "vi", "2026-11-25")).toEqual({
      den: "/deal?id=COMBO-PINK",
      chu: "Xem deal",
      loai: "deal",
    });
  });
});

describe("#216 duongDanAnhCoThat", () => {
  it("ảnh /products/ không có file: null (không gọi 404)", () => {
    expect(duongDanAnhCoThat("/products/8809557517892.webp")).toBeNull();
  });
  it("ảnh /products/ có file, ảnh kho media, ảnh trong repo: giữ", () => {
    expect(duongDanAnhCoThat("/products/8809369850248.webp")).toBe("/products/8809369850248.webp");
    const media = "https://x.supabase.co/storage/v1/object/public/media/san-pham/123/the.webp?v=2";
    expect(duongDanAnhCoThat(media)).toBe(media);
    expect(duongDanAnhCoThat("/products/8809198845880.webp")).toBe("/san-pham/8809198845880/the.webp?v=1");
    expect(duongDanAnhCoThat(null)).toBeNull();
  });
});
