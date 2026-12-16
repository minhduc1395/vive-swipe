import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { TIEN_TO_KHONG_INDEX } from "./lib/seo";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // Header bảo mật cơ bản (kiểm bảo mật 10/12): chặn nhúng khung từ trang lạ, chặn đoán kiểu file, giảm lộ đường dẫn
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          // Bảo mật 13/12: thêm ba chỉ thị ít rủi ro (không nhúng plugin, không đổi <base>, form chỉ gửi về chính web).
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'",
          },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        ],
      },
      // SEO 16/12: khu nhân viên, quản trị, thử nghiệm và trang riêng của khách không cho Google/Bing lập chỉ mục
      ...TIEN_TO_KHONG_INDEX.flatMap((tienTo) =>
        [tienTo, `${tienTo}/:path*`].map((source) => ({
          source,
          headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }],
        })),
      ),
    ];
  },
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "dsrejhghgbvnwgxpdhee.supabase.co",
        pathname: "/storage/v1/object/public/media/**",
      },
    ],
  },
};

export default withNextIntl(nextConfig);
