"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter } from "next/navigation";
import {
  layPhienNhanVienLocal,
  type PhienNhanVien,
} from "@/lib/nhan-vien/auth";
import { DangNhapNhanVien } from "./DangNhapNhanVien";
import { BangNhanVien } from "./BangNhanVien";
import { TabNhanVien } from "./TabNhanVien";
import { TRANG_DAU_NHAN_VIEN } from "@/lib/nhan-vien/trang-dau";

export function NhanVienClient() {
  const [phien, setPhien] = useState<PhienNhanVien | null>(null);
  const [daKiemTra, setDaKiemTra] = useState(false);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    const p = layPhienNhanVienLocal();
    setPhien(p);
    setDaKiemTra(true);
    /* eslint-enable react-hooks/set-state-in-effect */

    const handleAuthChange = () => {
      setPhien(layPhienNhanVienLocal());
    };

    window.addEventListener("vive_staff_auth_changed", handleAuthChange);
    return () => {
      window.removeEventListener("vive_staff_auth_changed", handleAuthChange);
    };
  }, []);

  // BOD 12/12: vào /nhan-vien không kèm gì (không mã QR, không chọn tab Giữ hàng) thì mở Thông báo.
  // Nhân viên bỏ qua Giữ hàng; quét QR đơn giữ hàng (?ma=) vẫn mở như cũ.
  const router = useRouter();
  const veTrangDau = Boolean(phien) && typeof window !== "undefined" && window.location.search === "";
  useEffect(() => {
    if (veTrangDau) router.replace(TRANG_DAU_NHAN_VIEN);
  }, [veTrangDau, router]);

  if (!daKiemTra || veTrangDau) {
    return (
      <div className="w-full min-h-[500px] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-den" />
      </div>
    );
  }

  // Khách hoặc nhân viên chưa đăng nhập -> Hiện form đăng nhập
  if (!phien) {
    return (
      <DangNhapNhanVien
        onDangNhapThanhCong={(phienMoi) => setPhien(phienMoi)}
      />
    );
  }

  return (
    <>
    <TabNhanVien dangChon="giu_hang" />
    <Suspense
      fallback={
        <div className="w-full min-h-[500px] flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-den" />
        </div>
      }
    >
      <div className="w-full pb-24 md:pb-0">
        <BangNhanVien phien={phien} />
      </div>
    </Suspense>
    </>
  );
}
