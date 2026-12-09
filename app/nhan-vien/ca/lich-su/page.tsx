import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { LichSuClient } from "./LichSuClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Lịch sử ca · VIVE",
  robots: { index: false, follow: false },
};

export default function TrangLichSuCa() {
  return (
    <AppShell>
      <div className="w-full px-2 md:px-6 py-4">
        <Suspense fallback={null}>
          <LichSuClient />
        </Suspense>
      </div>
    </AppShell>
  );
}
