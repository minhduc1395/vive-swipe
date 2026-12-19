/**
 * SEO (BOD 16/12): trang khách cho Google/Bing tìm thấy; khu nhân viên, quản trị, thử nghiệm và
 * trang cá nhân của khách thì không lập chỉ mục.
 *
 * Khu riêng chặn bằng header `X-Robots-Tag: noindex, nofollow` (next.config.ts) thay vì Disallow
 * trong robots.txt: Disallow chỉ cấm bò, Google vẫn có thể hiện đường dẫn nếu thấy link ở nơi khác;
 * noindex thì bot phải đọc được trang mới thấy lệnh. Các trang này vẫn cần đăng nhập mới xem được dữ liệu.
 */

const DIA_CHI_WEB_MAC_DINH = "https://vive-swipe-5byasgvzsa-an.a.run.app";

/** Địa chỉ gốc của web (NEXT_PUBLIC_SITE_URL gắn lúc build), bỏ "/" cuối. Không bao giờ ra localhost. */
export function diaChiWeb(): string {
  const dat = (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim().replace(/\/+$/, "");
  return dat || DIA_CHI_WEB_MAC_DINH;
}

/**
 * Trang khách công khai đưa vào sitemap. Không thêm trang cá nhân (giỏ, đã thích, tài khoản...).
 * /quet không đưa vào: chưa làm khảo sát thì trang tự chuyển sang /chao.
 */
export const TRANG_CONG_KHAI: readonly { duong: string; uuTien: number; tanSuat: "daily" | "weekly" | "monthly" }[] = [
  { duong: "/", uuTien: 1, tanSuat: "daily" },
  { duong: "/danh-muc", uuTien: 0.9, tanSuat: "daily" },
  { duong: "/deal", uuTien: 0.9, tanSuat: "daily" },
  { duong: "/chao", uuTien: 0.7, tanSuat: "monthly" },
  { duong: "/personal-color", uuTien: 0.6, tanSuat: "monthly" },
  { duong: "/chinh-sach", uuTien: 0.3, tanSuat: "monthly" },
];

/**
 * Tiền tố đường dẫn KHÔNG cho lập chỉ mục. Khu nhân viên, quản trị, công cụ dev, thử nghiệm, API,
 * và trang riêng của từng khách (giỏ, đã thích, tài khoản, đăng nhập, phiếu giữ hàng, QR tại quầy).
 */
export const TIEN_TO_KHONG_INDEX: readonly string[] = [
  "/nhan-vien",
  "/quan-tri",
  "/dev",
  "/thu-nghiem",
  "/api",
  "/gio",
  "/da-thich",
  "/tai-khoan",
  "/dang-nhap",
  "/giu-hang",
  "/q",
  "/bat-dau",
  "/new-arrival",
];

/** Đường dẫn có thuộc khu không lập chỉ mục không (dùng cho test và kiểm tra). */
export function khongChoIndex(duong: string): boolean {
  return TIEN_TO_KHONG_INDEX.some((t) => duong === t || duong.startsWith(`${t}/`));
}

/** Đường dẫn bản tiếng Anh của một trang: web không có /en, dùng `?lang=en` (proxy.ts đặt ngôn ngữ ngay lượt đầu). */
export function duongBanTiengAnh(duong: string): string {
  return `${duong}${duong.includes("?") ? "&" : "?"}lang=en`;
}

/**
 * SEO cho khách nước ngoài (BOD 19/12): mỗi trang công khai khai báo 2 bản ngôn ngữ cho Google (hreflang)
 * và canonical theo đúng ngôn ngữ đang hiện. Trước đây bản tiếng Anh trỏ canonical về bản tiếng Việt nên
 * Google bỏ qua. Google bò không gửi Accept-Language, nên đường dẫn gốc luôn ra tiếng Việt (x-default).
 */
export function alternatesNgonNgu(
  duong: string,
  ngonNgu: string
): { canonical: string; languages: Record<string, string> } {
  const en = duongBanTiengAnh(duong);
  return {
    canonical: ngonNgu === "en" ? en : duong,
    languages: { vi: duong, en, "x-default": duong },
  };
}
