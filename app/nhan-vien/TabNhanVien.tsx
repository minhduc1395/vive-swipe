"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { layPhienNhanVienLocal } from "@/lib/nhan-vien/auth";

/**
 * Tab trên cùng của khu nhân viên (WEB-023 J2; BOD 12/12): Thông báo → Khuyến mãi → Ca làm việc.
 * Giữ hàng chỉ quản trị thấy (nhân viên bỏ qua), nằm cuối. Đường gạch ngăn với phần bên dưới.
 */
const TAB = [
  { khoa: "thong_bao", nhan: "Thông báo", href: "/nhan-vien/ca?tab=thong-bao", quanTri: false },
  { khoa: "khuyen_mai", nhan: "Khuyến mãi", href: "/nhan-vien/khuyen-mai", quanTri: false },
  { khoa: "ca", nhan: "Ca làm việc", href: "/nhan-vien/ca", quanTri: false },
  { khoa: "giu_hang", nhan: "Giữ hàng", href: "/nhan-vien?xem=giu-hang", quanTri: true },
] as const;

export type TabNhanVienKhoa = (typeof TAB)[number]["khoa"];

/** Trang đầu của khu nhân viên khi không chọn gì (BOD 12/12). */
export const TRANG_DAU_NHAN_VIEN = "/nhan-vien/ca?tab=thong-bao";

export function TabNhanVien({ dangChon }: { dangChon: TabNhanVienKhoa }) {
  const [laQuanTri, setLaQuanTri] = useState(false);
  useEffect(() => {
    const doc = () => setLaQuanTri(layPhienNhanVienLocal()?.vaiTro === "quan_tri");
    doc();
    window.addEventListener("vive_staff_auth_changed", doc);
    return () => window.removeEventListener("vive_staff_auth_changed", doc);
  }, []);

  return (
    <nav
      aria-label="Khu nhân viên"
      data-tab-nhan-vien
      className="w-full max-w-[1280px] mx-auto flex gap-2 px-1 pb-3 overflow-x-auto border-b-2 border-vien"
    >
      {TAB.filter((t) => !t.quanTri || laQuanTri).map((t) => (
        <Link
          key={t.khoa}
          href={t.href}
          aria-current={t.khoa === dangChon ? "page" : undefined}
          className={`min-h-[44px] px-5 rounded-full flex items-center shrink-0 whitespace-nowrap text-[15px] font-semibold border transition-colors ${
            t.khoa === dangChon
              ? "bg-den text-trang border-den"
              : "bg-trang text-den border-vien hover:bg-kem"
          }`}
        >
          {t.nhan}
        </Link>
      ))}
    </nav>
  );
}
