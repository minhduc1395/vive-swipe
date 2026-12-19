/**
 * Email báo BOD khi nhân viên gửi yêu cầu sửa phiếu ca sau khi khoá (W097, BOD 19/12).
 * Theo mẫu lib/email/nhac-dong-ca.ts: gửi qua Resend từ EMAIL_FROM; máy dev / chưa có khóa ghi vào kho email dev.
 */
import { themEmailDev } from "./store";
import { thoatHtml } from "./xac-nhan-giu-hang";

export interface ThongTinYeuCauSua {
  to: string;
  tenNhanVien: string;
  /** "dd/MM" */
  ngay: string;
  loaiPhieu: string;
  noiDung: string;
}

function linkQuanLyYeuCau(): string {
  const goc = (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim().replace(/\/+$/, "");
  return `${goc || "https://viveshop.com.vn"}/nhan-vien/ca/quan-ly?tab=yeu-cau-sua`;
}

export function taoEmailYeuCauSua(t: ThongTinYeuCauSua): { subject: string; html: string; text: string } {
  const subject = `[VIVE] Yêu cầu sửa phiếu ca ${t.ngay} – ${t.tenNhanVien}`;
  const link = linkQuanLyYeuCau();
  const text = [
    `Nhân viên ${t.tenNhanVien} vừa gửi yêu cầu sửa phiếu ${t.loaiPhieu} ngày ${t.ngay}.`,
    "",
    "Nội dung:",
    t.noiDung,
    "",
    `Mở tab Quản lý để duyệt: ${link}`,
    "",
    "Đây là email tự động, vui lòng không trả lời.",
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="vi"><head><meta charset="utf-8"><title>${thoatHtml(subject)}</title></head>
<body style="margin:0;padding:24px 12px;background:#F7EEEB;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#2B2B2A;">
  <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border-radius:20px;padding:24px;">
    <p style="margin:0 0 12px;font-size:15px;"><strong>${thoatHtml(t.tenNhanVien)}</strong> vừa gửi yêu cầu sửa phiếu <strong>${thoatHtml(t.loaiPhieu)}</strong> ngày <strong>${thoatHtml(t.ngay)}</strong>.</p>
    <div style="margin:0 0 16px;padding:12px 14px;border-radius:12px;background:#F7F5EF;font-size:15px;white-space:pre-wrap;">${thoatHtml(t.noiDung)}</div>
    <a href="${thoatHtml(link)}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#2B2B2A;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;">Mở tab Yêu cầu sửa</a>
    <p style="margin:16px 0 0;font-size:12px;color:#737373;">Đây là email tự động, vui lòng không trả lời.</p>
  </div>
</body></html>`;
  return { subject, html, text };
}

export async function guiEmailYeuCauSua(t: ThongTinYeuCauSua): Promise<{ ok: boolean; dev?: boolean; error?: string }> {
  const { subject, html, text } = taoEmailYeuCauSua(t);
  const from = process.env.EMAIL_FROM || "VIVE <no-reply@viveshop.com.vn>";
  const apiKey = process.env.RESEND_API_KEY;
  if (process.env.NODE_ENV === "production" && !apiKey) {
    console.error("[Email] Chưa cấu hình RESEND_API_KEY, không gửi được thư yêu cầu sửa ca");
    return { ok: false, error: "chua_cau_hinh" };
  }
  if (process.env.NODE_ENV === "development" || !apiKey) {
    themEmailDev({ to: t.to, from, subject, html, text, loai: "khac" });
    return { ok: true, dev: true };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: t.to, subject, html, text }),
    });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.name : "loi_mang" };
  }
}
