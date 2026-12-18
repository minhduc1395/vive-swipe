"use client";

import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import { Nut, NutLink } from "@/components/ui/Nut";
import { dangNhapEmailBat } from "@/lib/tai-khoan/co";
import { useTaiKhoan } from "@/lib/tai-khoan/use-tai-khoan";

export const KHOA_MOI_DANG_NHAP_DA_HIEN = "vive_moi_dang_nhap_da_hien";

export function useMoiDangNhapKhiThich() {
  const { daTai, daDangNhap } = useTaiKhoan();
  const [dangMo, setDangMo] = useState(false);

  const kichHoatKhiThich = useCallback(() => {
    if (!dangNhapEmailBat()) return;
    if (!daTai || daDangNhap) return;
    if (typeof window === "undefined") return;
    try {
      if (window.localStorage.getItem(KHOA_MOI_DANG_NHAP_DA_HIEN) === "1") {
        return;
      }
      window.localStorage.setItem(KHOA_MOI_DANG_NHAP_DA_HIEN, "1");
      setDangMo(true);
    } catch {
      // bỏ qua lỗi storage
    }
  }, [daTai, daDangNhap]);

  const dongLai = useCallback(() => {
    setDangMo(false);
  }, []);

  return {
    dangMo,
    daTaiTaiKhoan: daTai,
    daDangNhap,
    kichHoatKhiThich,
    dongLai,
  };
}

interface MoiDangNhapKhiThichProps {
  dangMo: boolean;
  onDong: () => void;
  tiep?: string;
}

export function MoiDangNhapKhiThich({
  dangMo,
  onDong,
  tiep = "/quet",
}: MoiDangNhapKhiThichProps) {
  const t = useTranslations("tai-khoan");
  if (!dangMo) return null;

  const href = `/dang-nhap?tiep=${encodeURIComponent(tiep)}`;

  return (
    <div
      role="region"
      aria-label={t("moiDangNhap.tieuDe")}
      data-testid="moi-dang-nhap-khi-thich"
      className="fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom,0px)+12px)] md:bottom-6 z-40 px-4 flex justify-center pointer-events-none"
    >
      <div className="pointer-events-auto w-full max-w-[420px] rounded-[24px] bg-oliu-nhat border-2 border-oliu shadow-xl p-4 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-1 text-left">
            <p className="m-0 text-[15px] font-semibold text-den">
              {t("moiDangNhap.tieuDe")}
            </p>
            <p className="m-0 text-[13px] text-xam-dam leading-relaxed">
              {t("moiDangNhap.moTa")}
            </p>
          </div>
          <button
            type="button"
            onClick={onDong}
            aria-label={t("chung.dong")}
            className="w-11 h-11 -mr-2 -mt-2 shrink-0 rounded-full flex items-center justify-center text-xam hover:text-den hover:bg-trang cursor-pointer"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Nut bien="phu" co="vua" className="flex-1 min-h-11" onClick={onDong}>
            {t("moiDangNhap.deSau")}
          </Nut>
          <NutLink href={href} bien="chinh" co="vua" className="flex-1 min-h-11">
            {t("moiDangNhap.dangNhap")}
          </NutLink>
        </div>
      </div>
    </div>
  );
}
