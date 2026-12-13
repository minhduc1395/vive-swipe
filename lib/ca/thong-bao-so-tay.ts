import { chuanHoaTimKiem } from "@/lib/dinh-dang";

export type LoaiThongBao = "su_kien" | "khuyen_mai" | "chung";

export const LOAI_THONG_BAO: readonly LoaiThongBao[] = [
  "su_kien",
  "khuyen_mai",
  "chung",
] as const;

export const NHAN_LOAI_THONG_BAO: Record<LoaiThongBao, string> = {
  su_kien: "Sự kiện",
  khuyen_mai: "Khuyến mãi",
  chung: "Chung",
};

export interface CaThongBao {
  id: number;
  tieu_de: string;
  noi_dung: string;
  loai: LoaiThongBao;
  ghim: boolean;
  hien_tu: string | null;
  hien_den: string | null;
  dang_dung: boolean;
  tao_boi: string;
  tao_luc: string;
  cap_nhat_luc: string;
  /** Thời gian đăng (ISO). Chỉ hiện với nhân viên khi đã tới giờ này. */
  dang_luc: string;
  /** Nhãn quản trị chọn: moi (Mới, tự hết sau SO_NGAY_MOI ngày) | quan_trong | null. */
  nhan?: NhanThongBao | null;
  /** Tên người đăng (đọc kèm từ nhan_vien, không có trong bảng). */
  nguoi_dang_ten?: string | null;
}

export type NhanThongBao = "moi" | "quan_trong";

export const NHAN_THONG_BAO: Record<NhanThongBao, string> = {
  moi: "Mới",
  quan_trong: "Quan trọng",
};

/** Nhãn "Mới" chỉ hiện trong số ngày này kể từ giờ đăng. */
export const SO_NGAY_MOI = 3;

export function laNhanThongBao(v: unknown): v is NhanThongBao {
  return v === "moi" || v === "quan_trong";
}

/** Nhãn đang hiện của một thông báo ("Mới" quá SO_NGAY_MOI ngày thì thôi hiện). */
export function nhanDangHien(
  tb: Pick<CaThongBao, "nhan" | "dang_luc">,
  bayGio: number,
): NhanThongBao | null {
  if (tb.nhan === "quan_trong") return "quan_trong";
  if (tb.nhan !== "moi") return null;
  const t = Date.parse(tb.dang_luc);
  if (Number.isNaN(t)) return "moi";
  return bayGio - t <= SO_NGAY_MOI * 86_400_000 ? "moi" : null;
}

export interface CaThongBaoDaDoc {
  thong_bao_id: number;
  nhan_vien_id: string;
  luc: string;
}

export interface CaSoTay {
  id: number;
  nhom: string;
  tieu_de: string;
  noi_dung: string;
  thu_tu: number;
  dang_dung: boolean;
  cap_nhat_boi: string | null;
  cap_nhat_luc: string;
}

// ===================== Kiểm dữ liệu quản trị gửi lên (bảo mật 13/12) =====================

export const TIEU_DE_TB_ST_TOI_DA = 300;
/** Thông báo viết bằng Markdown, có thể dài. */
export const NOI_DUNG_THONG_BAO_TOI_DA = 20_000;
/** Mục sổ tay là bài hướng dẫn, cho dài hơn thông báo. */
export const NOI_DUNG_SO_TAY_TOI_DA = 50_000;
export const NHOM_SO_TAY_TOI_DA = 100;
export const THU_TU_SO_TAY_TOI_DA = 1_000_000;

export type KetQuaKiemTbSt<T> = { ok: true; giaTri: T } | { ok: false; loi: string };

export interface ThongBaoNhap {
  id?: number;
  tieu_de: string;
  noi_dung: string;
  loai: LoaiThongBao;
  ghim: boolean;
  hien_tu: string | null;
  hien_den: string | null;
  /** Giờ đăng ISO; chỉ có khi máy khách gửi giờ đăng (bỏ trống: bài mới đăng ngay, bài cũ giữ nguyên). */
  dang_luc?: string;
  /** Nhãn: chỉ có khi máy khách gửi (null = bỏ nhãn; không gửi = giữ nguyên). */
  nhan?: NhanThongBao | null;
  dang_dung: boolean;
}

