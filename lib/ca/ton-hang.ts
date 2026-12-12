/**
 * Kho chung "Tồn hàng" (#207, BOD 09/12). Hàm thuần, không đọc DB; dùng lại ở J4 (#195).
 *
 * Mỗi sản phẩm, chỉ dòng mới nhất theo `thay_cho` (dòng thay giữ mốc giờ của lần đếm gốc):
 * - Quầy = lần đếm Quầy gần nhất (`che_do='ke'`) + Lấy ra kệ sau đó − Hàng lỗi (hỏng tại quầy,
 *   tester) sau đó.
 * - Kho = lần Kiểm kê kho gần nhất (`che_do='kho'` hoặc `'kiem_ke'`) + Nhận hàng − Lấy ra kệ
 *   − Trả nhãn − Hàng lỗi NSX sau đó.
 * - Tổng = Quầy + Kho. Chưa từng đếm: tính từ 0 + phát sinh.
 * Hàng bán ra không vào app nên Quầy thực tế thấp hơn; lần đếm sau sửa lại.
 * Dữ liệu tài khoản thử: người gọi lọc trước (`dongDeTinh`) hoặc truyền `idThu`.
 */
import { dongMoiNhat } from "./tinh";
import type { CaDemHang, CaHangLoi, CaXuatNhapKho, LoaiHangLoi } from "./types";

export type NoiTon = "quay" | "kho";

/** Loại hàng lỗi trừ vào Quầy / Kho (khách trả không đổi số). */
export const LOI_TRU_QUAY: readonly LoaiHangLoi[] = ["hong_tai_quay", "tester"];
export const LOI_TRU_KHO: readonly LoaiHangLoi[] = ["loi_nsx"];

export interface LanDem {
  so: number;
  /** Mốc giờ của lần đếm (bản gốc nếu dòng là bản nhập lần mới). */
  luc: string;
  /** Giờ dòng mới nhất được ghi (để hiện "Cập nhật"). */
  lucGhi: string;
  nguoi: string;
  ngay: string;
  phieuId: string | null;
}

export interface PhatSinhQuay {
  raKe: number;
  loi: number;
}

export interface PhatSinhKho {
  nhan: number;
  raKe: number;
  tra: number;
  loi: number;
}

export interface TonHangSp {
  san_pham_id: string;
  quay: number;
  kho: number;
  tong: number;
  demQuay: LanDem | null;
  demKho: LanDem | null;
  /** Phát sinh sau lần đếm Quầy gần nhất (hoặc từ đầu nếu chưa đếm). */
  psQuay: PhatSinhQuay;
  psKho: PhatSinhKho;
  /** Chưa từng đếm ở cả Quầy và Kho. */
  chuaDem: boolean;
  /** Lần ghi gần nhất (đếm hoặc phát sinh) của sản phẩm này. */
  capNhat: { luc: string; nguoi: string } | null;
}

export interface DuLieuTon {
  dem: readonly CaDemHang[];
  xuatNhap: readonly CaXuatNhapKho[];
  loi: readonly CaHangLoi[];
}

export interface TuyChonTon {
  /** Id tài khoản thử: bỏ dòng của họ, trừ khi `kemThu`. */
  idThu?: ReadonlySet<string>;
  kemThu?: boolean;
}

type DongCoMoc = { id: number; thay_cho: number | null; luc: string };

/** Mốc giờ gốc của mỗi dòng: đi ngược chuỗi `thay_cho` tới dòng đầu tiên. */
function mocGoc<T extends DongCoMoc>(ds: readonly T[]): Map<number, string> {
  const theoId = new Map(ds.map((d) => [d.id, d]));
  const kq = new Map<number, string>();
  for (const d of ds) {
    let goc: T = d;
    const da = new Set<number>();
    while (goc.thay_cho !== null && theoId.has(goc.thay_cho) && !da.has(goc.id)) {
      da.add(goc.id);
      goc = theoId.get(goc.thay_cho)!;
    }
    kq.set(d.id, goc.luc);
  }
  return kq;
}

function lay<T extends { nguoi: string }>(ds: readonly T[], tc: TuyChonTon): T[] {
  if (!tc.idThu || tc.kemThu) return [...ds];
  return ds.filter((d) => !tc.idThu!.has(d.nguoi));
}

function moi(san_pham_id: string): TonHangSp {
  return {
    san_pham_id,
    quay: 0,
    kho: 0,
    tong: 0,
    demQuay: null,
    demKho: null,
    psQuay: { raKe: 0, loi: 0 },
    psKho: { nhan: 0, raKe: 0, tra: 0, loi: 0 },
    chuaDem: true,
    capNhat: null,
  };
}

