/**
 * Bản nhập tạm và thứ tự gợi ý của màn Đếm quầy / Kiểm kê kho (BOD 11/12). Hàm thuần.
 *
 * - Bản nhập tạm (lưu ở máy): số đang gõ chưa bấm Nhập, mã vừa thêm, mã bỏ khỏi lần đếm này và
 *   thứ tự danh sách. Thoát ra rồi vào lại không phải gõ lại.
 * - Thứ tự gợi ý: như lần đếm trước ở nơi đó (kể cả do người khác đếm), theo đúng thứ tự họ đã
 *   nhập; sau đó mới tới các mã khác đang có số ở nơi đó.
 */
import { dongMoiNhat } from "./tinh";
import { lanDemTaiNoi, maCanDem, tonCua, type LanDem, type NoiTon, type TonHangSp } from "./ton-hang";
import type { CaDemHang } from "./types";

export interface BanNhapDem {
  /** Ngày VN lúc tạo, để dọn bản cũ. */
  ngay: string;
  /** Thứ tự danh sách đã chốt khi bắt đầu lần đếm (giữ nguyên khi đang đếm). */
  thuTu: string[];
  /** Mã người dùng thêm trong lần đếm này. */
  them: string[];
  /** Mã bỏ khỏi lần đếm này (không ghi gì vào tồn). */
  bo: string[];
  /** Số đang gõ, chưa bấm Nhập. */
  so: Record<string, string>;
  /** Mã đã bấm Nhập → Xác nhận trong lần đếm này (để vào lại vẫn thấy "Đã xác nhận"). */
  xong: string[];
}

export const TIEN_TO_NHAP_DEM = "vive_ca_dem_";

/** Khóa lưu ở máy: theo người, nơi và phiếu (hoặc ngày khi mở riêng từ Tồn hàng). */
export function khoaNhapDem(toiId: string, noi: NoiTon, phieuId: string | null | undefined, ngay: string): string {
  return `${TIEN_TO_NHAP_DEM}${toiId}_${noi}_${phieuId ?? ngay}`;
}

export function banNhapDemRong(ngay: string): BanNhapDem {
  return { ngay, thuTu: [], them: [], bo: [], so: {}, xong: [] };
}

const laMangChuoi = (x: unknown): x is string[] =>
  Array.isArray(x) && x.every((y) => typeof y === "string" && y.length <= 80);

/** Đọc bản nhập tạm từ chuỗi JSON; hỏng hoặc sai dạng thì trả null. */
export function docBanNhapDem(chuoi: string | null): BanNhapDem | null {
  if (!chuoi) return null;
  try {
    const x = JSON.parse(chuoi) as Partial<BanNhapDem> | null;
    if (!x || typeof x !== "object" || typeof x.ngay !== "string") return null;
    if (!laMangChuoi(x.thuTu) || !laMangChuoi(x.them) || !laMangChuoi(x.bo)) return null;
    const so: Record<string, string> = {};
    if (x.so && typeof x.so === "object") {
      for (const [k, v] of Object.entries(x.so)) {
        if (typeof v === "string" && /^\d{0,6}$/.test(v) && k.length <= 80) so[k] = v;
      }
    }
    return {
      ngay: x.ngay,
      thuTu: x.thuTu,
      them: x.them,
      bo: x.bo,
      so,
      xong: laMangChuoi(x.xong) ? x.xong : [],
    };
  } catch {
    return null;
  }
}

/** Bản nhập tạm cũ hơn `soNgay` ngày thì dọn (so chuỗi ngày "YYYY-MM-DD"). */
export function banNhapDemCu(ban: BanNhapDem, homNay: string, soNgay = 2): boolean {
  const a = new Date(`${ban.ngay}T00:00:00Z`).getTime();
  const b = new Date(`${homNay}T00:00:00Z`).getTime();
  return Number.isNaN(a) || Number.isNaN(b) || b - a > soNgay * 86_400_000;
}

/** Khóa "lần đếm": cùng phiếu, hoặc cùng ngày + người khi đếm ngoài phiếu. */
function khoaLan(lan: LanDem): string {
  return lan.phieuId ? `p:${lan.phieuId}` : `n:${lan.ngay}|${lan.nguoi}`;
}

/**
 * Thứ tự gợi ý cho lần đếm mới ở `noi`: mã của lần đếm trước (lần gần nhất không thuộc phiếu
 * đang làm) theo thứ tự đã nhập; rồi các mã còn lại cần đếm, mã đếm gần đây hơn đứng trước,
 * mã chưa từng đếm ở cuối.
 */
