/**
 * Email nhắc đóng ca lúc 21:15 (BOD 12/12). Gửi qua Resend từ địa chỉ tự động (EMAIL_FROM),
 * không đi qua hộp thư của ai. Máy dev / chưa có khóa: ghi vào kho email dev (/dev/email).
 */
import { themEmailDev } from "./store";
import { thoatHtml } from "./xac-nhan-giu-hang";

export interface ThongTinNhacDongCa {
  to: string;
  ten: string;
  /** "dd/MM" */
  ngay: string;
  viec: string[];
  /** Mail thử (quản trị bấm ở Quản lý): tiêu đề thêm "[THỬ]". */
  thu?: boolean;
}

function linkApp(): string {
  const goc = (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim().replace(/\/+$/, "");
  return `${goc || "https://viveshop.com.vn"}/nhan-vien/ca`;
}

export function taoEmailNhacDongCa(t: ThongTinNhacDongCa): { subject: string; html: string; text: string } {
  const subject = `${t.thu ? "[THỬ] " : ""}[VIVE] Nhắc đóng ca ${t.ngay}`;
  const link = linkApp();
  const text = [
    `Chào ${t.ten},`,
    "",
    `Quầy đã đóng lúc 21:00. Ca hôm nay (${t.ngay}) còn:`,
    ...t.viec.map((v) => `- ${v}`),
    "",
    `Vào app hoàn tất trước 22:00: ${link}`,
    "22:00 hệ thống tự đóng phiếu với số đã lưu.",
    "",
    "Đây là email tự động, vui lòng không trả lời.",
  ].join("\n");
  const html = `<!DOCTYPE html>
<html lang="vi"><head><meta charset="utf-8"><title>${thoatHtml(subject)}</title></head>
<body style="margin:0;padding:24px 12px;background:#F7EEEB;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#2B2B2A;">
  <div style="max-width:480px;margin:0 auto;background:#FFFFFF;border-radius:20px;padding:24px;">
    <p style="margin:0 0 12px;font-size:15px;">Chào ${thoatHtml(t.ten)},</p>
    <p style="margin:0 0 8px;font-size:15px;">Quầy đã đóng lúc 21:00. Ca hôm nay (${thoatHtml(t.ngay)}) còn:</p>
    <ul style="margin:0 0 16px;padding-left:20px;font-size:15px;">
      ${t.viec.map((v) => `<li style="margin:4px 0;font-weight:600;">${thoatHtml(v)}</li>`).join("")}
    </ul>
    <a href="${thoatHtml(link)}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#2B2B2A;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;">Mở app, hoàn tất trước 22:00</a>
    <p style="margin:16px 0 0;font-size:13px;color:#737373;">22:00 hệ thống tự đóng phiếu với số đã lưu.</p>
    <p style="margin:16px 0 0;font-size:12px;color:#737373;">Đây là email tự động, vui lòng không trả lời.</p>
  </div>
</body></html>`;
  return { subject, html, text };
}

export async function guiEmailNhacDongCa(t: ThongTinNhacDongCa): Promise<{ ok: boolean; dev?: boolean; error?: string }> {
  const { subject, html, text } = taoEmailNhacDongCa(t);
  const from = process.env.EMAIL_FROM || "VIVE <no-reply@viveshop.com.vn>";
  const apiKey = process.env.RESEND_API_KEY;
  if (process.env.NODE_ENV === "production" && !apiKey) {
    console.error("[Email] Chưa cấu hình RESEND_API_KEY, không gửi được thư nhắc đóng ca");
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
    if (!res.ok) return { ok: false, error: JSON.stringify(await res.json().catch(() => ({}))) };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}
