import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";
import { KhuyenMaiClient } from "./KhuyenMaiClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Khuyến mãi · VIVE",
  robots: { index: false, follow: false },
};

export default function TrangKhuyenMai() {
  return (
    <AppShell>
      <div className="w-full px-2 md:px-6 py-4">
        <KhuyenMaiClient />
      </div>
    </AppShell>
  );
}