export interface SoTayNhap {
  id?: number;
  nhom: string;
  tieu_de: string;
  noi_dung: string;
  thu_tu?: number;
  dang_dung: boolean;
}

const saiTbSt = (loi: string): { ok: false; loi: string } => ({ ok: false, loi });

/** Id bản ghi (bigint identity): số nguyên dương an toàn. */
export function laIdTbSt(x: unknown): x is number {
  return typeof x === "number" && Number.isSafeInteger(x) && x > 0;
}

function laDoiTuongTbSt(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

/** Ngày "YYYY-MM-DD" có thật (không nhập lịch-truc để file này không phụ thuộc thêm). */
function laNgayTbSt(x: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(x)) return false;
  const d = new Date(`${x}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === x;
}

/** Ngày hiện từ / đến: rỗng, null, bỏ trống → null; còn lại phải là "YYYY-MM-DD". */
function docNgayTbSt(x: unknown): string | null | undefined {
  if (x === null || x === undefined) return null;
  if (typeof x !== "string" || x.length > 10) return undefined;
  const t = x.trim();
  if (!t) return null;
  return laNgayTbSt(t) ? t : undefined;
}

/** Kiểm dữ liệu lưu thông báo: kiểu, độ dài, loại, ngày. Trả bản đã chuẩn hoá. */
export function kiemThongBaoNhap(x: unknown): KetQuaKiemTbSt<ThongBaoNhap> {
  if (!laDoiTuongTbSt(x)) return saiTbSt("Dữ liệu thông báo không hợp lệ.");
  if (x.id !== undefined && !laIdTbSt(x.id)) return saiTbSt("Mã thông báo không hợp lệ.");
  if (typeof x.tieu_de !== "string" || typeof x.noi_dung !== "string")
    return saiTbSt("Dữ liệu thông báo không hợp lệ.");
  const tieuDe = x.tieu_de.trim();
  if (!tieuDe) return saiTbSt("Thiếu tiêu đề thông báo.");
  if (tieuDe.length > TIEU_DE_TB_ST_TOI_DA)
    return saiTbSt(`Tiêu đề quá dài (tối đa ${TIEU_DE_TB_ST_TOI_DA} ký tự).`);
  if (x.noi_dung.length > NOI_DUNG_THONG_BAO_TOI_DA)
    return saiTbSt(`Nội dung quá dài (tối đa ${NOI_DUNG_THONG_BAO_TOI_DA} ký tự).`);
  if (typeof x.loai !== "string" || !LOAI_THONG_BAO.includes(x.loai as LoaiThongBao))
    return saiTbSt("Loại thông báo không hợp lệ.");
  if (typeof x.ghim !== "boolean" || typeof x.dang_dung !== "boolean")
    return saiTbSt("Dữ liệu thông báo không hợp lệ.");
  const hienTu = docNgayTbSt(x.hien_tu);
  const hienDen = docNgayTbSt(x.hien_den);
  if (hienTu === undefined || hienDen === undefined) return saiTbSt("Ngày hiển thị không hợp lệ.");
  if (hienTu && hienDen && hienDen < hienTu)
    return saiTbSt("Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.");
  let dangLuc: string | undefined;
  if (x.dang_luc !== undefined && x.dang_luc !== null) {
    if (typeof x.dang_luc !== "string" || x.dang_luc.length > 40)
      return saiTbSt("Thời gian đăng không hợp lệ.");
    const t = x.dang_luc.trim();
    if (t) {
      const ms = Date.parse(t);
      if (Number.isNaN(ms)) return saiTbSt("Thời gian đăng không hợp lệ.");
      dangLuc = new Date(ms).toISOString();
    }
  }
  if (x.nhan !== undefined && x.nhan !== null && !laNhanThongBao(x.nhan))
    return saiTbSt("Nhãn thông báo không hợp lệ.");
  return {
    ok: true,
    giaTri: {
      ...(x.id !== undefined && { id: x.id as number }),
      ...(dangLuc !== undefined && { dang_luc: dangLuc }),
      ...(x.nhan !== undefined && { nhan: x.nhan as NhanThongBao | null }),
      tieu_de: tieuDe,
      noi_dung: x.noi_dung,
      loai: x.loai as LoaiThongBao,
      ghim: x.ghim,
      hien_tu: hienTu,
      hien_den: hienDen,
      dang_dung: x.dang_dung,
    },
  };
}

/** Kiểm dữ liệu lưu mục sổ tay: kiểu, độ dài, thứ tự. Nhóm trống → "Chung". */
export function kiemSoTayNhap(x: unknown): KetQuaKiemTbSt<SoTayNhap> {
  if (!laDoiTuongTbSt(x)) return saiTbSt("Dữ liệu sổ tay không hợp lệ.");
  if (x.id !== undefined && !laIdTbSt(x.id)) return saiTbSt("Mã mục sổ tay không hợp lệ.");
  if (typeof x.tieu_de !== "string" || typeof x.noi_dung !== "string" || typeof x.nhom !== "string")
    return saiTbSt("Dữ liệu sổ tay không hợp lệ.");
  const tieuDe = x.tieu_de.trim();
  const nhom = x.nhom.trim() || "Chung";
  if (!tieuDe) return saiTbSt("Thiếu tiêu đề mục sổ tay.");
  if (tieuDe.length > TIEU_DE_TB_ST_TOI_DA)
    return saiTbSt(`Tiêu đề quá dài (tối đa ${TIEU_DE_TB_ST_TOI_DA} ký tự).`);
  if (nhom.length > NHOM_SO_TAY_TOI_DA)
    return saiTbSt(`Tên nhóm quá dài (tối đa ${NHOM_SO_TAY_TOI_DA} ký tự).`);
  if (x.noi_dung.length > NOI_DUNG_SO_TAY_TOI_DA)
    return saiTbSt(`Nội dung quá dài (tối đa ${NOI_DUNG_SO_TAY_TOI_DA} ký tự).`);
  if (
    x.thu_tu !== undefined &&
    (typeof x.thu_tu !== "number" ||
      !Number.isInteger(x.thu_tu) ||
      Math.abs(x.thu_tu) > THU_TU_SO_TAY_TOI_DA)
  )
    return saiTbSt("Thứ tự không hợp lệ.");
  if (typeof x.dang_dung !== "boolean") return saiTbSt("Dữ liệu sổ tay không hợp lệ.");
  return {
    ok: true,
    giaTri: {
      ...(x.id !== undefined && { id: x.id as number }),
      nhom,
      tieu_de: tieuDe,
      noi_dung: x.noi_dung,
      ...(x.thu_tu !== undefined && { thu_tu: x.thu_tu as number }),
      dang_dung: x.dang_dung,
    },
  };
}

export type InlineToken =
  | { loai: "text"; noiDung: string }
  | { loai: "bold"; noiDung: string }
  | { loai: "italic"; noiDung: string }
  | { loai: "strike"; noiDung: string }
  | { loai: "u"; noiDung: string }
  | { loai: "mau"; mau: MauChu; noiDung: string }
  | { loai: "code"; noiDung: string }
  | { loai: "br" }
  | { loai: "link"; chu: string; url: string };

export type CanhCot = "trai" | "giua" | "phai" | null;

/** Màu chữ được phép (bảng màu cố định, không nhận mã màu tuỳ ý). */
export type MauChu = "do" | "cam" | "xanh" | "xanh-duong" | "tim" | "hong" | "xam";

export const MAU_CHU: Record<MauChu, { ten: string; hex: string }> = {
  do: { ten: "Đỏ", hex: "#c62828" },
  cam: { ten: "Cam", hex: "#d84315" },
  xanh: { ten: "Xanh lá", hex: "#2e7d32" },
  "xanh-duong": { ten: "Xanh dương", hex: "#1565c0" },
  tim: { ten: "Tím", hex: "#6a1b9a" },
  hong: { ten: "Hồng", hex: "#ad1457" },
  xam: { ten: "Xám", hex: "#6b6b6b" },
};

export const DS_MAU_CHU = Object.keys(MAU_CHU) as MauChu[];

/** Nhận cả tên không dấu (do) và có dấu (đỏ, xanh dương). */
export function docMauChu(raw: string): MauChu | null {
  const k = chuanHoaTimKiem(raw).replace(/\s+/g, "-");
  if (Object.prototype.hasOwnProperty.call(MAU_CHU, k)) return k as MauChu;
  if (k === "xanh-la") return "xanh";
  return null;
}

/** Số mức lùi vào tối đa (mỗi mức = 2 dấu cách đầu dòng). */
export const THUT_TOI_DA = 4;

function mucThut(rawLine: string): number {
  const m = rawLine.match(/^[ \t]*/);
  const dau = (m?.[0] ?? "").replace(/\t/g, "  ").length;
  return Math.min(THUT_TOI_DA, Math.floor(dau / 2));
}

export type BlockToken =
  | { loai: "h"; cap: 2 | 3; inlines: InlineToken[] }
  | { loai: "p"; inlines: InlineToken[]; thut?: number }
  | { loai: "ul"; muc: InlineToken[][]; thut?: number[] }
  | { loai: "ol"; batDau: number; muc: InlineToken[][]; thut?: number[] }
  | { loai: "quote"; inlines: InlineToken[] }
  | { loai: "hr" }
  | { loai: "code"; noiDung: string }
  | {
      loai: "table";
      dauBang: InlineToken[][];
      canh: CanhCot[];
      dong: InlineToken[][][];
    };

export function laUrlAnToan(raw: string): string | null {
  const s = raw.trim();
  if (!s || /[\u0000-\u001f\u007f\\]/.test(s)) return null;
  if (s.startsWith("/")) return s.startsWith("//") ? null : s;
  if (/^https?:\/\//i.test(s)) {
    try {
      const u = new URL(s);
      if ((u.protocol === "https:" || u.protocol === "http:") && u.hostname) {
        return u.toString();
      }
    } catch {
      return null;
    }
  }
  return null;
}

const INLINE_RE =
  /(`[^`\n]+`|\*\*[^*\n]+\*\*|~~[^~\n]+~~|\+\+[^+\n]+\+\+|\[[^\]\n]+\]\{[^}\n]{1,16}\}|\*[^*\s][^*\n]*\*|\[[^\]\n]+\]\([^)\s]+\)|https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"])/g;

