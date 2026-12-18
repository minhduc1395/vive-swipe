"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Nut, NutLink } from "@/components/ui/Nut";
import { laySupabase } from "@/lib/supabase/client";
import { dangXuat } from "@/lib/tai-khoan/dang-nhap";
import { useTaiKhoan } from "@/lib/tai-khoan/use-tai-khoan";
import { cheEmail } from "@/lib/tai-khoan/kiem-tra";
import { cheSdt } from "@/lib/nhan-vien/che-sdt";
import { hoSoDu, type HoSoKhachTaiKhoan } from "@/lib/tai-khoan/ho-so";
import { actionLayHoSo } from "@/app/(khach)/tai-khoan/actions";

const LIEN_KET = [
  { href: "/da-thich", nhan: "daThich" },
  { href: "/gio", nhan: "gioHang" },
  { href: "/giu-hang", nhan: "donGiuHang" },
];

function dinhDangNgaySinhHienThi(ngaySinh: string | null | undefined): string {
  if (!ngaySinh || !/^\d{4}-\d{2}-\d{2}$/.test(ngaySinh)) return "";
  const [y, m, d] = ngaySinh.split("-");
  return `${d}/${m}/${y}`;
}

export function ThongTinTaiKhoan() {
  const router = useRouter();
  const t = useTranslations("tai-khoan");
  const { daTai, daDangNhap, email } = useTaiKhoan();
  const [dangThoat, setDangThoat] = useState(false);
  const [hoSo, setHoSo] = useState<HoSoKhachTaiKhoan | null>(null);
  const [daTaiHoSo, setDaTaiHoSo] = useState(false);

  useEffect(() => {
    if (daTai && !daDangNhap && !dangThoat) router.replace("/dang-nhap");
  }, [daTai, daDangNhap, dangThoat, router]);

  useEffect(() => {
    if (!daTai || !daDangNhap) return;
    let conGan = true;
    void (async () => {
      const supabase = laySupabase();
      const { data } = (await supabase?.auth.getSession()) ?? {
        data: { session: null },
      };
      const token = data.session?.access_token ?? null;
      const kq = await actionLayHoSo(token);
      if (!conGan) return;
      if (kq.ok) setHoSo(kq.hoSo);
      setDaTaiHoSo(true);
    })();
    return () => {
      conGan = false;
    };
  }, [daTai, daDangNhap]);

  async function thoat() {
    setDangThoat(true);
    await dangXuat();
    router.replace("/");
  }

  if (!daTai || !daDangNhap || !email) {
    return <p className="text-[15px] text-xam">{t("chung.dangTai")}</p>;
  }

  const duHoSo = hoSoDu(hoSo);

  return (
    <div className="w-full flex flex-col gap-6">
      <section className="rounded-2xl bg-hong-nhat px-5 py-4 text-left flex flex-col gap-3">
        <div>
          <p className="text-[13px] text-xam-dam">{t("thongTin.dangNhapBangEmail")}</p>
          <p data-testid="email-tai-khoan" className="text-[17px] font-semibold text-den break-all">
            {cheEmail(email)}
          </p>
        </div>

        {daTaiHoSo && (
          <div className="pt-3 border-t border-vien flex flex-col gap-2">
            {duHoSo && hoSo ? (
              <>
                <div className="flex justify-between gap-2 text-[14px]">
                  <span className="text-xam-dam">{t("hoSo.ten")}</span>
                  <span data-testid="ten-tai-khoan" className="font-medium text-den text-right">
                    {hoSo.ten}
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-[14px]">
                  <span className="text-xam-dam">{t("hoSo.ngaySinh")}</span>
                  <span data-testid="ngay-sinh-tai-khoan" className="font-medium text-den text-right">
                    {dinhDangNgaySinhHienThi(hoSo.ngay_sinh)}
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-[14px]">
                  <span className="text-xam-dam">{t("hoSo.sdt")}</span>
                  <span data-testid="sdt-tai-khoan" className="font-medium text-den text-right">
                    {cheSdt(hoSo.sdt)}
                  </span>
                </div>
              </>
            ) : (
              <p className="text-[14px] text-xam-dam">{t("thongTin.chuaCoHoSo")}</p>
            )}

            <div className="pt-1">
              <NutLink href="/tai-khoan/ho-so" bien="phu" co="vua" className="min-h-11">
                {duHoSo ? t("thongTin.suaHoSo") : t("thongTin.hoanThienHoSo")}
              </NutLink>
            </div>
          </div>
        )}
      </section>

      <nav aria-label={t("thongTin.cuaBan")} className="flex flex-col gap-2">
        {LIEN_KET.map((l) => (
          <NutLink key={l.href} href={l.href} bien="phu" co="lon" rong>
            <span>{t(`thongTin.${l.nhan}`)}</span>
            <span aria-hidden="true">›</span>
          </NutLink>
        ))}
      </nav>

      <Nut bien="chu" className="self-center min-h-11" disabled={dangThoat} onClick={() => void thoat()}>
        {dangThoat ? t("thongTin.dangDangXuat") : t("thongTin.dangXuat")}
      </Nut>
    </div>
  );
}
