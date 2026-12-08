import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { CaClient } from "./CaClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ca làm việc · VIVE",
  robots: { index: false, follow: false },
};

export default function TrangCa() {
  return (
    <AppShell>
      <div className="w-full px-2 md:px-6 py-4">
        <Suspense fallback={null}>
          <CaClient />
        </Suspense>
      </div>
    </AppShell>
  );
}
