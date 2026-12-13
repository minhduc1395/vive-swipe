export type CoAnh = "the" | "nho" | "the-nho";

/**
 * BOD 07/12 · W079: ảnh thẻ để ngay trong repo (`public/san-pham/<mã>/the.webp` 1000×1000 + `the-nho.webp` 400×400),
 * được ưu tiên hơn ảnh kho media Supabase của đúng mã đó. Giá trị = số phiên bản, tăng khi thay file để phá cache.
 * Đang dùng cho 14 mã Rep!el, 3 mã LOPOE, 3 mã Lalarecipe (11/12). Rep!el: 12 ảnh mới của DES (02/12, BOD đã duyệt) và 2 túi refill cắt lại từ ảnh hãng, thay ảnh cắt lỗi cũ, vì kho media chỉ nạp được
 * bằng khóa trên máy BOD. Khi W079 nạp xong kho media thì xóa mã khỏi đây và xóa file, web lại đọc kho media.
 */
export const ANH_TRONG_REPO: Readonly<Record<string, number>> = {
  "8809198845880": 1,
  "8809198845897": 1,
  "8809198845989": 1,
  "8809198846184": 1,
  "8809198846191": 1,
  "8809198846207": 1,
  "8809198846238": 1,
  "8809198846252": 1,
  // 2 túi refill: cắt lại từ ảnh túi trên repiel.vn (BOD 07/12; bản cũ mất cả thân túi, chữ lem)
  "8809198846665": 1,
  "8809198846672": 1,
  "8809198846733": 1,
  "8809198846740": 1,
  "8809198846757": 1,
  "8809198846924": 1,
  // BOD 11/12 ("đổi ngay ảnh mới nhất"): 3 mã LOPOE từ render v6 (DES 06/12, thay ảnh cũ có giọt nước)
  "LOPOE-CF": 1,
  "LOPOE-AMP": 1,
  "LOPOE-CR": 1,
  // BOD 11/12: 3 mã Lalarecipe Yuzu Vita C, DES làm lại thay ảnh lỗi (Drive "Lalarecipe · thẻ web thay ảnh lỗi (DES 11-12)")
  "8809638307466": 1,
  "8809638307473": 1,
  "8809675771909": 1,
  // W086 (BOD 13/12): tách nền trong suốt (RGBA) cho 8 mã cũ (tăng v2), thêm Medicube Zero Pore Pad Mild + 6 mã RUEM/JEEARA mới từ Drive JEEARA DESIGN.
  // Dầu gội 8809722452683 CHƯA đưa lên: bản tách nền bị khuyết góc dưới phải thân chai (WEB QA 13/12), chờ Antigravity Media làm lại.
  "RUEM-TONER-110": 2,
  "RUEM-LOTION-300": 2,
  "RUEM-TXA-50": 2,
  "RUEM-SUN-50": 2,
  "JEEARA-SERUM-50": 2,
  "JEEARA-FOAM-120": 2,
  "8809971484510": 2,
  "8809743546323": 2,
  "8809517414315": 1,
  "8809254249782": 1,
  "8809254381345": 1,
  "8809975194378": 1,
  "8809872442336": 1,
  "8809722452690": 1,
  "8809381698538": 1,
};

/** Đường dẫn ảnh trong repo của một mã (null nếu mã không có ảnh trong repo). */
export function anhTrongRepo(ma: string | null | undefined, banNho = false): string | null {
  if (!ma) return null;
  const phienBan = ANH_TRONG_REPO[ma];
  if (!phienBan) return null;
  return `/san-pham/${ma}/${banNho ? "the-nho" : "the"}.webp?v=${phienBan}`;
}

/** Lấy mã sản phẩm từ đường dẫn ảnh: `.../san-pham/<mã>/the.webp`, `.../the-nho.webp` hoặc `/products/<mã>.<đuôi>` cũ. */
function maTuDuongDanAnh(duongDan: string): string | null {
  const m =
    duongDan.match(/\/san-pham\/([^/?#]+)\/the(?:-nho)?\.webp(?:[?#]|$)/i) ??
    duongDan.match(/^\/products\/([^/?#.]+)\.[a-z0-9]+(?:[?#]|$)/i);
  return m ? m[1] : null;
}

/**
 * Chuyển đổi đường dẫn ảnh sản phẩm (`san_pham.anh`) sang kích thước phù hợp.
 * Hỗ trợ cả URL đầy đủ từ kho media Supabase (`.../the.webp?v=2`) và đường dẫn `/products/...` cũ.
 */
export function duongDanAnh(
  nguon: string | null | undefined,
  co: CoAnh = "the"
): string | null {
  if (!nguon) return null;
  const sach = nguon.trim();
  if (!sach) return null;

  const dungBanNho = co === "nho" || co === "the-nho";

  const trongRepo = anhTrongRepo(maTuDuongDanAnh(sach), dungBanNho);
  if (trongRepo) return trongRepo;

  if (!/^https?:\/\//i.test(sach)) {
    return sach;
  }

  try {
    const url = new URL(sach);
    if (dungBanNho && url.pathname.endsWith("/the.webp")) {
      url.pathname = `${url.pathname.slice(0, -"/the.webp".length)}/the-nho.webp`;
      return url.toString();
    }
    if (!dungBanNho && url.pathname.endsWith("/the-nho.webp")) {
      url.pathname = `${url.pathname.slice(0, -"/the-nho.webp".length)}/the.webp`;
      return url.toString();
    }
    return url.toString();
  } catch {
    if (dungBanNho) {
      return sach.replace(/\/the\.webp(?=$|[?#])/i, "/the-nho.webp");
    }
    return sach.replace(/\/the-nho\.webp(?=$|[?#])/i, "/the.webp");
  }
}

/**
 * Ảnh thẻ (1000×1000, nền trong) của một sản phẩm trong kho media Supabase (W005), theo mã.
 * Cho phép "<mã>?v=2" để phá cache. Không có NEXT_PUBLIC_SUPABASE_URL thì trả về null (bản dựng thử).
 */
export function anhKhoMediaTheoMa(ma: string): string | null {
  const [id, query] = ma.split("?");
  if (!id) return null;
  const trongRepo = anhTrongRepo(id, false);
  if (trongRepo) return trongRepo;
  const goc = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!goc) return null;
  return `${goc.replace(/\/$/, "")}/storage/v1/object/public/media/san-pham/${id}/the.webp${query ? `?${query}` : ""}`;
}

/**
 * #216: ảnh tĩnh cũ `/products/<mã>.<đuôi>` thật sự có trong `public/products/`.
 * Dữ liệu tĩnh (products.json) vẫn ghi `/products/<mã>.webp` cho mọi mã, nhưng gần như không còn file:
 * gọi thẳng sẽ ra 404 trước khi dữ liệu kho media (Supabase) về. Thêm file vào `public/products/` thì thêm mã vào đây.
 */
export const ANH_PRODUCTS_CO_THAT: ReadonlySet<string> = new Set([
  "/products/8809369850248.webp",
  "/products/8809369850262.webp",
  "/products/8809369850354.webp",
  "/products/8809369850521.webp",
]);

/** Như `duongDanAnh`, nhưng trả null khi là đường dẫn tĩnh cũ `/products/...` không có file (tránh request 404). */
export function duongDanAnhCoThat(
  nguon: string | null | undefined,
  co: CoAnh = "the"
): string | null {
  const src = duongDanAnh(nguon, co);
  if (!src) return null;
  if (src.startsWith("/products/") && !ANH_PRODUCTS_CO_THAT.has(src.split(/[?#]/)[0])) return null;
  return src;
}