export function phanTichInline(line: string): InlineToken[] {
  const kq: InlineToken[] = [];
  let last = 0;
  for (const m of line.matchAll(INLINE_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) {
      kq.push({ loai: "text", noiDung: line.slice(last, idx) });
    }
    const raw = m[0];
    if (raw.startsWith("`")) {
      kq.push({ loai: "code", noiDung: raw.slice(1, -1) });
    } else if (raw.startsWith("**") && raw.endsWith("**")) {
      kq.push({ loai: "bold", noiDung: raw.slice(2, -2) });
    } else if (raw.startsWith("~~")) {
      kq.push({ loai: "strike", noiDung: raw.slice(2, -2) });
    } else if (raw.startsWith("++")) {
      kq.push({ loai: "u", noiDung: raw.slice(2, -2) });
    } else if (raw.startsWith("[") && raw.endsWith("}")) {
      const mid = raw.lastIndexOf("]{");
      const chu = raw.slice(1, mid);
      const mau = docMauChu(raw.slice(mid + 2, -1));
      kq.push(mau ? { loai: "mau", mau, noiDung: chu } : { loai: "text", noiDung: chu });
    } else if (raw.startsWith("*") && raw.endsWith("*")) {
      kq.push({ loai: "italic", noiDung: raw.slice(1, -1) });
    } else if (raw.startsWith("[")) {
      const mid = raw.indexOf("](");
      const chu = raw.slice(1, mid);
      const urlRaw = raw.slice(mid + 2, -1);
      const safe = laUrlAnToan(urlRaw);
      if (safe) {
        kq.push({ loai: "link", chu, url: safe });
      } else {
        kq.push({ loai: "text", noiDung: chu });
      }
    } else {
      const safe = laUrlAnToan(raw);
      if (safe) {
        kq.push({ loai: "link", chu: raw, url: safe });
      } else {
        kq.push({ loai: "text", noiDung: raw });
      }
    }
    last = idx + raw.length;
  }
  if (last < line.length) {
    kq.push({ loai: "text", noiDung: line.slice(last) });
  }
  return kq;
}

