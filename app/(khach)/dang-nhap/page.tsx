import { lopNut } from "@/components/ui/Nut";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { NutQuayLai } from "@/components/NutQuayLai";
import { FormDangNhap } from "@/components/tai-khoan/FormDangNhap";
import { dangNhapEmailBat } from "@/lib/tai-khoan/co";

interface Props {
  searchParams?: Promise<{ tiep?: string }>;
}

export default async function TrangDangNhap({ searchParams }: Props) {
  const t = await getTranslations("tai-khoan");
  const params = searchParams ? await searchParams : {};
  const tiep = params?.tiep;
  // #65: bật cờ NEXT_PUBLIC_DANG_NHAP_EMAIL=1 mới hiện form email + mã; tắt cờ giữ trang chờ.
  if (dangNhapEmailBat()) {
    return (
      <div className="w-full flex-1 min-h-0 flex flex-col">
        <div className="max-w-[540px] w-full mx-auto px-4 md:px-6 pt-4 md:pt-8">
          <NutQuayLai fallback="/" nhan={t("chung.quayLai")} />
        </div>
        <div className="flex-1 flex flex-col items-center p-6 pt-4 text-center max-w-[440px] w-full mx-auto min-h-[60vh]">
          <h1 className="tieu-de-trang mb-4">{t("dangNhap.tieuDe")}</h1>
          <FormDangNhap tiep={tiep} />
        </div>
      </div>
    );
  }
  return (
    <div className="w-full flex-1 min-h-0 flex flex-col">
      <div className="max-w-[540px] w-full mx-auto px-4 md:px-6 pt-4 md:pt-8">
        <NutQuayLai fallback="/" nhan={t("chung.quayLai")} />
      </div>
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-[480px] mx-auto min-h-[60vh]">
        <div className="w-16 h-16 rounded-full bg-hong-nhat flex items-center justify-center mb-4">
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#2B2B2A"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        </div>
        <h1 className="tieu-de-trang mb-3">
          {t("dangNhap.tieuDe")}
        </h1>
        <p className="text-[15px] text-xam-dam leading-relaxed mb-6">
          {t("dangNhap.choMoTa")}
        </p>
        <Link
          href="/quet"
          className={lopNut("chinh")}
        >
          {t("dangNhap.tiepTucQuet")}
        </Link>
      </div>
    </div>
  );
}
