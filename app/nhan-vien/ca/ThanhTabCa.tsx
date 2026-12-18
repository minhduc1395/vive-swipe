"use client";

import Link from "next/link";

export type TabCaChinh =
  | "hom-nay"
  | "thong-bao"
  | "ton-hang"
  | "lich-truc"
  | "so-tay";

interface Props {
  dangChon: TabCaChinh;
  laQuanTri: boolean;
  onChonTab: (tab: TabCaChinh) => void;
}

export function ThanhTabCa({
  dangChon,
  laQuanTri,
  onChonTab,
}: Props) {
  const lopDesktop = (chon: boolean) =>
    `min-h-[44px] px-4 rounded-full text-[14px] font-semibold whitespace-nowrap inline-flex items-center gap-2 transition-colors cursor-pointer ${
      chon
        ? "bg-hong text-den border border-moc"
        : "bg-kem text-den border border-vien hover:bg-hong/30"
    }`;

  return (
    <>
      {/* Máy tính & máy tính bảng (>= 768px): thanh tab ngang. Điện thoại dùng ThanhDuoiNhanVien (BOD 18/12). */}
      <nav
        aria-label="Điều hướng Ca làm việc"
        className="hidden md:flex items-center gap-2 overflow-x-auto pb-1"
      >
        <button
          type="button"
          onClick={() => onChonTab("hom-nay")}
          aria-current={dangChon === "hom-nay" ? "page" : undefined}
          className={lopDesktop(dangChon === "hom-nay")}
        >
          Ca trực
        </button>
        <button
          type="button"
          onClick={() => onChonTab("ton-hang")}
          aria-current={dangChon === "ton-hang" ? "page" : undefined}
          className={lopDesktop(dangChon === "ton-hang")}
        >
          Tồn hàng
        </button>
        <button
          type="button"
          onClick={() => onChonTab("lich-truc")}
          aria-current={dangChon === "lich-truc" ? "page" : undefined}
          className={lopDesktop(dangChon === "lich-truc")}
        >
          Lịch trực
        </button>
        <Link href="/nhan-vien/ca/lich-su" className={lopDesktop(false)}>
          Lịch sử
        </Link>
        <button
          type="button"
          onClick={() => onChonTab("so-tay")}
          aria-current={dangChon === "so-tay" ? "page" : undefined}
          className={lopDesktop(dangChon === "so-tay")}
        >
          Sổ tay
        </button>
        {laQuanTri && (
          <Link href="/nhan-vien/ca/quan-ly" className={lopDesktop(false)}>
            Quản lý
          </Link>
        )}
      </nav>

    </>
  );
}