/** Nhiều dòng liền nhau giữ xuống dòng (như tin nhắn), không gộp thành một dòng. */
function inlineNhieuDong(lines: readonly string[]): InlineToken[] {
  const kq: InlineToken[] = [];
  lines.forEach((l, i) => {
    if (i > 0) kq.push({ loai: "br" });
    kq.push(...phanTichInline(l));
  });
  return kq;
}

function tachO(line: string): string[] {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|")) s = s.slice(0, -1);
  return s.split("|").map((o) => o.trim());
}

const DONG_PHAN_CACH_RE = /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/;

/**
 * Phân tích Markdown (kiểu file .md) thành token có kiểu để render bằng React JSX.
 * Hỗ trợ: # tiêu đề, **đậm**, *nghiêng*, ~~gạch~~, ++gạch chân++, [chữ]{do} màu chữ
 * (bảng màu cố định MAU_CHU), lùi vào bằng 2 dấu cách đầu dòng, `mã`, danh sách - và 1., > trích dẫn,
 * --- kẻ ngang, bảng |, khối ``` mã, liên kết [chữ](url) và url trần.
 * Không bao giờ sinh HTML thô (chống XSS); link chỉ nhận http(s) hoặc đường dẫn nội bộ.
 */
export function phanTichMarkdown(src: string): BlockToken[] {
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  const blocks: BlockToken[] = [];
  let ul: InlineToken[][] = [];
  let ulThut: number[] = [];
  let ol: InlineToken[][] = [];
  let olThut: number[] = [];
  let olBatDau = 1;
  let para: string[] = [];
  let paraThut = 0;
  let quote: string[] = [];

  const flush = () => {
    if (ul.length > 0) {
      blocks.push(
        ulThut.some((t) => t > 0)
          ? { loai: "ul", muc: ul, thut: ulThut }
          : { loai: "ul", muc: ul },
      );
      ul = [];
      ulThut = [];
    }
    if (ol.length > 0) {
      blocks.push(
        olThut.some((t) => t > 0)
          ? { loai: "ol", batDau: olBatDau, muc: ol, thut: olThut }
          : { loai: "ol", batDau: olBatDau, muc: ol },
      );
      ol = [];
      olThut = [];
    }
    if (para.length > 0) {
      blocks.push(
        paraThut > 0
          ? { loai: "p", inlines: inlineNhieuDong(para), thut: paraThut }
          : { loai: "p", inlines: inlineNhieuDong(para) },
      );
      para = [];
      paraThut = 0;
    }
    if (quote.length > 0) {
      blocks.push({ loai: "quote", inlines: inlineNhieuDong(quote) });
      quote = [];
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) {
      flush();
      continue;
    }

    if (line.startsWith("```")) {
      flush();
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        code.push(lines[i]);
        i++;
      }
      blocks.push({ loai: "code", noiDung: code.join("\n") });
      continue;
    }

    const hm = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (hm) {
      flush();
      blocks.push({
        loai: "h",
        cap: hm[1].length <= 2 ? 2 : 3,
        inlines: phanTichInline(hm[2]),
      });
      continue;
    }

    if (/^([-*_])(\s*\1){2,}$/.test(line)) {
      flush();
      blocks.push({ loai: "hr" });
      continue;
    }

    if (line.startsWith("|") && i + 1 < lines.length && DONG_PHAN_CACH_RE.test(lines[i + 1].trim())) {
      flush();
      const dauBang = tachO(line);
      const canh: CanhCot[] = tachO(lines[i + 1]).map((o) => {
        const trai = o.startsWith(":");
        const phai = o.endsWith(":");
        return trai && phai ? "giua" : phai ? "phai" : trai ? "trai" : null;
      });
      const dong: InlineToken[][][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const o = tachO(lines[i]);
        dong.push(dauBang.map((_, j) => phanTichInline(o[j] ?? "")));
        i++;
      }
      i--;
      blocks.push({
        loai: "table",
        dauBang: dauBang.map((o) => phanTichInline(o)),
        canh: dauBang.map((_, j) => canh[j] ?? null),
        dong,
      });
      continue;
    }

    const qm = line.match(/^>\s?(.*)$/);
    if (qm) {
      if (quote.length === 0) flush();
      quote.push(qm[1]);
      continue;
    }
    if (quote.length > 0) flush();

    const lm = line.match(/^[-*+•]\s+(.+)$/);
    if (lm) {
      if (ul.length === 0) flush();
      ul.push(phanTichInline(lm[1]));
      ulThut.push(mucThut(lines[i]));
      continue;
    }

    const om = line.match(/^(\d{1,4})[.)]\s+(.+)$/);
    if (om) {
      if (ol.length === 0) {
        flush();
        olBatDau = Number(om[1]);
      }
      ol.push(phanTichInline(om[2]));
      olThut.push(mucThut(lines[i]));
      continue;
    }

    if (ul.length > 0 || ol.length > 0) flush();
    if (para.length === 0) paraThut = mucThut(lines[i]);
    para.push(line);
  }
  flush();
  return blocks;
}

