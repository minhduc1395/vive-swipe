import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";
import { DatLaiMatKhau } from "./DatLaiMatKhau";

export const metadata: Metadata = {
  title: "Đặt lại mật khẩu · VIVE",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function TrangDatLaiMatKhau() {
  return (
    <AppShell>
      <div className="w-full px-2 md:px-6 py-4">
        <DatLaiMatKhau />
      </div>
    </AppShell>
  );
}
