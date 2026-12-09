import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CHO_TU_DOI_MAT_KHAU } from "@/lib/nhan-vien/auth";
import { AppShell } from "@/components/AppShell";
import { DatLaiMatKhau } from "./DatLaiMatKhau";

export const metadata: Metadata = {
  title: "Đặt lại mật khẩu · VIVE",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function TrangDatLaiMatKhau() {
  // #211: công tắc tắt thì trang này không tồn tại
  if (!CHO_TU_DOI_MAT_KHAU) notFound();
  return (
    <AppShell>
      <div className="w-full px-2 md:px-6 py-4">
        <DatLaiMatKhau />
      </div>
    </AppShell>
  );
}
