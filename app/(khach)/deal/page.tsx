import { alternatesNgonNgu } from "@/lib/seo";
import type { Metadata } from "next";
import { getTranslations, getLocale } from "next-intl/server";
import type { NhomDeal } from "@/components/deal/TheDeal";
import { DealClient } from "./DealClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("chung.seo");
  return {
    title: t("tieuDeDeal"),
    description: t("moTaDeal"),
    // ?id=, ?nhom= chỉ là lọc trong trang: gộp về một địa chỉ
    alternates: alternatesNgonNgu("/deal", await getLocale()),
    openGraph: { title: t("tieuDeDeal"), description: t("moTaDeal"), url: "/deal" },
  };
}

export default async function TrangDeal({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; nhom?: string }>;
}) {
  const sp = await searchParams;
  const initialId = typeof sp.id === "string" ? sp.id : "";
  const initialNhom = (typeof sp.nhom === "string" ? sp.nhom : "") as NhomDeal | "";
  return <DealClient initialId={initialId} initialNhom={initialNhom} />;
}