export function thuTuGoiYDem(
  ton: ReadonlyMap<string, TonHangSp>,
  noi: NoiTon,
  phieuId?: string | null,
): string[] {
  const ma = maCanDem(ton, noi).map((id) => ({ id, lan: lanDemTaiNoi(tonCua(ton, id), noi) }));
  const truoc = ma.filter((m) => m.lan && !(phieuId && m.lan.phieuId === phieuId));
  const moiNhat = truoc.reduce<LanDem | null>(
    (a, m) => (!a || m.lan!.luc > a.luc ? m.lan : a),
    null,
  );
  const khoa = moiNhat ? khoaLan(moiNhat) : null;
  const theoLuc = (a: { id: string; lan: LanDem | null }, b: { id: string; lan: LanDem | null }) =>
    (a.lan?.luc ?? "").localeCompare(b.lan?.luc ?? "") || a.id.localeCompare(b.id);
  const lanTruoc = truoc.filter((m) => khoaLan(m.lan!) === khoa).sort(theoLuc);
  const da = new Set(lanTruoc.map((m) => m.id));
  const conLai = ma
    .filter((m) => !da.has(m.id))
    .sort((a, b) => {
      if (Boolean(a.lan) !== Boolean(b.lan)) return a.lan ? -1 : 1;
      return theoLuc(b, a) || a.id.localeCompare(b.id);
    });
  return [...lanTruoc, ...conLai].map((m) => m.id);
}

/**
 * Danh sách đang đếm: thứ tự đã chốt trong bản nhập tạm, thêm mã mới phát sinh (theo gợi ý) và
 * mã người dùng thêm ở cuối, bỏ các mã đã bỏ.
 */
export function danhSachDangDem(ban: BanNhapDem, goiY: readonly string[]): string[] {
  const bo = new Set(ban.bo);
  return [...new Set([...ban.thuTu, ...goiY, ...ban.them])].filter((id) => !bo.has(id));
}

/** Thêm 1 mã: đã có trong danh sách thì báo `daCo` (không thêm trùng); mã đã bỏ thì đưa lại. */
export function themMaDem(
  ban: BanNhapDem,
  goiY: readonly string[],
  id: string,
): { ban: BanNhapDem; daCo: boolean } {
  if (danhSachDangDem(ban, goiY).includes(id)) return { ban, daCo: true };
  const bo = ban.bo.filter((x) => x !== id);
  const coSan = ban.thuTu.includes(id) || goiY.includes(id) || ban.them.includes(id);
  return { ban: { ...ban, bo, them: coSan ? ban.them : [...ban.them, id] }, daCo: false };
}

/** Bỏ 1 mã khỏi lần đếm này (kèm số đang gõ của mã đó). */
export function boMaDem(ban: BanNhapDem, id: string): BanNhapDem {
  const so = { ...ban.so };
  delete so[id];
  return {
    ...ban,
    so,
    them: ban.them.filter((x) => x !== id),
    bo: ban.bo.includes(id) ? ban.bo : [...ban.bo, id],
  };
}

/**
 * Tiến độ "Đã xác nhận X/Y" trên danh sách đang đếm. Mở từ phiếu: mã có lần đếm gần nhất gắn
 * phiếu đó. Mở riêng: mã trong `daXacNhan` (đã bấm Nhập → Xác nhận trong lần mở màn này).
 */
/** Số đếm quầy đã nhập trong 1 phiếu: lần mới nhất của từng mã trong phiếu đó. */
export interface DemTrongPhieu {
  so: number;
  luc: string;
  nguoi: string;
}
export type DemPhieu = Record<string, DemTrongPhieu>;

/**
 * Gom số đếm quầy theo phiếu (BOD 12/12): tiến độ và số hiện trong phiếu Mở ca không bị
 * lần đếm của phiếu sau (Kết ca) che mất. Bỏ dòng đã bị thay; mỗi mã lấy dòng mới nhất.
 */
export function demTheoPhieu(dong: readonly CaDemHang[]): Record<string, DemPhieu> {
  const kq: Record<string, DemPhieu> = {};
  for (const d of dongMoiNhat(dong)) {
    if (d.che_do !== "ke" || !d.phieu_id) continue;
    const p = (kq[d.phieu_id] ??= {});
    const cu = p[d.san_pham_id];
    if (!cu || d.luc >= cu.luc) p[d.san_pham_id] = { so: d.so_luong, luc: d.luc, nguoi: d.nguoi };
  }
  return kq;
}

export function tienDoDangDem(
  ton: ReadonlyMap<string, TonHangSp>,
  noi: NoiTon,
  ds: readonly string[],
  opt: { phieuId?: string | null; daXacNhan?: ReadonlySet<string>; demPhieu?: DemPhieu } = {},
): { xong: number; tong: number; ma: Set<string> } {
  const ma = new Set(
    ds.filter((id) => {
      if (opt.daXacNhan?.has(id)) return true;
      if (opt.phieuId && opt.demPhieu) return Boolean(opt.demPhieu[id]);
      const lan = lanDemTaiNoi(tonCua(ton, id), noi);
      return Boolean(opt.phieuId && lan?.phieuId === opt.phieuId);
    }),
  );
  return { xong: ma.size, tong: ds.length, ma };
}
