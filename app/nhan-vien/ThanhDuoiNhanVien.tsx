"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { dangXuatNhanVienLocal } from "@/lib/nhan-vien/auth";
import { NutDoiMatKhau } from "./DoiMatKhau";

/**
 * Thanh điều hướng dưới của khu nhân viên trên điện thoại (< 768px), BOD 18/12:
 * gộp tab trên cùng (Thông báo, Khuyến mãi, Ca) với tab con của Ca vào một thanh cố định ở đáy màn hình,
 * dùng chung mọi trang /nhan-vien/*. 6 ô để ít mục bị giấu nhất; phần còn lại (Lịch trực, Sổ tay,
 * Quản lý, Giữ hàng, tài khoản) nằm trong "Thêm".
 */
export type MucDuoiNhanVien =
  | "thong-bao"
  | "khuyen-mai"
  | "hom-nay"
  | "ton-hang"
  | "lich-su"
  | "lich-truc"
  | "so-tay"
  | "quan-ly"
  | "giu-hang";

type LoaiIcon = "thong-bao" | "khuyen-mai" | "hom-nay" | "ton-hang" | "lich-su" | "them";

function Icon({ loai }: { loai: LoaiIcon }) {
  const p = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (loai) {
    case "thong-bao":
      return (
        <svg {...p}>
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
      );
    case "khuyen-mai":
      return (
        <svg {...p}>
          <path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z" />
          <circle cx="7.5" cy="7.5" r="1.2" fill="currentColor" />
        </svg>
      );
    case "hom-nay":
      return (
        <svg {...p}>
          <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
        </svg>
      );
    case "ton-hang":
      return (
        <svg {...p}>
          <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
          <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
        </svg>
      );
    case "lich-su":
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    default:
      return (
        <svg {...p}>
          <circle cx="5" cy="12" r="1.5" fill="currentColor" />
          <circle cx="12" cy="12" r="1.5" fill="currentColor" />
          <circle cx="19" cy="12" r="1.5" fill="currentColor" />
        </svg>
      );
  }
}

const O_CHINH: { muc: MucDuoiNhanVien; nhan: string; href: string; icon: LoaiIcon }[] = [
  { muc: "thong-bao", nhan: "Thông báo", href: "/nhan-vien/ca?tab=thong-bao", icon: "thong-bao" },
  { muc: "khuyen-mai", nhan: "Khuyến mãi", href: "/nhan-vien/khuyen-mai", icon: "khuyen-mai" },
  { muc: "hom-nay", nhan: "Ca trực", href: "/nhan-vien/ca", icon: "hom-nay" },
  { muc: "ton-hang", nhan: "Tồn hàng", href: "/nhan-vien/ca?tab=ton-hang", icon: "ton-hang" },
  { muc: "lich-su", nhan: "Lịch sử", href: "/nhan-vien/ca/lich-su", icon: "lich-su" },
];

const LOP_O =
  "relative min-w-0 min-h-[56px] flex flex-col items-center justify-center gap-0.5 px-0 text-[10.5px] min-[400px]:text-[11px] tracking-[-0.01em] font-semibold leading-tight whitespace-nowrap cursor-pointer";

const LOP_MUC_THEM =
  "min-h-[48px] px-4 rounded-[14px] bg-kem border border-vien flex items-center text-left text-[15px] font-semibold text-den cursor-pointer";

export function ThanhDuoiNhanVien({
  dangChon,
  chuaDoc = 0,
  laQuanTri,
  ten,
}: {
  dangChon: MucDuoiNhanVien;
  chuaDoc?: number;
  laQuanTri: boolean;
  ten: string;
}) {
  const router = useRouter();
  const [moThem, setMoThem] = useState(false);
  const di = (href: string) => {
    setMoThem(false);
    router.push(href);
  };

  useEffect(() => {
    if (!moThem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoThem(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moThem]);

  const trongThem =
    dangChon === "lich-truc" || dangChon === "so-tay" || dangChon === "quan-ly" || dangChon === "giu-hang";

  return (
    <>
      <nav
        aria-label="Khu nhân viên"
        data-thanh-duoi-nhan-vien
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-vien bg-trang/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-6">
          {O_CHINH.map((o) => {
            const chon = o.muc === dangChon;
            return (
              <Link
                key={o.muc}
                href={o.href}
                aria-current={chon ? "page" : undefined}
                className={`${LOP_O} ${chon ? "text-den bg-hong/40" : "text-xam"}`}
              >
                <span className="relative">
                  <Icon loai={o.icon} />
                  {o.muc === "thong-bao" && chuaDoc > 0 && (
                    <span
                      data-cham-chua-doc
                      aria-label={`${chuaDoc} thông báo chưa đọc`}
                      className="absolute -top-1.5 -right-2.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-bat-buoc text-trang text-[10px] font-bold leading-none"
                    >
                      {chuaDoc > 99 ? "99+" : chuaDoc}
                    </span>
                  )}
                </span>
                <span className="max-w-full overflow-hidden">{o.nhan}</span>
              </Link>
            );
          })}
          <button
            type="button"
            aria-expanded={moThem}
            onClick={() => setMoThem((m) => !m)}
            className={`${LOP_O} ${moThem || trongThem ? "text-den bg-hong/40" : "text-xam"}`}
          >
            <Icon loai="them" />
            <span>Thêm</span>
          </button>
        </div>
      </nav>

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
            className="rounded-t-[20px] bg-trang border-t border-vien p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] flex flex-col gap-2 max-h-[85dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-3 pb-1">
              <span className="min-w-0 truncate text-[15px] font-bold text-den">{ten || "Thêm"}</span>
              <button
                type="button"
                onClick={() => setMoThem(false)}
                className="min-h-[44px] px-3 text-[14px] text-xam cursor-pointer shrink-0"
              >
                Đóng
              </button>
            </div>
            <button
              type="button"
              onClick={() => di("/nhan-vien/ca?tab=lich-truc")}
              aria-current={dangChon === "lich-truc" ? "page" : undefined}
              className={LOP_MUC_THEM}
            >
              Lịch trực
            </button>
            <button
              type="button"
              onClick={() => di("/nhan-vien/ca?tab=so-tay")}
              aria-current={dangChon === "so-tay" ? "page" : undefined}
              className={LOP_MUC_THEM}
            >
              Sổ tay
            </button>
            {laQuanTri && (
              <>
                <Link
                  href="/nhan-vien/ca/quan-ly"
                  onClick={() => setMoThem(false)}
                  aria-current={dangChon === "quan-ly" ? "page" : undefined}
                  className={LOP_MUC_THEM}
                >
                  Quản lý
                </Link>
                <Link
                  href="/nhan-vien?xem=giu-hang"
                  onClick={() => setMoThem(false)}
                  aria-current={dangChon === "giu-hang" ? "page" : undefined}
                  className={LOP_MUC_THEM}
                >
                  Giữ hàng
                </Link>
              </>
            )}
            <div className="flex items-center justify-between gap-2 pt-2 mt-1 border-t border-vien">
              <NutDoiMatKhau className="min-h-[48px] px-2 text-[15px] font-medium text-den underline cursor-pointer whitespace-nowrap" />
              <button
                type="button"
                onClick={() => {
                  setMoThem(false);
                  dangXuatNhanVienLocal();
                }}
                className="min-h-[48px] px-4 rounded-[14px] border border-vien text-[15px] font-medium text-loi cursor-pointer whitespace-nowrap"
              >
                Đăng xuất
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