function chuThuanInline(t: InlineToken): string {
  if (t.loai === "br") return " ";
  if (t.loai === "link") return t.chu;
  if (t.loai === "text" || t.loai === "code") return t.noiDung;
  // đậm / nghiêng / gạch / màu có thể lồng nhau: bóc tiếp
  return phanTichInline(t.noiDung).map(chuThuanInline).join("");
}

/** Chữ thuần (bỏ ký hiệu Markdown) để xem trước 1 dòng. */
export function tomTatMarkdown(src: string, toiDa = 120): string {
  const chu = phanTichMarkdown(src)
    .flatMap((b): InlineToken[][] => {
      if (b.loai === "h" || b.loai === "p" || b.loai === "quote") return [b.inlines];
      if (b.loai === "ul" || b.loai === "ol") return b.muc;
      if (b.loai === "table") return [b.dauBang.flat()];
      return [];
    })
    .map((ds) =>
      ds
        .map((t) => chuThuanInline(t))
        .join(""),
    )
    .join(" · ")
    .replace(/\s+/g, " ")
    .trim();
  return chu.length > toiDa ? `${chu.slice(0, toiDa - 1).trimEnd()}…` : chu;
}

function mocMs(s: string | null | undefined): number {
  if (!s) return Number.NaN;
  return Date.parse(s);
}

