/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { SanPham } from "@/lib/data/types";
import type { HangMoi as HangMoiCauHinh } from "@/lib/trang-chu/schema";
import { dinhDangNgan } from "@/lib/trang-chu/dinh-dang";
import { anhTheHangMoi, chonHangMoi } from "@/lib/trang-chu/hang-moi";
import { tenSanPham } from "@/components/deck/ngon-ngu-quet";
import { DongChay } from "./DongChay";

const ANH_TRONG_SUOT =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

/** Nền thẻ xoay vòng; không dùng "kem" (trùng nền hàng), 2 thẻ kề nhau khác màu. */
const MAU_THE = ["oliu-nhat", "trang", "be", "cat", "oliu-vua"] as const;

/**
 * 12/12: dòng "Hàng mới về". Sản phẩm của các nhãn mới nhập (cấu hình `hang_moi.thuong_hieu`),
 * đọc bảng san_pham sau khi trang tải, chỉ lấy sản phẩm có ảnh và xáo ngẫu nhiên mỗi lần tải trang.
 * Xáo ở trình duyệt (không ở server) để trang chủ vẫn tĩnh và không lệch khi hydrate.
 * Không có sản phẩm nào đủ điều kiện thì không hiện dòng này.
 *
 * 13/12: không còn là khối riêng. Đây là dòng thứ hai của khu combo (`HangCombo`), không tiêu đề,
 * chạy ngược chiều dòng combo phía trên; nút "Xem sản phẩm" nằm ở đầu khu combo.
 */
export function HangMoi({
  cauHinh,
  ngonNgu,
  daTaiAnh,
}: {
  cauHinh: HangMoiCauHinh;
  ngonNgu: string;
  daTaiAnh: boolean;
}) {
  const t = useTranslations("trang-chu.chung");
  const [sanPham, setSanPham] = useState<SanPham[]>([]);
  const nhanKey = cauHinh.thuong_hieu.join("|");

  useEffect(() => {
    let conGan = true;
    import("@/lib/supabase/du-lieu")
      .then(({ taiSanPhamTuSupabase }) => taiSanPhamTuSupabase())
      .then((danhSach) => {
        if (conGan) setSanPham(chonHangMoi(danhSach, nhanKey.split("|"), cauHinh.so_the));
      })
      .catch((err) => {
        console.warn("[HangMoi] Could not load new arrivals:", err);
      });
    return () => {
      conGan = false;
    };
  }, [nhanKey, cauHinh.so_the]);

  if (sanPham.length === 0) return null;

  return (
    <DongChay
      id="hang-moi"
      nhan={t("hangMoi.danhSach")}
      nguoc
      soThe={sanPham.length}
      veThe={(banSao) =>
        sanPham.map((sp, i) => {
          const ten = tenSanPham(sp, ngonNgu);
          const anh = anhTheHangMoi(sp);
          return (
            <Link
              key={sp.id}
              href={`/danh-muc?sp=${encodeURIComponent(sp.id)}`}
              aria-label={`${ten}, ${t("hangMoi.xem")}`}
              data-san-pham={sp.id}
              data-ban-sao={banSao ? "" : undefined}
              aria-hidden={banSao ? true : undefined}
              tabIndex={banSao ? -1 : undefined}
              prefetch={false}
              className={`the-combo nen-${MAU_THE[i % MAU_THE.length]}`}
            >
              <span className="nhan">{sp.thuong_hieu}</span>
              <span className="ten">{ten}</span>
              <span className="gia">{dinhDangNgan(sp.gia_ban)}</span>
              <span className="hinh-the" aria-hidden="true">
                <span className="hinh-trong">
                  {anh && (
                    <img
                      src={daTaiAnh ? anh : ANH_TRONG_SUOT}
                      alt=""
                      width={1000}
                      height={1000}
                      loading="lazy"
                      decoding="async"
                      className="kho"
                    />
                  )}
                </span>
              </span>
              <span className="xem">{t("hangMoi.xem")}</span>
            </Link>
          );
        })
      }
    />
  );
}
