import { NextRequest, NextResponse } from "next/server";
import { actionLuuNhap } from "@/app/nhan-vien/ca/actions";
import type { GoiNhap } from "@/lib/ca/nhap-may";

/**
 * BOD 13/12: máy nhân viên gửi nháp phiếu ca (ngừng tay 10 giây, ẩn / đóng trang, mở lại app).
 * Là đường fetch thường để dùng được `keepalive` khi trang sắp đóng (Server Action không làm được).
 * Xác thực bằng token phiên trong thân như mọi action của app Ca; xử lý ở `actionLuuNhap`.
 */
const THAN_TOI_DA = 60_000;

export async function POST(request: NextRequest) {
  const raw = await request.text().catch(() => "");
  if (!raw || raw.length > THAN_TOI_DA) {
    return NextResponse.json({ ok: false, ma: "khong_hop_le", loi: "Nháp không hợp lệ" }, { status: 400 });
  }
  let than: { token?: unknown; phieuId?: unknown; goi?: unknown };
  try {
    than = JSON.parse(raw) as typeof than;
  } catch {
    return NextResponse.json({ ok: false, ma: "khong_hop_le", loi: "Nháp không hợp lệ" }, { status: 400 });
  }
  const kq = await actionLuuNhap(
    typeof than.token === "string" ? than.token : null,
    typeof than.phieuId === "string" ? than.phieuId : "",
    than.goi as GoiNhap,
  );
  const status = kq.ok ? 200 : kq.ma === "chua_dang_nhap" ? 401 : kq.ma === "khong_quyen" ? 403 : kq.ma === "loi_kho" ? 500 : 400;
  return NextResponse.json(kq, { status, headers: { "cache-control": "no-store" } });
}