/** Thông báo đã tới giờ đăng chưa (dang_luc trống coi như đã đăng). */
export function daToiGioDang(tb: Pick<CaThongBao, "dang_luc">, bayGio: number): boolean {
  const t = mocMs(tb.dang_luc);
  return Number.isNaN(t) || t <= bayGio;
}

function mocSapXep(tb: CaThongBao): number {
  const t = mocMs(tb.dang_luc);
  return Number.isNaN(t) ? mocMs(tb.tao_luc) || 0 : t;
}

/** Ghim lên đầu, sau đó mới đăng trước. */
export function sapXepThongBao(ds: readonly CaThongBao[]): CaThongBao[] {
  return [...ds].sort((a, b) => {
    if (a.ghim !== b.ghim) return a.ghim ? -1 : 1;
    return mocSapXep(b) - mocSapXep(a);
  });
}

export function thongBaoDangHien(
  ds: readonly CaThongBao[],
  ngayHomNay: string,
  bayGio: number = Date.now(),
): CaThongBao[] {
  return sapXepThongBao(
    ds.filter((tb) => {
      if (!tb.dang_dung) return false;
      if (!daToiGioDang(tb, bayGio)) return false;
      if (tb.hien_tu && tb.hien_tu > ngayHomNay) return false;
      if (tb.hien_den && tb.hien_den < ngayHomNay) return false;
      return true;
    }),
  );
}

