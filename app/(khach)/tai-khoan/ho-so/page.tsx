import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { NutQuayLai } from "@/components/NutQuayLai";
import { FormHoSo } from "@/components/tai-khoan/FormHoSo";
import { dangNhapEmailBat } from "@/lib/tai-khoan/co";
import { chuanHoaDuongDanTiep } from "@/lib/tai-khoan/ho-so";

interface Props {
  searchParams?: Promise<{ tiep?: string }>;
}

export default async function TrangHoSo({ searchParams }: Props) {
  if (!dangNhapEmailBat()) redirect("/dang-nhap");
  const params = searchParams ? await searchParams : {};
  const tiep = params?.tiep;
  const fallback = chuanHoaDuongDanTiep(tiep, "/tai-khoan");
  const t = await getTranslations("tai-khoan");

  return (
    <div className="w-full flex-1 min-h-0 flex flex-col">
      <div className="max-w-[540px] w-full mx-auto px-4 md:px-6 pt-4 md:pt-8">
        <NutQuayLai fallback={fallback} nhan={t("chung.quayLai")} />
      </div>
      <div className="flex-1 flex flex-col items-center p-6 pt-4 max-w-[440px] w-full mx-auto min-h-[60vh]">
        <h1 className="tieu-de-trang mb-4 self-start">{t("hoSo.tieuDe")}</h1>
        <FormHoSo tiep={tiep} />
      </div>
    </div>
  );
}
