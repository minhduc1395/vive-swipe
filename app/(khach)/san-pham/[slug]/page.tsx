import type { Metadata } from "next";
import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { laNgonNgu, type NgonNgu } from "@/i18n/ngon-ngu";
import { duongDanAnhCoThat } from "@/lib/anh";
import { dinhDangGia } from "@/lib/dinh-dang";
import { TrangSanPhamQr } from "@/components/qr-san-pham/TrangSanPhamQr";
import {
  DANH_MUC_NHAN_QR,
  coGiaHienThi,
  laTamNgung,
  layDiemNoiBatQr,
  layDuLieuTrangQr,
  layTenHienThiQr,
} from "@/lib/goi-y/san-pham-qr";
import { diaChiWeb, alternatesNgonNgu } from "@/lib/seo";
import { jsonLdAnToan, taoDuLieuSanPham } from "@/lib/seo/du-lieu-cau-truc";
import { duongDanSanPham, layMaQrTuSlug } from "@/lib/seo/san-pham-url";

/**
 * Trang sản phẩm cho Google và chia sẻ (SEO 16/12): cùng nội dung với trang QR `/q/<ma_qr>`,
 * địa chỉ có tên sản phẩm. Link QR in sẵn vẫn mở `/q/` như cũ (trang đó không lập chỉ mục và trỏ canonical về đây).
 */
export const dynamic = "force-dynamic";

const layDuLieu = cache(async (ma: string) => layDuLieuTrangQr(ma));

async function layNgonNgu(): Promise<NgonNgu> {
  const l = await getLocale();
  return laNgonNgu(l) ? l : "vi";
}

function tuyetDoi(src: string, goc: string): string {
  return /^https?:\/\//.test(src) ? src : `${goc}${src.startsWith("/") ? "" : "/"}${src}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const ma = layMaQrTuSlug(slug);
  const kq = ma ? await layDuLieu(ma) : null;
  if (!kq) return { title: "VIVE", robots: { index: false, follow: true } };

  const sp = kq.sanPham;
  const ngonNgu = await layNgonNgu();
  const ten = layTenHienThiQr(sp, ngonNgu);
  const nhom = DANH_MUC_NHAN_QR[sp.danh_muc]?.[ngonNgu] ?? "";
  const gia = coGiaHienThi(sp) ? dinhDangGia(sp.gia_ban, ngonNgu) : null;
  const noiBat = layDiemNoiBatQr(sp, ngonNgu)[0] ?? "";
  const duong = duongDanSanPham(sp);
  const tieuDe = `${ten}${sp.quy_cach ? ` ${sp.quy_cach}` : ""} · ${sp.thuong_hieu} · VIVE`;
  const t = await getTranslations("quet.seo");
  const coNhom = nhom && sp.danh_muc !== "dich-vu" && sp.danh_muc !== "thiet-bi";
  const moTa = [
    gia
      ? t("moTaSanPham", { hieu: sp.thuong_hieu, ten, gia })
      : t("moTaSanPhamKhongGia", { hieu: sp.thuong_hieu, ten }),
    coNhom ? t("nhomHanQuoc", { nhom: ngonNgu === "en" ? nhom.toLowerCase() : nhom }) : "",
    noiBat,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();
  const anh = duongDanAnhCoThat(sp.anh, "the");
  return {
    title: tieuDe,
    description: moTa.slice(0, 300),
    alternates: alternatesNgonNgu(duong, ngonNgu),
    // Sản phẩm tạm ngừng: vẫn mở được nhưng không đưa lên Google
    robots: laTamNgung(sp) ? { index: false, follow: true } : undefined,
    openGraph: {
      type: "website",
      siteName: "VIVE | K-Beauty Experience",
      url: duong,
      title: tieuDe,
      description: moTa.slice(0, 200),
      images: anh ? [{ url: anh, alt: ten }] : undefined,
    },
  };
}

export default async function TrangSanPham({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ma = layMaQrTuSlug(slug);
  if (!ma) notFound();
  const kq = await layDuLieu(ma);
  if (!kq) notFound();

  const sp = kq.sanPham;
  const dung = duongDanSanPham(sp);
  // Tên đổi hoặc gõ tắt (/san-pham/sp0073): chuyển về địa chỉ chuẩn
  if (`/san-pham/${decodeURIComponent(slug)}` !== dung) permanentRedirect(dung);

  const ngonNgu = await layNgonNgu();
  const goc = diaChiWeb();
  const anh = duongDanAnhCoThat(sp.anh, "the");
  const jsonLd = taoDuLieuSanPham(
    {
      ten: `${sp.thuong_hieu} ${sp.ten_hien_thi}`.trim(),
      thuongHieu: sp.thuong_hieu,
      moTa: (sp.mo_ta ?? "").trim() || layDiemNoiBatQr(sp, "vi").join(" "),
      url: `${goc}${dung}`,
      anh: anh ? tuyetDoi(anh, goc) : null,
      sku: sp.id,
      gia: coGiaHienThi(sp) ? sp.gia_ban : null,
      conHang: !laTamNgung(sp),
    },
    goc,
  );

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdAnToan(jsonLd) }} />
      <TrangSanPhamQr sanPham={sp} goiY={kq.goiY} ngonNgu={ngonNgu} />
    </>
  );
}