export function demChuaDoc(
  dsHien: readonly CaThongBao[],
  daDocIds: ReadonlySet<number>,
): number {
  let dem = 0;
  for (const tb of dsHien) {
    if (!daDocIds.has(tb.id)) dem++;
  }
  return dem;
}

export function thongBaoNoiBatHomNay(
  dsHien: readonly CaThongBao[],
  daDocIds: ReadonlySet<number>,
  toiDa = 2,
): CaThongBao[] {
  const chuaDoc = dsHien.filter((tb) => !daDocIds.has(tb.id));
  if (chuaDoc.length > 0) return chuaDoc.slice(0, toiDa);
  const ghim = dsHien.filter((tb) => tb.ghim);
  return ghim.slice(0, toiDa);
}

export interface NhomSoTay {
  nhom: string;
  bai: CaSoTay[];
}

export function nhomSoTay(
  ds: readonly CaSoTay[],
  tuKhoa = "",
  chiDangDung = true,
): NhomSoTay[] {
  const q = chuanHoaTimKiem(tuKhoa);
  const daLoc = ds
    .filter((b) => {
      if (chiDangDung && !b.dang_dung) return false;
      if (!q) return true;
      const hay = chuanHoaTimKiem(`${b.nhom} ${b.tieu_de} ${b.noi_dung}`);
      return hay.includes(q);
    })
    .sort((a, b) =>
      a.thu_tu !== b.thu_tu ? a.thu_tu - b.thu_tu : a.id - b.id,
    );

  const map = new Map<string, CaSoTay[]>();
  for (const b of daLoc) {
    const arr = map.get(b.nhom) ?? [];
    arr.push(b);
    map.set(b.nhom, arr);
  }
  return [...map.entries()].map(([nhom, bai]) => ({ nhom, bai }));
}

