"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export type TabCaChinh =
  | "hom-nay"
  | "thong-bao"
  | "ton-hang"
  | "lich-truc"
  | "so-tay";

interface Props {
  dangChon: TabCaChinh;
  chuaDoc: number;
  laQuanTri: boolean;
  onChonTab: (tab: TabCaChinh) => void;
  onDangXuat: () => void;
}

function ChamChuaDoc({ so }: { so: number }) {
  if (so <= 0) return null;
  return (
    <span
      aria-label={`${so} thông báo chưa đọc`}
      className="inline-flex items-center justify-center min-w-[20px] h-[20px] px-1.5 rounded-full bg-bat-buoc text-trang text-[11px] font-bold leading-none"
    >
      {so > 99 ? "99+" : so}
    </span>
  );
}

function IconTab({ loai }: { loai: "hom-nay" | "thong-bao" | "ton-hang" | "lich-su" | "them" }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (loai === "hom-nay") {
    return (
      <svg {...common}>
        <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
      </svg>
    );
  }
  if (loai === "thong-bao") {
    return (
      <svg {...common}>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>
    );
  }
  if (loai === "ton-hang") {
    return (
      <svg {...common}>
        <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
        <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
      </svg>
    );
  }
  if (loai === "lich-su") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="5" cy="12" r="1.5" fill="currentColor" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
      <circle cx="19" cy="12" r="1.5" fill="currentColor" />
    </svg>
  );
}

export function ThanhTabCa({
  dangChon,
  chuaDoc,
  laQuanTri,
  onChonTab,
  onDangXuat,
}: Props) {
  const [moThem, setMoThem] = useState(false);

  useEffect(() => {
    if (!moThem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoThem(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moThem]);

  const lopDesktop = (chon: boolean) =>
    `min-h-[44px] px-4 rounded-full text-[14px] font-semibold whitespace-nowrap inline-flex items-center gap-2 transition-colors cursor-pointer ${
      chon
        ? "bg-hong text-den border border-moc"
        : "bg-kem text-den border border-vien hover:bg-hong/30"
    }`;

  return (
    <>
      {/* Máy tính & máy tính bảng (>= 768px): thanh tab ngang */}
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
          Hôm nay
        </button>
        <button
          type="button"
          onClick={() => onChonTab("thong-bao")}
          aria-current={dangChon === "thong-bao" ? "page" : undefined}
          className={lopDesktop(dangChon === "thong-bao")}
        >
          <span>Thông báo</span>
          <ChamChuaDoc so={chuaDoc} />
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

      {/* Điện thoại (< 768px): thanh dưới cố định 5 ô */}
      <nav
        aria-label="Thanh dưới Ca làm việc"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-vien bg-trang/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5">
          <button
            type="button"
            onClick={() => {
              setMoThem(false);
              onChonTab("hom-nay");
            }}
            aria-current={dangChon === "hom-nay" ? "page" : undefined}
            className={`min-h-[52px] flex flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold cursor-pointer ${
              dangChon === "hom-nay" ? "text-den bg-hong/40" : "text-xam"
            }`}
          >
            <IconTab loai="hom-nay" />
            <span>Hôm nay</span>
          </button>

          <button
            type="button"
            aria-label={chuaDoc > 0 ? `Thông báo (${chuaDoc} chưa đọc)` : "Thông báo"}
            onClick={() => {
              setMoThem(false);
              onChonTab("thong-bao");
            }}
            aria-current={dangChon === "thong-bao" ? "page" : undefined}
            className={`relative min-h-[52px] flex flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold cursor-pointer ${
              dangChon === "thong-bao" ? "text-den bg-hong/40" : "text-xam"
            }`}
          >
            <div className="relative">
              <IconTab loai="thong-bao" />
              {chuaDoc > 0 && (
                <span className="absolute -top-1.5 -right-2.5 inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-bat-buoc text-trang text-[10px] font-bold leading-none">
                  {chuaDoc > 9 ? "9+" : chuaDoc}
                </span>
              )}
            </div>
            <span>Thông báo</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMoThem(false);
              onChonTab("ton-hang");
            }}
            aria-current={dangChon === "ton-hang" ? "page" : undefined}
            className={`min-h-[52px] flex flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold cursor-pointer ${
              dangChon === "ton-hang" ? "text-den bg-hong/40" : "text-xam"
            }`}
          >
            <IconTab loai="ton-hang" />
            <span>Tồn hàng</span>
          </button>

          <Link
            href="/nhan-vien/ca/lich-su"
            className="min-h-[52px] flex flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold text-xam"
          >
            <IconTab loai="lich-su" />
            <span>Lịch sử</span>
          </Link>

          <button
            type="button"
            aria-expanded={moThem}
            onClick={() => setMoThem((m) => !m)}
            className={`min-h-[52px] flex flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold cursor-pointer ${
              moThem || dangChon === "lich-truc" || dangChon === "so-tay"
                ? "text-den bg-hong/40"
                : "text-xam"
            }`}
          >
            <IconTab loai="them" />
            <span>Thêm</span>
          </button>
        </div>
      </nav>

      {/* Tấm trượt từ dưới cho nút "Thêm" trên điện thoại */}
      {moThem && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end">
          <button
            type="button"
            aria-label="Đóng menu thêm"
            onClick={() => setMoThem(false)}
            className="flex-1 bg-den/40 cursor-pointer"
          />
          <div
            role="dialog"
            aria-label="Menu thêm Ca làm việc"
            className="rounded-t-[20px] bg-trang border-t border-vien p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] flex flex-col gap-2"
          >
            <div className="flex items-center justify-between pb-1">
              <span className="text-[15px] font-bold text-den">Thêm</span>
              <button
                type="button"
                onClick={() => setMoThem(false)}
                className="min-h-[44px] px-3 text-[14px] text-xam cursor-pointer"
              >
                Đóng
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setMoThem(false);
                onChonTab("lich-truc");
              }}
              className="min-h-[48px] px-4 rounded-[14px] bg-kem border border-vien text-left text-[15px] font-semibold text-den cursor-pointer"
            >
              Lịch trực
            </button>
            <button
              type="button"
              onClick={() => {
                setMoThem(false);
                onChonTab("so-tay");
              }}
              className="min-h-[48px] px-4 rounded-[14px] bg-kem border border-vien text-left text-[15px] font-semibold text-den cursor-pointer"
            >
              Sổ tay
            </button>
            {laQuanTri && (
              <Link
                href="/nhan-vien/ca/quan-ly"
                onClick={() => setMoThem(false)}
                className="min-h-[48px] px-4 rounded-[14px] bg-kem border border-vien flex items-center text-[15px] font-semibold text-den"
              >
                Quản lý
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                setMoThem(false);
                onDangXuat();
              }}
              className="min-h-[48px] px-4 rounded-[14px] border border-vien text-left text-[15px] font-medium text-loi cursor-pointer"
            >
              Đăng xuất
            </button>
          </div>
        </div>
      )}
    </>
  );
}
