"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  dangXuatNhanVienLocal,
  layPhienNhanVienLocal,
  type PhienNhanVien,
} from "@/lib/nhan-vien/auth";
import { DangNhapNhanVien } from "../../DangNhapNhanVien";
import { TabNhanVien } from "../../TabNhanVien";

export const LOP_NUT_CHINH =
  "min-h-[48px] px-6 rounded-full bg-den text-trang text-[15px] font-semibold cursor-pointer disabled:opacity-50";
export const LOP_NUT_PHU =
  "min-h-[44px] px-4 rounded-full bg-trang border border-vien text-den text-[14px] font-semibold cursor-pointer disabled:opacity-50";
export const LOP_O_NHAP =
  "h-[44px] rounded-[12px] border-[1.5px] border-vien bg-trang px-3 text-[16px] text-den outline-none focus:border-den";

export function BaoLoi({ loi }: { loi: string | null }) {
  if (!loi) return null;
  return (
    <p role="alert" className="m-0 rounded-[14px] bg-loi-nen border border-loi-vien p-3 text-[14px] text-loi">
      {loi}
    </p>
  );
}

export function BaoXong({ bao }: { bao: string | null }) {
  if (!bao) return null;
  return (
    <p role="status" className="m-0 rounded-[14px] bg-oliu-nhat border border-oliu p-3 text-[14px] font-medium">
      {bao}
    </p>
  );
}

export function Quay() {
  return (
    <div className="w-full min-h-[200px] flex items-center justify-center" aria-label="Đang tải">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-den" />
    </div>
  );
}

/**
 * Khung chung màn Lịch sử / Quản lý (#195): đăng nhập nhân viên, tab khu nhân viên,
 * nút về Hôm nay, tên + Đăng xuất. `children` nhận phiên đang đăng nhập.
 */
export function KhungCa({
  tieuDe,
  children,
}: {
  tieuDe: string;
  children: (phien: PhienNhanVien) => ReactNode;
}) {
  const [phien, setPhien] = useState<PhienNhanVien | null>(null);
  const [daKiemTra, setDaKiemTra] = useState(false);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setPhien(layPhienNhanVienLocal());
    setDaKiemTra(true);
    /* eslint-enable react-hooks/set-state-in-effect */
    const doi = () => setPhien(layPhienNhanVienLocal());
    window.addEventListener("vive_staff_auth_changed", doi);
    return () => window.removeEventListener("vive_staff_auth_changed", doi);
  }, []);

  if (!daKiemTra) return <Quay />;
  if (!phien) return <DangNhapNhanVien onDangNhapThanhCong={(p) => setPhien(p)} />;

  return (
    <div
      key={`${phien.email}-${phien.dangNhapLuc}`}
      className="w-full max-w-[1280px] mx-auto flex flex-col gap-4 text-den"
    >
      <div className="flex flex-wrap items-center gap-3">
        <TabNhanVien dangChon="ca" />
      </div>
      <div className="w-full max-w-[1200px] mx-auto flex flex-col gap-4 pb-10 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <Link
            href="/nhan-vien/ca"
            className="min-h-[44px] pr-3 flex items-center text-[15px] text-xam hover:text-den"
          >
            ← Hôm nay
          </Link>
          <div className="flex items-center gap-3">
            <span className="text-[14px] text-xam font-medium">{phien.ten}</span>
            <button
              type="button"
              onClick={() => dangXuatNhanVienLocal()}
              className="min-h-[44px] px-2 text-[14px] text-xam hover:text-den underline cursor-pointer"
            >
              Đăng xuất
            </button>
          </div>
        </div>
        <h1 className="m-0 px-1 text-[24px] font-bold">{tieuDe}</h1>
        {children(phien)}
      </div>
    </div>
  );
}