/** Lần đếm mới hơn: so mốc gốc, bằng nhau thì dòng ghi sau thắng. */
function moiHon(a: LanDem, b: LanDem | null): boolean {
  if (!b) return true;
  return a.luc > b.luc || (a.luc === b.luc && a.lucGhi > b.lucGhi);
}

/** Tồn hàng mọi sản phẩm có dòng (đếm hoặc phát sinh), sắp theo mã. */
export function tonHang(du: DuLieuTon, tc: TuyChonTon = {}): Map<string, TonHangSp> {
  const dem = dongMoiNhat(lay(du.dem, tc));
  const xn = dongMoiNhat(lay(du.xuatNhap, tc));
  const loi = dongMoiNhat(lay(du.loi, tc));
  const gocDem = mocGoc(lay(du.dem, tc));
  const gocXn = mocGoc(lay(du.xuatNhap, tc));
  const gocLoi = mocGoc(lay(du.loi, tc));

  const kq = new Map<string, TonHangSp>();
  const cua = (id: string) => {
    let t = kq.get(id);
    if (!t) kq.set(id, (t = moi(id)));
    return t;
  };
  const ghiNhan = (t: TonHangSp, luc: string, nguoi: string) => {
    if (!t.capNhat || luc > t.capNhat.luc) t.capNhat = { luc, nguoi };
  };

  for (const d of dem) {
    const t = cua(d.san_pham_id);
    const lan: LanDem = {
      so: d.so_luong,
      luc: gocDem.get(d.id) ?? d.luc,
      lucGhi: d.luc,
      nguoi: d.nguoi,
      ngay: d.ngay,
      phieuId: d.phieu_id,
    };
    if (d.che_do === "ke") {
      if (moiHon(lan, t.demQuay)) t.demQuay = lan;
    } else if (moiHon(lan, t.demKho)) t.demKho = lan;
    ghiNhan(t, d.luc, d.nguoi);
  }

  const sau = (luc: string, lan: LanDem | null) => !lan || luc > lan.luc;

  for (const d of xn) {
    const t = cua(d.san_pham_id);
    const luc = gocXn.get(d.id) ?? d.luc;
    ghiNhan(t, d.luc, d.nguoi);
    if (d.chieu === "ra_ke") {
      if (sau(luc, t.demQuay)) t.psQuay.raKe += d.so_luong;
      if (sau(luc, t.demKho)) t.psKho.raKe += d.so_luong;
    } else if (d.chieu === "nhap_kho") {
      if (sau(luc, t.demKho)) t.psKho.nhan += d.so_luong;
    } else if (d.chieu === "tra_nhan") {
      if (sau(luc, t.demKho)) t.psKho.tra += d.so_luong;
    }
  }

  for (const d of loi) {
    const t = cua(d.san_pham_id);
    const luc = gocLoi.get(d.id) ?? d.luc;
    ghiNhan(t, d.luc, d.nguoi);
    if (LOI_TRU_QUAY.includes(d.loai) && sau(luc, t.demQuay)) t.psQuay.loi += d.so_luong;
    if (LOI_TRU_KHO.includes(d.loai) && sau(luc, t.demKho)) t.psKho.loi += d.so_luong;
  }

  for (const t of kq.values()) {
    t.quay = (t.demQuay?.so ?? 0) + t.psQuay.raKe - t.psQuay.loi;
    t.kho = (t.demKho?.so ?? 0) + t.psKho.nhan - t.psKho.raKe - t.psKho.tra - t.psKho.loi;
    t.tong = t.quay + t.kho;
    t.chuaDem = !t.demQuay && !t.demKho;
  }
  return new Map([...kq.entries()].sort((a, b) => a[0].localeCompare(b[0])));
}

/** Tồn 1 sản phẩm (0 hết khi chưa có dòng nào). */
export function tonCua(ton: ReadonlyMap<string, TonHangSp>, id: string): TonHangSp {
  return ton.get(id) ?? moi(id);
}

/** Số hiện tại ở 1 nơi. */
export function soTaiNoi(t: TonHangSp, noi: NoiTon): number {
  return noi === "quay" ? t.quay : t.kho;
}

/** Lần đếm gần nhất ở 1 nơi. */
export function lanDemTaiNoi(t: TonHangSp, noi: NoiTon): LanDem | null {
  return noi === "quay" ? t.demQuay : t.demKho;
}

