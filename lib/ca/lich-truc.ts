/**
 * Lịch trực tuần (#206): hàm thuần về ngày trong tuần và đọc bảng dán từ Google Sheet của HR
 * (cột Ngày | Mở ca | Kết ca, nhiều tên cách dấu phẩy).
 */
import type { CaLichTruc, VaiLichTruc } from "./types";

const MAU_NGAY = /^\d{4}-\d{2}-\d{2}$/;

export function laNgayHopLe(ngay: unknown): ngay is string {
  if (typeof ngay !== "string" || !MAU_NGAY.test(ngay)) return false;
  const d = new Date(`${ngay}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === ngay;
}

/** Cộng số ngày vào "YYYY-MM-DD". */
export function congNgay(ngay: string, so: number): string {
  const d = new Date(`${ngay}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + so);
  return d.toISOString().slice(0, 10);
}

/** Thứ Hai của tuần chứa `ngay`. */
export function thuHaiCuaTuan(ngay: string): string {
  const thu = new Date(`${ngay}T00:00:00Z`).getUTCDay(); // 0 = CN
  return congNgay(ngay, thu === 0 ? -6 : 1 - thu);
}

/** 7 ngày T2 → CN của tuần bắt đầu từ `thuHai`. */
export function ngayTrongTuan(thuHai: string): string[] {
  return Array.from({ length: 7 }, (_, i) => congNgay(thuHai, i));
}

export const TEN_THU = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

/** "dd/mm" từ "YYYY-MM-DD". */
export function ngayNgan(ngay: string): string {
  return `${ngay.slice(8, 10)}/${ngay.slice(5, 7)}`;
}

/** Bỏ dấu tiếng Việt, chữ thường, gộp khoảng trắng: để so tên. */
export function boDau(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export interface TenNhanVien {
  id: string;
  ten: string;
}

/**
 * Khớp 1 tên HR gõ với `nhan_vien.ten` (không dấu): trùng hẳn; không thì đúng 1 người có tên
 * chứa chuỗi đó theo từ (vd "Như Ý" khớp "Nguyễn Như Ý"). Không khớp hoặc khớp nhiều người: null.
 */
export function khopTenNhanVien(ten: string, ds: readonly TenNhanVien[]): TenNhanVien | null {
  const can = boDau(ten);
  if (!can) return null;
  const dung = ds.filter((nv) => boDau(nv.ten) === can);
  if (dung.length === 1) return dung[0];
  if (dung.length > 1) return null;
  const chua = ds.filter((nv) => ` ${boDau(nv.ten)} `.includes(` ${can} `));
  return chua.length === 1 ? chua[0] : null;
}

/** Đọc ô ngày: "YYYY-MM-DD", "dd/mm/yyyy", "dd/mm" (lấy `namMacDinh`), có thể kèm thứ ("T2 14/12"). */
export function docNgayDan(o: string, namMacDinh: number): string | null {
  const s = o.trim();
  const iso = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  let y: number, m: number, d: number;
  if (iso) [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else {
    const vn = s.match(/(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?/);
    if (!vn) return null;
    d = Number(vn[1]);
    m = Number(vn[2]);
    y = vn[3] ? Number(vn[3]) : namMacDinh;
    if (y < 100) y += 2000;
  }
  const ngay = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return laNgayHopLe(ngay) ? ngay : null;
}

export interface TenDan {
  go: string;
  /** Nhân viên khớp được; null = tên lạ (tô đỏ, không lưu). */
  nhanVien: TenNhanVien | null;
}

export interface DongLichDan {
  ngay: string;
  mo_ca: TenDan[];
  ket_ca: TenDan[];
}

export interface KetQuaDan {
  dong: DongLichDan[];
  /** Dòng không đọc được ngày (bỏ qua), kèm số dòng. */
  boQua: string[];
  soTenLa: number;
}

function tachTen(o: string | undefined, ds: readonly TenNhanVien[]): TenDan[] {
  return (o ?? "")
    .split(/[,;\n]/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((go) => ({ go, nhanVien: khopTenNhanVien(go, ds) }));
}

/**
 * Đọc bảng dán: mỗi dòng `Ngày <tab> Mở ca <tab> Kết ca` (cũng nhận dấu `|`). Dòng tiêu đề và
 * dòng trống bỏ qua. Ngày lặp lại: dòng sau thay dòng trước.
 */
export function docBangLichDan(
  vanBan: string,
  ds: readonly TenNhanVien[],
  namMacDinh: number,
): KetQuaDan {
  const theoNgay = new Map<string, DongLichDan>();
  const boQua: string[] = [];
  for (const [i, dongTho] of vanBan.split(/\r?\n/).entries()) {
    if (!dongTho.trim()) continue;
    const o = dongTho.includes("\t") ? dongTho.split("\t") : dongTho.split("|");
    const ngay = docNgayDan(o[0] ?? "", namMacDinh);
    if (!ngay) {
      // Dòng tiêu đề ("Ngày | Mở ca | Kết ca") không tính là lỗi
      if (!/ng[aà]y/i.test(o[0] ?? "")) boQua.push(`Dòng ${i + 1}: ${dongTho.trim().slice(0, 60)}`);
      continue;
    }
    theoNgay.set(ngay, { ngay, mo_ca: tachTen(o[1], ds), ket_ca: tachTen(o[2], ds) });
  }
  const dong = [...theoNgay.values()].sort((a, b) => a.ngay.localeCompare(b.ngay));
  const soTenLa = dong.reduce(
    (n, d) => n + [...d.mo_ca, ...d.ket_ca].filter((t) => !t.nhanVien).length,
    0,
  );
  return { dong, boQua, soTenLa };
}

/** Các dòng `ca_lich_truc` từ bảng dán (chỉ tên khớp được, không trùng). */
export function lichTuBangDan(dong: readonly DongLichDan[]): CaLichTruc[] {
  const kq: CaLichTruc[] = [];
  for (const d of dong) {
    for (const vai of ["mo_ca", "ket_ca"] as VaiLichTruc[]) {
      const da = new Set<string>();
      for (const t of d[vai]) {
        if (!t.nhanVien || da.has(t.nhanVien.id)) continue;
        da.add(t.nhanVien.id);
        kq.push({ ngay: d.ngay, vai, nhan_vien_id: t.nhanVien.id, ghi_chu: null });
      }
    }
  }
  return kq;
}

/** Lịch của 1 ô (ngày + vai): id nhân viên và ghi chú chung của ô. */
export function oLich(
  lich: readonly CaLichTruc[],
  ngay: string,
  vai: VaiLichTruc,
): { ids: string[]; ghiChu: string } {
  const ds = lich.filter((l) => l.ngay === ngay && l.vai === vai);
  return { ids: ds.map((l) => l.nhan_vien_id), ghiChu: ds.find((l) => l.ghi_chu)?.ghi_chu ?? "" };
}
