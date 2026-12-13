import { DuLieuProvider } from "@/lib/du-lieu-context";
import { KhungGiangSinh } from "@/app/nhan-vien/_giang-sinh/KhungGiangSinh";

export default function DuLieuLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DuLieuProvider>
      {/* Trang trí mùa lễ, tự tắt theo ngày (app/nhan-vien/_giang-sinh/mua-le.ts) */}
      <KhungGiangSinh>{children}</KhungGiangSinh>
    </DuLieuProvider>
  );
}
