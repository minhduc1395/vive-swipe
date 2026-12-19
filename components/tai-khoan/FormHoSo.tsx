"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Nut } from "@/components/ui/Nut";
import { laySupabase } from "@/lib/supabase/client";
import { useTaiKhoan } from "@/lib/tai-khoan/use-tai-khoan";
import { chuanHoaNgay } from "@/lib/deals/hien-thi";
import {
  chuanHoaDuongDanTiep,
  kiemTraDuLieuHoSo,
  type MaLoiHoSo,
} from "@/lib/tai-khoan/ho-so";
import { actionLayHoSo, actionLuuHoSo } from "@/app/(khach)/tai-khoan/actions";

const LOP_O_NHAP =
  "w-full h-12 px-4 rounded-2xl border border-vien bg-trang text-[16px] text-den placeholder:text-xam focus:outline-2 focus:outline-den";

interface FormHoSoProps {
  tiep?: string;
}

export function FormHoSo({ tiep }: FormHoSoProps) {
  const router = useRouter();
  const t = useTranslations("tai-khoan");
  const { daTai, daDangNhap } = useTaiKhoan();

  const [daTaiHoSo, setDaTaiHoSo] = useState(false);
  const [ten, setTen] = useState("");
  const [ngaySinh, setNgaySinh] = useState("");
  const [sdt, setSdt] = useState("");
  const [dongYChinhSach, setDongYChinhSach] = useState(false);
  const [loi, setLoi] = useState<MaLoiHoSo | null>(null);
  const [dangLuu, setDangLuu] = useState(false);

  const duongDanTiep = chuanHoaDuongDanTiep(tiep, "/tai-khoan");
  const homNay = chuanHoaNgay(new Date());

  useEffect(() => {
    if (!daTai) return;
    if (!daDangNhap) {
      const thamSoTiep =
        tiep && tiep.startsWith("/") && !tiep.startsWith("//")
          ? `?tiep=${encodeURIComponent(tiep)}`
          : "";
      router.replace(`/dang-nhap${thamSoTiep}`);
      return;
    }

    let conGan = true;
    void (async () => {
      const supabase = laySupabase();
      const { data } = (await supabase?.auth.getSession()) ?? {
        data: { session: null },
      };
      const token = data.session?.access_token ?? null;
      const kq = await actionLayHoSo(token);
      if (!conGan) return;
      if (kq.ok && kq.hoSo) {
        if (kq.hoSo.ten) setTen(kq.hoSo.ten);
        if (kq.hoSo.ngay_sinh) setNgaySinh(kq.hoSo.ngay_sinh);
        if (kq.hoSo.sdt) setSdt(kq.hoSo.sdt);
        if (kq.hoSo.dong_y_chinh_sach_luc) setDongYChinhSach(true);
      }
      setDaTaiHoSo(true);
    })();

    return () => {
      conGan = false;
    };
  }, [daTai, daDangNhap, router, tiep]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (dangLuu) return;
    setLoi(null);

    const kiemTra = kiemTraDuLieuHoSo(
      { ten, ngaySinh, sdt, dongYChinhSach },
      homNay
    );
    if (!kiemTra.ok) {
      setLoi(kiemTra.loi);
      return;
    }

    setDangLuu(true);
    try {
      const supabase = laySupabase();
      const { data } = (await supabase?.auth.getSession()) ?? {
        data: { session: null },
      };
      const token = data.session?.access_token ?? null;
      const kq = await actionLuuHoSo(token, {
        ten,
        ngaySinh,
        sdt,
        dongYChinhSach,
      });

      if (!kq.ok) {
        setLoi(kq.loi);
        setDangLuu(false);
        return;
      }

      router.replace(duongDanTiep);
    } catch {
      setLoi("chung");
      setDangLuu(false);
    }
  }

  if (!daTai || !daDangNhap || !daTaiHoSo) {
    return <p className="text-[15px] text-xam">{t("chung.dangTai")}</p>;
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="w-full flex flex-col gap-4 text-left"
      aria-label={t("hoSo.bieuMau")}
    >
      <p className="text-[15px] text-xam-dam leading-relaxed">
        {t("hoSo.moTa")}
      </p>

      <label className="flex flex-col gap-2">
        <span className="text-[14px] font-medium text-den">
          {t("hoSo.ten")} <span className="text-bat-buoc">*</span>
        </span>
        <input
          type="text"
          name="ten"
          required
          maxLength={80}
          autoComplete="name"
          placeholder={t("hoSo.tenGoiY")}
          value={ten}
          onChange={(e) => setTen(e.target.value)}
          className={LOP_O_NHAP}
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="text-[14px] font-medium text-den">
          {t("hoSo.ngaySinh")} <span className="text-bat-buoc">*</span>
        </span>
        <input
          type="date"
          name="ngaySinh"
          required
          min="1900-01-01"
          max={homNay}
          value={ngaySinh}
          onChange={(e) => setNgaySinh(e.target.value)}
          className={LOP_O_NHAP}
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="text-[14px] font-medium text-den">
          {t("hoSo.sdt")} <span className="text-bat-buoc">*</span>
        </span>
        <input
          type="tel"
          name="sdt"
          required
          inputMode="tel"
          autoComplete="tel"
          placeholder={t("hoSo.sdtGoiY")}
          value={sdt}
          onChange={(e) => setSdt(e.target.value)}
          className={LOP_O_NHAP}
        />
      </label>

      <label className="flex items-start gap-3 py-1 cursor-pointer min-h-[44px]">
        <input
          type="checkbox"
          name="dongYChinhSach"
          checked={dongYChinhSach}
          onChange={(e) => setDongYChinhSach(e.target.checked)}
          className="mt-1 w-5 h-5 shrink-0 accent-den cursor-pointer"
        />
        <span className="text-[13px] text-xam-dam leading-relaxed">
          {t("hoSo.dongYTruoc")}{" "}
          <Link
            href="/chinh-sach"
            className="text-den underline underline-offset-2 font-medium"
          >
            {t("hoSo.chinhSach")}
          </Link>
        </span>
      </label>

      {loi && (
        <p
          role="alert"
          data-testid="loi-ho-so"
          className="text-[14px] text-loi bg-loi-nen border border-loi-vien rounded-xl px-3 py-2"
        >
          {t(`hoSo.loi.${loi}`)}
        </p>
      )}

      {/* BOD 19/12: chưa tích đồng ý chính sách thì chưa ấn Lưu được. */}
      <Nut type="submit" co="lon" rong disabled={dangLuu || !dongYChinhSach}>
        {dangLuu ? t("hoSo.dangLuu") : t("hoSo.luu")}
      </Nut>
    </form>
  );
}
