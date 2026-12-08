import { hienThi } from "@/lib/deals/hien-thi";
import type { Deal } from "@/lib/data/types";

/** Chữ nút theo ngôn ngữ (job #202). */
const CHU = {
  vi: { xemDeal: "Xem deal", xemSanPham: "Xem sản phẩm" },
  en: { xemDeal: "View deal", xemSanPham: "View products" },
} as const;

export interface NutDealKetQua {
  den: string;
  chu: string;
  /** "deal" khi deal còn chạy, "san-pham" khi đã hết hạn / không có deal. */
  loai: "deal" | "san-pham";
}

/**
 * Nút của ô/thẻ trang chủ gắn với một deal.
 * - Deal đang chạy hôm nay (cùng luật `hienThi` của trang Deal): "Xem deal" → /deal?id=<id>.
 * - Không chạy (hết hạn, chưa bắt đầu, ẩn, không tìm thấy): "Xem sản phẩm" → /danh-muc?thuong-hieu=<nhãn>
 *   (không có nhãn thì /danh-muc). Có deal đợt mới đang chạy thì tự quay lại "Xem deal".
 */
export function nutChoDeal({
  dealId,
  deal,
  thuongHieu,
  homNay,
  ngonNgu,
}: {
  dealId: string;
  deal: Deal | undefined | null;
  thuongHieu?: string | null;
  homNay?: string | Date;
  ngonNgu: string;
}): NutDealKetQua {
  const chu = ngonNgu === "en" ? CHU.en : CHU.vi;
  if (deal && hienThi(deal, homNay)) {
    return { den: `/deal?id=${encodeURIComponent(dealId)}`, chu: chu.xemDeal, loai: "deal" };
  }
  const nhan = thuongHieu?.trim();
  return {
    den: nhan ? `/danh-muc?thuong-hieu=${encodeURIComponent(nhan)}` : "/danh-muc",
    chu: chu.xemSanPham,
    loai: "san-pham",
  };
}
