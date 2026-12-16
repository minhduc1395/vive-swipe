import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Playfair_Display } from "next/font/google";
import "./globals.css";
import { KhoiTaoSupabase } from "@/components/KhoiTaoSupabase";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { layMuaLe } from "@/lib/mua-le";
import { XemThuMuaLe } from "@/components/mua-le/XemThuMuaLe";
import { diaChiWeb } from "@/lib/seo";

// #131: cả 4 độ đậm đều đang dùng (font-normal/medium/semibold/bold, tests/font-icon.test.ts kiểm). Bỏ độ đậm nào là đổi giao diện.
const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["vietnamese", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-be-vietnam-pro",
  display: "swap",
  preload: false,
});

const playfairDisplay = Playfair_Display({
  subsets: ["vietnamese", "latin"],
  weight: ["500"],
  style: ["italic"],
  variable: "--font-playfair",
  display: "swap",
  preload: false,
});

// Địa chỉ gốc để Next ghép og:image, canonical thành URL tuyệt đối (lib/seo). Không bao giờ ra localhost.
export const metadata: Metadata = {
  metadataBase: new URL(diaChiWeb()),
  title: "VIVE Quẹt · K | Beauty Experience",
  description:
    "Quẹt phải món hợp da, khám phá mỹ phẩm Hàn Quốc và nhận deal tại VIVE.",
  applicationName: "VIVE",
  openGraph: {
    siteName: "VIVE | K | Beauty Experience",
    type: "website",
    locale: "vi_VN",
    alternateLocale: ["en_US"],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FFFFFF",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const ngonNgu = await getLocale();
  // Giao diện mùa lễ (Giáng sinh…): bật/tắt ở lib/mua-le.ts, CSS chỉ ăn khi có data-mua.
  const muaLe = layMuaLe();
  return (
    <html lang={ngonNgu} data-mua={muaLe ?? undefined}>
      <body className="font-sans antialiased bg-trang text-den">
        <KhoiTaoSupabase
          fontClasses={[beVietnamPro.variable, playfairDisplay.variable]}
        />
        <XemThuMuaLe />
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
