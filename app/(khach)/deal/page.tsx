import type { NhomDeal } from "@/components/deal/TheDeal";
import { DealClient } from "./DealClient";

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
