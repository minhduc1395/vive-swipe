/**
 * Tải ảnh app "Ca làm việc" lên Google Drive qua webhook n8n (#205, BOD 09/12: không lưu
 * bucket Supabase). CHỈ dùng ở server. URL và khoá đọc từ bảng `he_thong_cau_hinh`
 * (chỉ service_role); không ghi vào code, không đưa vào log hay câu lỗi.
 */
import { layAdmin, choPhepKhoTam } from "@/lib/supabase/admin";

export class LoiAnhDrive extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LoiAnhDrive";
  }
}

export interface CauHinhAnhDrive {
  url: string;
  khoa: string;
}

export interface AnhDrive {
  id: string;
  link: string;
}

export interface TuyChonTaiAnh {
  /** Truyền sẵn cấu hình (test); `null` = không có cấu hình, giả lập. Bỏ trống thì đọc từ DB. */
  cauHinh?: CauHinhAnhDrive | null;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

export const TIMEOUT_ANH_MS = 30_000;

const CAU_LOI_MANG = "Không tải được ảnh lên Drive, thử lại sau";

/** Đọc cấu hình webhook. Máy dev/e2e (không có service role, được dùng kho tạm) trả null. */
export async function layCauHinhAnhDrive(): Promise<CauHinhAnhDrive | null> {
  const admin = layAdmin();
  if (!admin) {
    if (choPhepKhoTam()) return null;
    throw new LoiAnhDrive("Chưa cấu hình nơi lưu ảnh");
  }
  const { data, error } = await admin
    .from("he_thong_cau_hinh")
    .select("khoa, gia_tri")
    .in("khoa", ["ca_anh_webhook_url", "ca_anh_webhook_khoa"]);
  if (error) throw new LoiAnhDrive("Chưa đọc được cấu hình nơi lưu ảnh");
  const giaTri = new Map<string, string>();
  for (const d of (data ?? []) as Array<{ khoa: string; gia_tri: string }>) giaTri.set(d.khoa, d.gia_tri);
  const url = giaTri.get("ca_anh_webhook_url");
  const khoa = giaTri.get("ca_anh_webhook_khoa");
  if (!url || !khoa) throw new LoiAnhDrive("Chưa cấu hình nơi lưu ảnh");
  return { url, khoa };
}

async function guiMotLan(
  ch: CauHinhAnhDrive,
  ten: string,
  bytes: Uint8Array,
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<AnhDrive> {
  const than = new FormData();
  than.append("ten", ten);
  than.append("anh", new Blob([bytes as BlobPart], { type: "image/jpeg" }), ten);
  const ngat = new AbortController();
  const hen = setTimeout(() => ngat.abort(), timeoutMs);
  try {
    const res = await fetchFn(ch.url, {
      method: "POST",
      headers: { "x-vive-khoa": ch.khoa },
      body: than,
      signal: ngat.signal,
    });
    if (res.status === 401 || res.status === 403)
      throw new LoiAnhDrive("Nơi lưu ảnh từ chối (sai khoá), báo quản lý");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const kq = (await res.json()) as { ok?: boolean; id?: unknown; link?: unknown };
    if (!kq || kq.ok !== true || typeof kq.id !== "string" || !/^[A-Za-z0-9_-]{6,200}$/.test(kq.id))
      throw new Error("Phản hồi không hợp lệ");
    return {
      id: kq.id,
      link:
        typeof kq.link === "string" && kq.link.startsWith("https://")
          ? kq.link
          : `https://drive.google.com/file/d/${kq.id}/view`,
    };
  } finally {
    clearTimeout(hen);
  }
}

/**
 * Tải 1 ảnh JPEG (đã nén ≤ 300 KB) lên Drive. Timeout 30 giây, lỗi mạng / quá giờ thì thử lại 1 lần
 * (sai khoá thì không thử lại). Không có cấu hình ở máy dev/e2e: giả lập, trả id ngẫu nhiên.
 * Lỗi ném `LoiAnhDrive` với câu tiếng Việt, không chứa URL hay khoá.
 */
export async function taiAnhLenDrive(
  ten: string,
  bytes: Uint8Array,
  tuyChon: TuyChonTaiAnh = {},
): Promise<AnhDrive> {
  const ch = tuyChon.cauHinh === undefined ? await layCauHinhAnhDrive() : tuyChon.cauHinh;
  if (!ch) {
    const id = `thu-${crypto.randomUUID()}`;
    return { id, link: `https://drive.google.com/file/d/${id}/view` };
  }
  const fetchFn = tuyChon.fetchFn ?? fetch;
  const timeoutMs = tuyChon.timeoutMs ?? TIMEOUT_ANH_MS;
  let quaGio = false;
  for (let lan = 0; lan < 2; lan++) {
    try {
      return await guiMotLan(ch, ten, bytes, fetchFn, timeoutMs);
    } catch (e) {
      if (e instanceof LoiAnhDrive) throw e;
      quaGio = e instanceof Error && e.name === "AbortError";
    }
  }
  // Không ghi lỗi gốc: có thể chứa URL webhook
  console.error("[Ca] Tải ảnh lên Drive không được:", quaGio ? "quá giờ" : "lỗi mạng / máy chủ");
  throw new LoiAnhDrive(quaGio ? "Tải ảnh lên Drive quá lâu, thử lại sau" : CAU_LOI_MANG);
}
