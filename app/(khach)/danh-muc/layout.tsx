import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { DuLieuProvider } from "@/lib/du-lieu-context";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("quet.seo");
  return {
    title: t("tieuDeDanhMuc"),
    description: t("moTaDanhMuc"),
    alternates: { canonical: "/danh-muc" },
    openGraph: { title: t("tieuDeDanhMuc"), description: t("moTaDanhMuc"), url: "/danh-muc" },
  };
}

export default function DuLieuLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <DuLieuProvider>{children}</DuLieuProvider>;
}
