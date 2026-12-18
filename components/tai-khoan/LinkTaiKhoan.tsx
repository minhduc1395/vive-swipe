"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useTaiKhoan } from "@/lib/tai-khoan/use-tai-khoan";
import { dangNhapEmailBat } from "@/lib/tai-khoan/co";
import { DongBoTaiKhoan } from "./DongBoTaiKhoan";
import { HopDangNhap } from "./HopDangNhap";

interface LinkTaiKhoanProps {
  /** Lớp CSS cho link "Tài khoản" (bám kiểu nút "Đăng nhập" của thanh). */
  className: string;
  /** Phần hiện khi chưa đăng nhập (nút "Đăng nhập" sẵn có của thanh). */
  children: ReactNode;
}

/** Trang hiện tại (kèm query) để quay về sau khi đăng nhập trong hộp. */
function useTrangHienTai(): string {
  const duongDan = usePathname() || "/";
  const q = useSearchParams()?.toString();
  return q ? `${duongDan}?${q}` : duongDan;
}

function NutMoHop({ className, trang }: { className: string; trang: string }) {
  const t = useTranslations("tai-khoan");
  const [mo, setMo] = useState(false);
  // Trang đăng nhập / hồ sơ: về tài khoản thay vì quay lại chính nó.
  const tiep = trang.startsWith("/dang-nhap") || trang.startsWith("/tai-khoan") ? "/tai-khoan" : trang;
  return (
    <>
      <a
        href={`/dang-nhap?tiep=${encodeURIComponent(tiep)}`}
        onClick={(e) => {
          e.preventDefault();
          setMo(true);
        }}
        aria-haspopup="dialog"
        aria-label={t("form.dangNhap")}
        data-testid="nut-dang-nhap-thanh-tren"
        className={`${className} cursor-pointer`}
      >
        <span>{t("form.dangNhap")}</span>
      </a>
      <HopDangNhap mo={mo} onDong={() => setMo(false)} tiep={tiep} />
    </>
  );
}

function NutMoHopTheoTrang({ className }: { className: string }) {
  return <NutMoHop className={className} trang={useTrangHienTai()} />;
}

function LinkKhiBatCo({ className, children }: LinkTaiKhoanProps) {
  const t = useTranslations("tai-khoan.chung");
  const { daDangNhap } = useTaiKhoan();
  // #66: thanh trên có ở mọi trang khách nên gắn bộ đồng bộ ở đây (layout gốc là file shared).
  if (!daDangNhap) {
    // BOD 18/12: chưa đăng nhập thì nút "Đăng nhập" mở hộp đăng nhập / đăng ký ngay tại trang.
    return (
      <>
        <DongBoTaiKhoan />
        <Suspense fallback={children}>
          <NutMoHopTheoTrang className={className} />
        </Suspense>
      </>
    );
  }
  return (
    <>
      <DongBoTaiKhoan />
      <Link href="/tai-khoan" prefetch={false} aria-label={t("taiKhoan")} className={className}>
        <span>{t("taiKhoan")}</span>
      </Link>
    </>
  );
}

/**
 * Bật cờ: chưa đăng nhập thì nút "Đăng nhập" mở hộp đăng nhập; đã đăng nhập thì link "Tài khoản".
 * Tắt cờ `NEXT_PUBLIC_DANG_NHAP_EMAIL`: giữ nguyên nút cũ, không đọc session, không đồng bộ.
 */
export function LinkTaiKhoan(props: LinkTaiKhoanProps) {
  if (!dangNhapEmailBat()) return <>{props.children}</>;
  return <LinkKhiBatCo {...props} />;
}
