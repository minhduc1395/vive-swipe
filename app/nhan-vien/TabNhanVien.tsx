import Link from "next/link";

const TAB = [
  { khoa: "giu_hang", nhan: "Giữ hàng", href: "/nhan-vien" },
  { khoa: "ca", nhan: "Ca làm việc", href: "/nhan-vien/ca" },
  { khoa: "khuyen_mai", nhan: "Khuyến mãi", href: "/nhan-vien/khuyen-mai" },
] as const;

/** Tab trên cùng của khu nhân viên (WEB-023 J2; Khuyến mãi BOD 12/12). */
export function TabNhanVien({ dangChon }: { dangChon: (typeof TAB)[number]["khoa"] }) {
  return (
    <nav
      aria-label="Khu nhân viên"
      className="w-full max-w-[1280px] mx-auto flex gap-2 px-1 overflow-x-auto"
    >
      {TAB.map((t) => (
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
