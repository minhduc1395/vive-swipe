"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { PhienNhanVien } from "@/lib/nhan-vien/auth";
import { KhungCa, Quay } from "../lich-su/KhungCa";
import { DoanhThuMan } from "./DoanhThu";
import { CaiDatMan } from "./CaiDat";
import { CaTreMan } from "./CaTre";
import { DoiChieuPosMan } from "./DoiChieuPos";

const TAB = [
  { khoa: "doanh-thu", nhan: "Doanh thu" },
  { khoa: "doi-chieu-pos", nhan: "Đối chiếu POS" },
  { khoa: "cai-dat", nhan: "Cài đặt" },
  { khoa: "ca-tre", nhan: "Ca trễ" },
] as const;
type KhoaTab = (typeof TAB)[number]["khoa"];

function ManQuanLy({ phien }: { phien: PhienNhanVien }) {
  const router = useRouter();
  const pathname = usePathname();
  const thamSo = useSearchParams();
  const tabUrl = thamSo.get("tab");
  const tab: KhoaTab = TAB.some((t) => t.khoa === tabUrl) ? (tabUrl as KhoaTab) : "doanh-thu";
  const laQuanTri = phien.vaiTro === "quan_tri";

  // Staff vào URL: chuyển về Hôm nay (server vẫn chặn mọi action)
  useEffect(() => {
    if (!laQuanTri) router.replace("/nhan-vien/ca");
  }, [laQuanTri, router]);
  if (!laQuanTri) return <Quay />;

  const khongQuyen = () => router.replace("/nhan-vien/ca");

  return (
    <div className="flex flex-col gap-4 min-w-0">
      <nav aria-label="Mục quản lý" className="flex flex-wrap gap-2 px-1">
        {TAB.map((t) => (
          <Link
            key={t.khoa}
            href={`${pathname}?tab=${t.khoa}`}
            aria-current={t.khoa === tab ? "page" : undefined}
            className={`min-h-[44px] px-4 rounded-full flex items-center text-[14px] font-semibold border ${
              t.khoa === tab ? "bg-den text-trang border-den" : "bg-trang text-den border-vien hover:bg-kem"
            }`}
          >
            {t.nhan}
          </Link>
        ))}
        <Link
          href="/nhan-vien/ca/lich-su"
          className="min-h-[44px] px-4 rounded-full flex items-center text-[14px] font-semibold border bg-trang text-den border-vien hover:bg-kem"
        >
          Lịch sử
        </Link>
      </nav>
      {tab === "doanh-thu" && <DoanhThuMan onKhongQuyen={khongQuyen} />}
      {tab === "doi-chieu-pos" && <DoiChieuPosMan onKhongQuyen={khongQuyen} />}
      {tab === "cai-dat" && <CaiDatMan onKhongQuyen={khongQuyen} />}
      {tab === "ca-tre" && <CaTreMan onKhongQuyen={khongQuyen} />}
    </div>
  );
}

export function QuanLyClient() {
  return <KhungCa tieuDe="Quản lý" mucDuoi="quan-ly">{(phien) => <ManQuanLy phien={phien} />}</KhungCa>;
}
