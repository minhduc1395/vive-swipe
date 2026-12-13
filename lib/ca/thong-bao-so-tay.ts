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
  return {
    ok: true,
    giaTri: {
      ...(x.id !== undefined && { id: x.id as number }),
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
  | { loai: "link"; chu: string; url: string };

export type BlockToken =
  | { loai: "h"; cap: 2 | 3; inlines: InlineToken[] }
  | { loai: "p"; inlines: InlineToken[] }
  | { loai: "ul"; muc: InlineToken[][] };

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
  /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[[^\]\n]+\]\([^)\n]+\))/g;

export function phanTichInline(line: string): InlineToken[] {
  const kq: InlineToken[] = [];
  let last = 0;
  for (const m of line.matchAll(INLINE_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) {
      kq.push({ loai: "text", noiDung: line.slice(last, idx) });
    }
    const raw = m[0];
    if (raw.startsWith("**") && raw.endsWith("**")) {
      kq.push({ loai: "bold", noiDung: raw.slice(2, -2) });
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
    }
    last = idx + raw.length;
  }
  if (last < line.length) {
    kq.push({ loai: "text", noiDung: line.slice(last) });
  }
  return kq;
}

/**
 * Phân tích markdown đơn giản (**đậm**, *nghiêng*, tiêu đề #, danh sách -, liên kết an toàn)
 * thành token có kiểu để render bằng React JSX (không HTML thô, chống XSS).
 */
export function phanTichMarkdown(src: string): BlockToken[] {
  const lines = src.replace(/\r\n/g, "\n").split("\n");
  const blocks: BlockToken[] = [];
  let listBuf: InlineToken[][] = [];
  let paraBuf: string[] = [];

  const flushList = () => {
    if (listBuf.length > 0) {
      blocks.push({ loai: "ul", muc: listBuf });
      listBuf = [];
    }
  };
  const flushPara = () => {
    if (paraBuf.length > 0) {
      blocks.push({ loai: "p", inlines: phanTichInline(paraBuf.join(" ")) });
      paraBuf = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      flushPara();
      continue;
    }
    const hm = line.match(/^(#{1,3})\s+(.+)$/);
    if (hm) {
      flushList();
      flushPara();
      blocks.push({
        loai: "h",
        cap: hm[1].length <= 2 ? 2 : 3,
        inlines: phanTichInline(hm[2]),
      });
      continue;
    }
    const lm = line.match(/^[-*•]\s+(.+)$/);
    if (lm) {
      flushPara();
      listBuf.push(phanTichInline(lm[1]));
      continue;
    }
    flushList();
    paraBuf.push(line);
  }
  flushList();
  flushPara();
  return blocks;
}

export function thongBaoDangHien(
  ds: readonly CaThongBao[],
  ngayHomNay: string,
): CaThongBao[] {
  return ds
    .filter((tb) => {
      if (!tb.dang_dung) return false;
      if (tb.hien_tu && tb.hien_tu > ngayHomNay) return false;
      if (tb.hien_den && tb.hien_den < ngayHomNay) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.ghim !== b.ghim) return a.ghim ? -1 : 1;
      return b.tao_luc.localeCompare(a.tao_luc);
    });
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
