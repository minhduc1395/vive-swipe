"use client";

import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { KhungChiTiet } from "@/components/ui/KhungChiTiet";
import { FormDangNhap } from "./FormDangNhap";

interface HopDangNhapProps {
  mo: boolean;
  onDong: () => void;
  /** Trang quay về sau khi đăng nhập (hồ sơ chưa đủ thì qua /tai-khoan/ho-so trước). */
  tiep: string;
}

/**
 * Hộp đăng nhập / đăng ký (BOD 18/12): bấm "Đăng nhập" trên thanh trên mở hộp này thay vì sang
 * trang /dang-nhap. Email + mã 6 số: email mới thì tạo tài khoản luôn.
 */
export function HopDangNhap({ mo, onDong, tiep }: HopDangNhapProps) {
  const t = useTranslations("tai-khoan");
  // Nút nằm trong thanh trên (có backdrop-filter): đưa hộp ra body để `fixed` phủ cả màn hình.
  if (!mo || typeof document === "undefined") return null;
  return createPortal(
    <KhungChiTiet mo={mo} onDong={onDong} nhan={t("hopDangNhap.tieuDe")}>
      <div className="p-5 pb-[calc(20px+env(safe-area-inset-bottom,0px))] md:p-6 flex flex-col gap-3" data-testid="hop-dang-nhap">
        <div className="flex items-start justify-between gap-3">
          <h2 className="m-0 text-[20px] font-semibold text-den leading-snug">{t("hopDangNhap.tieuDe")}</h2>
          <button
            type="button"
            onClick={onDong}
            aria-label={t("chung.dong")}
            className="w-11 h-11 -mr-2 -mt-2 shrink-0 rounded-full flex items-center justify-center text-xam hover:text-den hover:bg-be cursor-pointer"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <p className="m-0 text-[14px] text-xam-dam leading-relaxed">{t("hopDangNhap.moTa")}</p>
        <FormDangNhap tiep={tiep} onXong={onDong} onDeSau={onDong} />
      </div>
    </KhungChiTiet>,
    document.body,
  );
}
