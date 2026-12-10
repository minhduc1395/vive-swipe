import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CHO_QUEN_MAT_KHAU } from "@/lib/nhan-vien/auth";
import { AppShell } from "@/components/AppShell";
import { DatLaiMatKhau } from "./DatLaiMatKhau";

export const metadata: Metadata = {
  title: "Đặt lại mật khẩu · VIVE",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function TrangDatLaiMatKhau() {
  // W084: công tắc quên mật khẩu tắt thì trang này trả 404
  if (!CHO_QUEN_MAT_KHAU) notFound();
  return (
    <AppShell>
      <div className="w-full px-2 md:px-6 py-4">
        <DatLaiMatKhau />
      </div>
    </AppShell>
  );
}
