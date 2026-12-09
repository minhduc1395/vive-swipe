import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { QuanLyClient } from "./QuanLyClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Quản lý ca · VIVE",
  robots: { index: false, follow: false },
};

export default function TrangQuanLyCa() {
  return (
    <AppShell>
      <div className="w-full px-2 md:px-6 py-4">
        <Suspense fallback={null}>
          <QuanLyClient />
        </Suspense>
      </div>
    </AppShell>
  );
}