export const SO_TAY_KHUNG_MAC_DINH: CaSoTay[] = [
  {
    id: 1,
    nhom: "Dùng app Ca làm việc",
    tieu_de: "Quy trình Mở ca · Giao ca · Kết ca",
    noi_dung:
      "- Kiểm tra tiền mặt đầu ca và vật tư.\n- Chụp ảnh quầy rõ nét trước khi bấm **Hoàn tất**.\n- Giao ca cần người nhận bấm **Nhận ca** để chuyển quyền.",
    thu_tu: 1,
    dang_dung: true,
    cap_nhat_boi: null,
    cap_nhat_luc: "2026-12-09T00:00:00.000Z",
  },
  {
    id: 2,
    nhom: "Dùng app Ca làm việc",
    tieu_de: "Cách đếm quầy và lấy hàng ra kệ",
    noi_dung:
      "- Mở tab **Tồn hàng** để đếm quầy, lấy ra kệ, nhận hàng hoặc báo hàng lỗi.\n- Lấy ra kệ vượt tồn kho cần ghi rõ lý do.",
    thu_tu: 2,
    dang_dung: true,
    cap_nhat_boi: null,
    cap_nhat_luc: "2026-12-09T00:00:00.000Z",
  },
  {
    id: 3,
    nhom: "Dùng app Ca làm việc",
    tieu_de: "Xử lý khi báo lệch tiền hoặc thiếu hàng",
    noi_dung:
      "- Ghi rõ số tiền/số lượng chênh lệch và nguyên nhân.\n- Đính kèm ảnh minh chứng theo hướng dẫn trên màn hình.",
    thu_tu: 3,
    dang_dung: true,
    cap_nhat_boi: null,
    cap_nhat_luc: "2026-12-09T00:00:00.000Z",
  },
  {
    id: 4,
    nhom: "Tại quầy",
    tieu_de: "Đón khách quét QR và giữ hàng",
    noi_dung:
      "- Hướng dẫn khách quét QR sản phẩm hoặc QR để bàn.\n- Tra cứu mã giữ hàng tại tab **Giữ hàng** khi khách đến nhận.",
    thu_tu: 4,
    dang_dung: true,
    cap_nhat_boi: null,
    cap_nhat_luc: "2026-12-09T00:00:00.000Z",
  },
  {
    id: 5,
    nhom: "Tại quầy",
    tieu_de: "Quy định hóa đơn đỏ và đổi trả",
    noi_dung:
      "- Khách cần xuất hóa đơn đỏ: ghi nhận đầy đủ thông tin công ty ngay trong ngày.\n- Xem chính sách đổi trả chuẩn của VIVE trước khi xử lý.",
    thu_tu: 5,
    dang_dung: true,
    cap_nhat_boi: null,
    cap_nhat_luc: "2026-12-09T00:00:00.000Z",
  },
  {
    id: 6,
    nhom: "Tại quầy",
    tieu_de: "Vệ sinh kệ thử và mẫu thử",
    noi_dung:
      "- Lau sạch khay thử sau mỗi lượt khách.\n- Kiểm tra tình trạng tester vào đầu và cuối mỗi ca.",
    thu_tu: 6,
    dang_dung: true,
    cap_nhat_boi: null,
    cap_nhat_luc: "2026-12-09T00:00:00.000Z",
  },
  {
    id: 7,
    nhom: "Liên hệ",
    tieu_de: "Đầu mối hỗ trợ khi gặp sự cố POS / mạng",
    noi_dung:
      "- Báo ngay cho quản trị ca trực tiếp qua nhóm vận hành khi POS hoặc mạng gặp sự cố.",
    thu_tu: 7,
    dang_dung: true,
    cap_nhat_boi: null,
    cap_nhat_luc: "2026-12-09T00:00:00.000Z",
  },
  {
    id: 8,
    nhom: "Liên hệ",
    tieu_de: "Giờ mở cửa và thông tin booth Union Square",
    noi_dung:
      "- Booth VIVE mở cửa **10:00 – 21:00** hàng ngày tại Tầng LL2 Union Square.",
    thu_tu: 8,
    dang_dung: true,
    cap_nhat_boi: null,
    cap_nhat_luc: "2026-12-09T00:00:00.000Z",
  },
];

const PHAN_GIO_VN = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function phanGioVN(iso: string): Record<string, string> | null {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  const kq: Record<string, string> = {};
  for (const p of PHAN_GIO_VN.formatToParts(new Date(ms))) kq[p.type] = p.value;
  if (kq.hour === "24") kq.hour = "00";
  return kq;
}

/** ISO -> "YYYY-MM-DDTHH:mm" giờ Việt Nam, dùng cho ô datetime-local. */
export function sangONhapGioVN(iso: string | null | undefined): string {
  if (!iso) return "";
  const p = phanGioVN(iso);
  return p ? `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}` : "";
}

/** "YYYY-MM-DDTHH:mm" (giờ Việt Nam) -> ISO có múi giờ +07:00. Sai dạng trả null. */
export function tuONhapGioVN(s: string | null | undefined): string | null {
  const m = (s ?? "").trim().match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(:\d{2})?$/);
  if (!m) return null;
  return `${m[1]}T${m[2]}${m[3] ?? ":00"}+07:00`;
}

/** "08:30 · 13/12/2026" theo giờ Việt Nam. */
export function hienThiGioDang(iso: string | null | undefined): string {
  if (!iso) return "";
  const p = phanGioVN(iso);
  return p ? `${p.hour}:${p.minute} · ${p.day}/${p.month}/${p.year}` : "";
}
