import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { layKhoCa } from "@/lib/ca/kho-ca";
import { dongPhieuQuaHan, guiNhacDongCa } from "@/lib/ca/chay-tu-dong";

/** BOD 12/12: 21:15 nhắc đóng ca qua email, 22:00 tự đóng phiếu nháp. Cloud Scheduler gọi mỗi 15 phút. */
function xacThucCron(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret) {
    if (process.env.NODE_ENV === "production") return false;
    return true;
  }
  const nhan = Buffer.from(auth ?? "");
  const dung = Buffer.from(`Bearer ${secret}`);
  return nhan.length === dung.length && timingSafeEqual(nhan, dung);
}

export async function GET(request: NextRequest) {
  if (!xacThucCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const kho = layKhoCa();
    const daDong = await dongPhieuQuaHan(kho);
    const nhac = await guiNhacDongCa(kho);
    console.log(`[CRON] dong-ca ${new Date().toISOString()}: đóng ${daDong} phiếu, nhắc ${nhac.gui} người, lỗi ${nhac.loi}`);
    return NextResponse.json({ ok: true, route: "dong-ca", da_dong: daDong, da_nhac: nhac.gui, loi_nhac: nhac.loi });
  } catch (error) {
    console.error("[CRON] Lỗi dong-ca:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  return GET(request);
}