/** Câu phát sinh sau lần đếm (vd "+2 ra kệ · −1 lỗi"); rỗng khi không có. */
export function cauPhatSinh(t: TonHangSp, noi: NoiTon): string {
  const phan: string[] = [];
  if (noi === "quay") {
    if (t.psQuay.raKe) phan.push(`+${t.psQuay.raKe} ra kệ`);
    if (t.psQuay.loi) phan.push(`−${t.psQuay.loi} lỗi`);
  } else {
    if (t.psKho.nhan) phan.push(`+${t.psKho.nhan} nhận`);
    if (t.psKho.raKe) phan.push(`−${t.psKho.raKe} ra kệ`);
    if (t.psKho.tra) phan.push(`−${t.psKho.tra} trả nhãn`);
    if (t.psKho.loi) phan.push(`−${t.psKho.loi} lỗi`);
  }
  return phan.join(" · ");
}

/**
 * Danh sách đếm ở 1 nơi (mục 3): mã đã từng đếm ở nơi đó hoặc đang có số khác 0 ở nơi đó.
 */
export function maCanDem(ton: ReadonlyMap<string, TonHangSp>, noi: NoiTon): string[] {
  return [...ton.values()]
    .filter((t) => lanDemTaiNoi(t, noi) !== null || soTaiNoi(t, noi) !== 0)
    .map((t) => t.san_pham_id);
}

/** Lấy ra kệ nhiều hơn số trong Kho: cần cảnh báo + bắt ghi chú. */
export function raKeVuotKho(soRaKe: number, kho: number): boolean {
  return soRaKe > kho;
}

/** Mã đã có lần đếm (Quầy hoặc Kho) trong ngày `ngay`. */
export function daDemTrongNgay(t: TonHangSp, ngay: string): boolean {
  return t.demQuay?.ngay === ngay || t.demKho?.ngay === ngay;
}

/** Danh sách đếm của màn Đếm quầy / Kiểm kê kho: mã cần đếm + mã người dùng vừa thêm. */
export function dsDem(
  ton: ReadonlyMap<string, TonHangSp>,
  noi: NoiTon,
  them: readonly string[] = [],
): string[] {
  return [...new Set([...maCanDem(ton, noi), ...them])];
}

/**
 * Tiến độ "Đã xác nhận X/Y". Mở từ phiếu: mã có lần đếm gần nhất gắn phiếu đó. Mở riêng: mã nằm
 * trong `daXacNhan` (đã bấm Nhập → Xác nhận trong lần mở màn này).
 */
export function tienDoDem(
  ton: ReadonlyMap<string, TonHangSp>,
  noi: NoiTon,
  opt: { phieuId?: string | null; them?: readonly string[]; daXacNhan?: ReadonlySet<string> } = {},
): { xong: number; tong: number; ma: Set<string> } {
  const ds = dsDem(ton, noi, opt.them);
  const ma = new Set(
    ds.filter((id) => {
      if (opt.daXacNhan?.has(id)) return true;
      const lan = lanDemTaiNoi(tonCua(ton, id), noi);
      return Boolean(opt.phieuId && lan?.phieuId === opt.phieuId);
    }),
  );
  return { xong: ma.size, tong: ds.length, ma };
}

/**
 * Các mã đã đếm ở 1 nơi trong ngày `ngay` (BOD 12/12, chế độ Xem): lần đếm gần nhất của từng mã,
 * xếp theo giờ đếm (đếm trước lên trước).
 */
export function lanDemTrongNgay(
  ton: ReadonlyMap<string, TonHangSp>,
  noi: NoiTon,
  ngay: string,
): Array<{ id: string; lan: LanDem }> {
  const ds: Array<{ id: string; lan: LanDem }> = [];
  for (const t of ton.values()) {
    const lan = lanDemTaiNoi(t, noi);
    if (lan && lan.ngay === ngay) ds.push({ id: t.san_pham_id, lan });
  }
  return ds.sort((a, b) => a.lan.luc.localeCompare(b.lan.luc) || a.id.localeCompare(b.id));
}

/**
 * Lần đếm này chỉ được xem, không được đếm đè (BOD 12/12): người khác đã nhập trong ca hiện tại
 * (từ `batDauCa`). Chỉ người đã nhập, trong ca của họ, mới sửa; quản trị luôn sửa được.
 */
export function demCuaNguoiKhacTrongCa(
  lan: LanDem | null,
  toiId: string,
  batDauCa: string | null,
  laQuanTri = false,
): boolean {
  if (laQuanTri || !lan || !batDauCa) return false;
  return lan.nguoi !== toiId && lan.lucGhi > batDauCa;
}
