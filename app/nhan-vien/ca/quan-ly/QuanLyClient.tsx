"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { layTokenNhanVien, type PhienNhanVien } from "@/lib/nhan-vien/auth";
import { KhungCa, Quay } from "../lich-su/KhungCa";
import { DoanhThuMan } from "./DoanhThu";
import { CaiDatMan } from "./CaiDat";
import { CaTreMan } from "./CaTre";
import { DoiChieuPosMan } from "./DoiChieuPos";
import { YeuCauSuaMan } from "./YeuCauSua";
import { actionDsYeuCauSua } from "./actions";

const TAB = [
  { khoa: "doanh-thu", nhan: "Doanh thu" },
  { khoa: "doi-chieu-pos", nhan: "Đối chiếu POS" },
  { khoa: "cai-dat", nhan: "Cài đặt" },
  { khoa: "ca-tre", nhan: "Ca trễ" },
  { khoa: "yeu-cau-sua", nhan: "Yêu cầu sửa" },
] as const;
type KhoaTab = (typeof TAB)[number]["khoa"];

function ManQuanLy({ phien }: { phien: PhienNhanVien }) {
  const router = useRouter();
  const pathname = usePathname();
  const thamSo = useSearchParams();
  const tabUrl = thamSo.get("tab");
  const tab: KhoaTab = TAB.some((t) => t.khoa === tabUrl) ? (tabUrl as KhoaTab) : "doanh-thu";
  const laQuanTri = phien.vaiTro === "quan_tri";
  const [soChoSua, setSoChoSua] = useState(0);

  // Staff vào URL: chuyển về Hôm nay (server vẫn chặn mọi action)
  useEffect(() => {
    if (!laQuanTri) router.replace("/nhan-vien/ca");
  }, [laQuanTri, router]);

  useEffect(() => {
    if (!laQuanTri) return;
    let huy = false;
    (async () => {
      const kq = await actionDsYeuCauSua(await layTokenNhanVien());
      if (!huy && kq.ok) setSoChoSua(kq.data.choDuyet.length);
    })();
    return () => {
      huy = true;
    };
  }, [laQuanTri, tab]);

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
            className={`min-h-[44px] px-4 rounded-full flex items-center gap-1.5 text-[14px] font-semibold border ${
              t.khoa === tab ? "bg-den text-trang border-den" : "bg-trang text-den border-vien hover:bg-kem"
            }`}
          >
            {t.nhan}
            {t.khoa === "yeu-cau-sua" && soChoSua > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none font-bold ${
                  t.khoa === tab ? "bg-trang text-den" : "bg-loi text-trang"
                }`}
                data-testid="badge-ycs-cho"
              >
                {soChoSua}
              </span>
            )}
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
      {tab === "yeu-cau-sua" && (
        <YeuCauSuaMan onKhongQuyen={khongQuyen} onCapNhatDem={setSoChoSua} />
      )}
    </div>
  );
}

export function QuanLyClient() {
  return <KhungCa tieuDe="Quản lý" mucDuoi="quan-ly">{(phien) => <ManQuanLy phien={phien} />}</KhungCa>;
}
