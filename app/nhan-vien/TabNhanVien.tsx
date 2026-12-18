"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  dangXuatNhanVienLocal,
  layPhienNhanVienLocal,
  type PhienNhanVien,
} from "@/lib/nhan-vien/auth";
import { NutDoiMatKhau } from "./DoiMatKhau";
import { ThanhDuoiNhanVien, type MucDuoiNhanVien } from "./ThanhDuoiNhanVien";

/**
 * Tab trên cùng của khu nhân viên (WEB-023 J2; BOD 12/12): Thông báo → Khuyến mãi → Ca làm việc.
 * Giữ hàng chỉ quản trị thấy (nhân viên bỏ qua), nằm cuối. Đường gạch ngăn với phần bên dưới.
 * Tên nhân viên, Đổi mật khẩu, Đăng xuất nằm cùng hàng, căn phải.
 * Điện thoại (< 768px, BOD 18/12): hàng này ẩn, thay bằng thanh điều hướng dưới cố định (ThanhDuoiNhanVien)
 * gộp Thông báo, Khuyến mãi và các tab của Ca; tài khoản nằm trong "Thêm".
 */
const TAB = [
  { khoa: "thong_bao", nhan: "Thông báo", href: "/nhan-vien/ca?tab=thong-bao", quanTri: false },
  { khoa: "khuyen_mai", nhan: "Khuyến mãi", href: "/nhan-vien/khuyen-mai", quanTri: false },
  { khoa: "ca", nhan: "Ca làm việc", href: "/nhan-vien/ca", quanTri: false },
  { khoa: "giu_hang", nhan: "Giữ hàng", href: "/nhan-vien?xem=giu-hang", quanTri: true },
] as const;

export type TabNhanVienKhoa = (typeof TAB)[number]["khoa"];

const MUC_DUOI_MAC_DINH: Record<TabNhanVienKhoa, MucDuoiNhanVien> = {
  thong_bao: "thong-bao",
  khuyen_mai: "khuyen-mai",
  ca: "hom-nay",
  giu_hang: "giu-hang",
};


export function TabNhanVien({
  dangChon,
  chuaDoc = 0,
  ten,
  mucDuoi,
}: {
  dangChon: TabNhanVienKhoa;
  /** Ô đang chọn ở thanh dưới điện thoại (mặc định theo dangChon). */
  mucDuoi?: MucDuoiNhanVien;
  /** Số thông báo chưa đọc, hiện chấm đỏ trên tab Thông báo. */
  chuaDoc?: number;
  /** Tên hiện bên phải; bỏ trống thì lấy theo phiên đăng nhập. */
  ten?: string;
}) {
  const [phien, setPhien] = useState<PhienNhanVien | null>(null);
  useEffect(() => {
    const doc = () => setPhien(layPhienNhanVienLocal());
    doc();
    window.addEventListener("vive_staff_auth_changed", doc);
    return () => window.removeEventListener("vive_staff_auth_changed", doc);
  }, []);
  const laQuanTri = phien?.vaiTro === "quan_tri";
  const tenHien = ten ?? phien?.ten ?? "";

  return (
    <>
      <div
        data-tab-nhan-vien
        className="hidden md:flex w-full max-w-[1280px] mx-auto flex-wrap items-center gap-x-4 gap-y-1 pb-3 border-b-2 border-vien"
      >
        <nav aria-label="Khu nhân viên" className="flex gap-2 min-w-0 max-w-full overflow-x-auto">
          {TAB.filter((t) => !t.quanTri || laQuanTri).map((t) => (
            <Link
              key={t.khoa}
              href={t.href}
              aria-current={t.khoa === dangChon ? "page" : undefined}
              className={`min-h-[44px] px-4 md:px-5 rounded-full flex items-center gap-2 shrink-0 whitespace-nowrap text-[15px] font-semibold border transition-colors ${
                t.khoa === dangChon
                  ? "bg-den text-trang border-den"
                  : "bg-trang text-den border-vien hover:bg-kem"
              }`}
            >
              {t.nhan}
              {t.khoa === "thong_bao" && chuaDoc > 0 && (
                <span
                  data-cham-chua-doc
                  aria-label={`${chuaDoc} thông báo chưa đọc`}
                  className="inline-flex items-center justify-center min-w-[20px] h-[20px] px-1.5 rounded-full bg-bat-buoc text-trang text-[11px] font-bold leading-none"
                >
                  {chuaDoc > 99 ? "99+" : chuaDoc}
                </span>
              )}
            </Link>
          ))}
        </nav>
        {phien && (
          <div data-nguoi-dung className="ml-auto flex items-center gap-x-2 min-w-0">
            <span className="text-[14px] text-xam font-medium truncate max-w-[160px] md:max-w-[240px]">{tenHien}</span>
            <NutDoiMatKhau />
            <button
              type="button"
              onClick={() => dangXuatNhanVienLocal()}
              className="min-h-[44px] px-2 text-[14px] text-xam hover:text-den underline cursor-pointer whitespace-nowrap"
            >
              Đăng xuất
            </button>
          </div>
        )}
      </div>
      {phien && (
        <ThanhDuoiNhanVien
          dangChon={mucDuoi ?? MUC_DUOI_MAC_DINH[dangChon]}
          chuaDoc={chuaDoc}
          laQuanTri={laQuanTri}
          ten={tenHien}
        />
      )}
    </>
  );
}
