import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import cauHinh from "@/data/qr-ban.json";
import { laNgonNgu, type NgonNgu } from "@/i18n/ngon-ngu";
import { TrangSanPhamQr } from "@/components/qr-san-pham/TrangSanPhamQr";
import { chonDichQr, type CauHinhQrBan } from "@/lib/goi-y/qr-ban";
import {
  NHAN_TRANG_QR,
  laMaQrSanPham,
  layDuLieuTrangQr,
  layTenHienThiQr,
} from "@/lib/goi-y/san-pham-qr";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ ma: string }>;
}): Promise<Metadata> {
  const { ma } = await params;
  if (!laMaQrSanPham(ma)) return { title: "VIVE" };

  const rawLocale = await getLocale();
  const ngonNgu: NgonNgu = laNgonNgu(rawLocale) ? rawLocale : "vi";
  const kq = await layDuLieuTrangQr(ma);
  if (!kq) return { title: "VIVE" };

  const ten = layTenHienThiQr(kq.sanPham, ngonNgu);
  return {
    title: `${ten} · ${kq.sanPham.thuong_hieu} · VIVE`,
    description: NHAN_TRANG_QR[ngonNgu].tieuDeTaiQuay,
  };
}

export default async function TrangQrMa({
  params,
}: {
  params: Promise<{ ma: string }>;
}) {
  const { ma } = await params;
  const cauHinhQr = cauHinh as CauHinhQrBan;

  if (!laMaQrSanPham(ma)) {
    redirect(chonDichQr(ma, cauHinhQr));
  }

  const kq = await layDuLieuTrangQr(ma);
  if (!kq) {
    redirect(chonDichQr(ma, cauHinhQr));
  }

  const rawLocale = await getLocale();
  const ngonNgu: NgonNgu = laNgonNgu(rawLocale) ? rawLocale : "vi";

  return (
    <TrangSanPhamQr
      sanPham={kq.sanPham}
      goiY={kq.goiY}
      ngonNgu={ngonNgu}
    />
  );
}
