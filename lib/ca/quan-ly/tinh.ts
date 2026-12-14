/**
 * Hàm thuần màn Quản lý + Lịch sử (#195 J4, HR-006 mục 3.8–3.9).
 * Không đọc kho, không đọc giờ máy (giờ hiện tại truyền vào) để test được.
 */
import { dongMoiNhat, ngayVN, tienGonTuKho, tongDoanhThuCa } from "@/lib/ca/tinh";
import { PHUT_NHAC_KET_CA, PHUT_NHAC_MO_CA, phutTrongNgayVN } from "@/lib/ca/hien-thi";
import { congNgay } from "@/lib/ca/lich-truc";
import { laPhieuThu } from "@/lib/ca/tai-khoan-thu";
import type {
  CaDemHang,
  CaHangLoi,
  CaPhieu,
  CaTien,
  CaXuatNhapKho,
  LoaiPhieu,
} from "@/lib/ca/types";

// ===================== Khoảng ngày =====================

/** Số ngày tối đa của 1 lần xem (doanh thu, lịch sử quản trị). */
export const SO_NGAY_TOI_DA = 93;
/** Staff xem lịch sử 7 ngày gần nhất (gồm hôm nay). */
export const SO_NGAY_LICH_SU_STAFF = 7;
/** Ca trễ: 14 ngày gần nhất. */
export const SO_NGAY_CA_TRE = 14;
/** Giao ca chờ nhận quá 30 phút thì tính là trễ. */
export const PHUT_CHO_NHAN_TOI_DA = 30;

/** Khoảng mặc định `so` ngày kết thúc ở `homNay` (gồm 2 đầu). */
export function khoangMacDinh(homNay: string, so = 7): { tu: string; den: string } {
  return { tu: congNgay(homNay, -(so - 1)), den: homNay };
}

/**
 * Nhân viên (không phải quản trị) có được xem phiếu / dòng của ngày `ngay` không: chỉ
 * `SO_NGAY_LICH_SU_STAFF` ngày gần nhất tính tới `homNay` (cùng luật màn Lịch sử).
 */
export function trongHanXemStaff(ngay: string, homNay: string): boolean {
  return typeof ngay === "string" && ngay >= khoangMacDinh(homNay, SO_NGAY_LICH_SU_STAFF).tu;
}

/** Các ngày từ `tu` tới `den` (gồm 2 đầu). */
export function cacNgay(tu: string, den: string): string[] {
  const kq: string[] = [];
  for (let n = tu; n <= den && kq.length <= 400; n = congNgay(n, 1)) kq.push(n);
  return kq;
}

// ===================== Doanh thu =====================

export type TrangThaiDoanhThu = "xong" | "lech" | "cho_nhan";

export const TEN_TRANG_THAI_DOANH_THU: Record<TrangThaiDoanhThu, string> = {
  xong: "Xong",
  lech: "Lệch",
  cho_nhan: "Chờ nhận",
};

export interface DongDoanhThu {
  phieuId: string;
  ngay: string;
  loai: "giao_ca" | "ket_ca";
  /** Người bàn giao = người lập phiếu (id). */
  nguoiBanGiao: string;
  /** Người nhận (giao ca), kết ca thì null. */
  nguoiNhan: string | null;
  hoanTatLuc: string | null;
  tienMatPos: number;
  the: number;
  chuyenKhoan: number;
  viKhac: number;
  hoanTien: number;
  tongDoanhThu: number;
  /** "Tổng tiền mặt hiện có" (`tien_mat_thuc`). */
  tienMatHienCo: number;
  /** Ghi chú hoá đơn đỏ cần xuất (`hoa_don_do`). */
  hoaDonDo: string;
  trangThai: TrangThaiDoanhThu;
  /** Ghi chú khi Lệch (`ly_do_lech`). */
  ghiChuLech: string | null;
  /** Tham chiếu ảnh của phiếu (`drive:<id>` hoặc đường dẫn cũ). */
  anh: string[];
  laThu: boolean;
}

export interface TongDoanhThu {
  soPhieu: number;
  tienMatPos: number;
  the: number;
  chuyenKhoan: number;
  viKhac: number;
  hoanTien: number;
  tongDoanhThu: number;
}

export interface TongNgayDoanhThu extends TongDoanhThu {
  ngay: string;
  /** Tiền mặt hiện có ở phiếu hoàn tất muộn nhất trong ngày (số dư, không cộng dồn). */
  tienMatCuoiNgay: number;
}

const LOAI_DOANH_THU: LoaiPhieu[] = ["giao_ca", "ket_ca"];

/**
 * Phiếu tính doanh thu: Giao ca / Kết ca đã hoàn tất (bỏ nháp, bỏ huỷ), bản mới nhất theo
 * `thay_cho`; mặc định bỏ phiếu của tài khoản thử. Huỷ/nháp bỏ trước khi xét `thay_cho` để
 * bản thay bị huỷ không che bản gốc.
 */
export function phieuDoanhThu(
  ds: readonly CaPhieu[],
  idThu: ReadonlySet<string>,
  kemThu = false,
): CaPhieu[] {
  const conLai = ds.filter(
    (p) =>
      LOAI_DOANH_THU.includes(p.loai) &&
      p.trang_thai !== "nhap" &&
      p.trang_thai !== "huy" &&
      (kemThu || !laPhieuThu(p, idThu)),
  );
  return dongMoiNhat(conLai).sort(soSanhPhieu);
}

function soSanhPhieu(a: CaPhieu, b: CaPhieu): number {
  return (
    a.ngay.localeCompare(b.ngay) ||
    (a.hoan_tat_luc ?? a.tao_luc).localeCompare(b.hoan_tat_luc ?? b.tao_luc)
  );
}

function trangThaiDoanhThu(p: CaPhieu): TrangThaiDoanhThu {
  if (p.trang_thai === "bao_lech") return "lech";
  if (p.trang_thai === "cho_nhan") return "cho_nhan";
  return "xong";
}

/** 1 dòng bảng doanh thu từ phiếu + tiền (phiếu cũ còn mệnh giá/bill: bỏ qua cột cũ). */
export function dongDoanhThu(
  p: CaPhieu,
  tien: Partial<CaTien> | null | undefined,
  idThu: ReadonlySet<string>,
): DongDoanhThu {
  const t = tienGonTuKho(tien);
  return {
    phieuId: p.id,
    ngay: p.ngay,
    loai: p.loai === "ket_ca" ? "ket_ca" : "giao_ca",
    nguoiBanGiao: p.nguoi_lap,
    nguoiNhan: p.nguoi_nhan,
    hoanTatLuc: p.hoan_tat_luc,
    tienMatPos: t.tien_mat_pos,
    the: t.the_pos,
    chuyenKhoan: t.chuyen_khoan_pos,
    viKhac: t.vi_khac_pos,
    hoanTien: t.hoan_tien_pos,
    tongDoanhThu: tongDoanhThuCa(t),
    tienMatHienCo: t.tien_mat_thuc,
    hoaDonDo: t.hoa_don_do,
    trangThai: trangThaiDoanhThu(p),
    ghiChuLech: p.trang_thai === "bao_lech" ? p.ly_do_lech : null,
    anh: Array.isArray(p.anh) ? [...p.anh] : [],
    laThu: laPhieuThu(p, idThu),
  };
}

function tongRong(): TongDoanhThu {
  return { soPhieu: 0, tienMatPos: 0, the: 0, chuyenKhoan: 0, viKhac: 0, hoanTien: 0, tongDoanhThu: 0 };
}

function cong(tong: TongDoanhThu, d: DongDoanhThu): void {
  tong.soPhieu += 1;
  tong.tienMatPos += d.tienMatPos;
  tong.the += d.the;
  tong.chuyenKhoan += d.chuyenKhoan;
  tong.viKhac += d.viKhac;
  tong.hoanTien += d.hoanTien;
  tong.tongDoanhThu += d.tongDoanhThu;
}

/** Cộng theo ngày (theo thứ tự ngày) + tổng cả khoảng. */
export function congDoanhThu(dong: readonly DongDoanhThu[]): {
  theoNgay: TongNgayDoanhThu[];
  tong: TongDoanhThu;
} {
  const theoNgay = new Map<string, TongNgayDoanhThu & { _luc: string }>();
  const tong = tongRong();
  for (const d of dong) {
    let n = theoNgay.get(d.ngay);
    if (!n) {
      n = { ngay: d.ngay, ...tongRong(), tienMatCuoiNgay: 0, _luc: "" };
      theoNgay.set(d.ngay, n);
    }
    cong(n, d);
    cong(tong, d);
    const luc = d.hoanTatLuc ?? "";
    if (luc >= n._luc) {
      n._luc = luc;
      n.tienMatCuoiNgay = d.tienMatHienCo;
    }
  }
  return {
    theoNgay: [...theoNgay.values()]
      .sort((a, b) => a.ngay.localeCompare(b.ngay))
      .map((n) => {
        const { _luc, ...con } = n;
        void _luc;
        return con;
      }),
    tong,
  };
}

// ===================== Ca trễ =====================

export type LoaiCaTre =
  | "chua_mo_ca"
  | "mo_ca_tre"
  | "chua_ket_ca"
  | "ket_ca_tre"
  | "nhan_ca_cham"
  | "bao_lech";

export const TEN_CA_TRE: Record<LoaiCaTre, string> = {
  chua_mo_ca: "Chưa mở ca",
  mo_ca_tre: "Mở ca trễ",
  chua_ket_ca: "Chưa kết ca",
  ket_ca_tre: "Kết ca trễ",
  nhan_ca_cham: "Nhận ca chậm",
  bao_lech: "Báo lệch",
};

export interface MucCaTre {
  ngay: string;
  loai: LoaiCaTre;
  /** Phiếu liên quan (chưa mở/kết mà có nháp thì là phiếu nháp), không có thì null. */
  phieuId: string | null;
  /** Người lập phiếu (id) nếu có. */
  nguoi: string | null;
  moTa: string;
}

function gio(t: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(t));
}

/** Hoàn tất sau mốc phút (giờ VN) của ngày `ngay`, hoặc sang ngày sau. */
function treHon(luc: string, ngay: string, mocPhut: number): boolean {
  const n = ngayVN(luc);
  if (n > ngay) return true;
  if (n < ngay) return false;
  return phutTrongNgayVN(luc) > mocPhut;
}

/**
 * Ca trễ trong khoảng ngày: mở ca hoàn tất sau 10:05 hoặc chưa mở; kết ca sau 21:45 hoặc chưa kết;
 * giao ca chờ nhận quá 30 phút; phiếu báo lệch. Bỏ phiếu huỷ và phiếu tài khoản thử.
 * Chỉ xét từ ngày đầu tiên có phiếu (trước đó app chưa dùng); hôm nay chỉ báo "chưa" khi đã qua mốc.
 */
export function caTre(
  ds: readonly CaPhieu[],
  opt: { tu: string; den: string; bayGio: Date | string | number; idThu: ReadonlySet<string> },
): MucCaTre[] {
  const bayGioMs = new Date(opt.bayGio).getTime();
  const homNay = ngayVN(bayGioMs);
  const phutBayGio = phutTrongNgayVN(bayGioMs);
  const that = dongMoiNhat(ds.filter((p) => p.trang_thai !== "huy" && !laPhieuThu(p, opt.idThu)));
  if (that.length === 0) return [];
  const ngayDau = that.reduce((m, p) => (p.ngay < m ? p.ngay : m), that[0].ngay);
  const tu = opt.tu > ngayDau ? opt.tu : ngayDau;
  const kq: MucCaTre[] = [];

  for (const ngay of cacNgay(tu, opt.den)) {
    if (ngay > homNay) break;
    const trongNgay = that.filter((p) => p.ngay === ngay);
    const daQua = (moc: number) => ngay < homNay || phutBayGio > moc;

    for (const [loai, moc, chua, tre, ten] of [
      ["mo_ca", PHUT_NHAC_MO_CA, "chua_mo_ca", "mo_ca_tre", "Mở ca"],
      ["ket_ca", PHUT_NHAC_KET_CA, "chua_ket_ca", "ket_ca_tre", "Kết ca"],
    ] as const) {
      const cuaLoai = trongNgay.filter((p) => p.loai === loai);
      const xong = cuaLoai.filter((p) => p.trang_thai !== "nhap" && p.hoan_tat_luc);
      if (xong.length === 0) {
        if (daQua(moc)) {
          const nhap = cuaLoai[cuaLoai.length - 1] ?? null;
          kq.push({
            ngay,
            loai: chua,
            phieuId: nhap?.id ?? null,
            nguoi: nhap?.nguoi_lap ?? null,
            moTa: nhap ? `${ten} còn nháp, chưa hoàn tất` : `Không có phiếu ${ten.toLowerCase()}`,
          });
        }
        continue;
      }
      const dau = [...xong].sort((a, b) => (a.hoan_tat_luc ?? "").localeCompare(b.hoan_tat_luc ?? ""))[0];
      if (treHon(dau.hoan_tat_luc as string, ngay, moc)) {
        kq.push({
          ngay,
          loai: tre,
          phieuId: dau.id,
          nguoi: dau.nguoi_lap,
          moTa: `Hoàn tất lúc ${gio(dau.hoan_tat_luc as string)}`,
        });
      }
    }

    for (const p of trongNgay.filter((x) => x.loai === "giao_ca" && x.hoan_tat_luc)) {
      const giao = new Date(p.hoan_tat_luc as string).getTime();
      const nhan = p.nhan_luc ? new Date(p.nhan_luc).getTime() : p.trang_thai === "cho_nhan" ? bayGioMs : null;
      if (nhan !== null && nhan - giao > PHUT_CHO_NHAN_TOI_DA * 60_000) {
        const phut = Math.round((nhan - giao) / 60_000);
        kq.push({
          ngay,
          loai: "nhan_ca_cham",
          phieuId: p.id,
          nguoi: p.nguoi_lap,
          moTa: p.nhan_luc ? `Nhận sau ${phut} phút` : `Đang chờ nhận ${phut} phút`,
        });
      }
    }

    for (const p of trongNgay.filter((x) => x.trang_thai === "bao_lech")) {
      kq.push({
        ngay,
        loai: "bao_lech",
        phieuId: p.id,
        nguoi: p.nguoi_nhan ?? p.nguoi_lap,
        moTa: p.ly_do_lech ?? "Có sai sót",
      });
    }
  }
  return kq.sort((a, b) => b.ngay.localeCompare(a.ngay));
}

// ===================== Lịch sử =====================

export type LoaiLichSu = "phieu" | "dem" | "ra_ke" | "nhan" | "loi";
export const LOAI_LICH_SU: LoaiLichSu[] = ["phieu", "dem", "ra_ke", "nhan", "loi"];
export const TEN_LOAI_LICH_SU: Record<LoaiLichSu, string> = {
  phieu: "Phiếu",
  dem: "Đếm",
  ra_ke: "Ra kệ",
  nhan: "Nhận hàng",
  loi: "Hàng lỗi",
};

export type BangLichSu = "ca_phieu" | "ca_dem_hang" | "ca_xuat_nhap_kho" | "ca_hang_loi";

export interface MucLichSu {
  loai: LoaiLichSu;
  bang: BangLichSu;
  /** id phiếu (uuid) hoặc id dòng (số, dạng chuỗi). */
  id: string;
  ngay: string;
  luc: string;
  nguoi: string;
  /** Phiếu: loại phiếu; dòng: chế độ đếm / chiều / loại lỗi. */
  kieu: string;
  sanPhamId: string | null;
  soLuong: number | null;
  ghiChu: string | null;
  trangThai: string | null;
  /** Đã có bản khác thay (`thay_cho`): hiện gạch ngang. */
  biThay: boolean;
  daHuy: boolean;
  laThu: boolean;
  /** Có ảnh (hàng lỗi: đường dẫn ảnh; phiếu: số ảnh > 0). */
  anh: string[];
  /** BOD 13/12, chỉ phiếu: phần còn thiếu (chưa nhập tiền cuối ca, tự đóng...), điền ở action. */
  thieu?: string[];
}

export interface DuLieuLichSu {
  phieu: readonly CaPhieu[];
  dem: readonly CaDemHang[];
  xuatNhap: readonly CaXuatNhapKho[];
  loi: readonly CaHangLoi[];
}

function idBiThay(ds: ReadonlyArray<{ thay_cho: string | number | null }>): Set<string> {
  const s = new Set<string>();
  for (const d of ds) if (d.thay_cho !== null && d.thay_cho !== undefined) s.add(String(d.thay_cho));
  return s;
}

/**
 * Gộp phiếu + 3 bảng dòng thành 1 danh sách lịch sử (mới nhất trước).
 * Lọc tài khoản thử theo `thayThu`; lọc loại, người tuỳ chọn.
 */
export function gopLichSu(
  du: DuLieuLichSu,
  opt: {
    idThu: ReadonlySet<string>;
    thayThu: boolean;
    loai?: LoaiLichSu | null;
    nguoi?: string | null;
  },
): MucLichSu[] {
  const kq: MucLichSu[] = [];
  const thayPhieu = idBiThay(du.phieu);
  for (const p of du.phieu) {
    const laThu = laPhieuThu(p, opt.idThu);
    kq.push({
      loai: "phieu",
      bang: "ca_phieu",
      id: p.id,
      ngay: p.ngay,
      luc: p.hoan_tat_luc ?? p.tao_luc,
      nguoi: p.nguoi_lap,
      kieu: p.loai,
      sanPhamId: null,
      soLuong: null,
      ghiChu: p.trang_thai === "huy" ? p.ly_do_huy : p.ly_do_lech ?? p.ghi_chu,
      trangThai: p.trang_thai,
      biThay: thayPhieu.has(p.id),
      daHuy: p.trang_thai === "huy",
      laThu,
      anh: Array.isArray(p.anh) ? [...p.anh] : [],
    });
  }
  const themDong = (
    loai: LoaiLichSu,
    bang: BangLichSu,
    ds: ReadonlyArray<{
      id: number;
      ngay: string;
      luc: string;
      nguoi: string;
      san_pham_id: string;
      so_luong: number;
      thay_cho: number | null;
    }>,
    kieu: (d: never) => string,
    ghiChu: (d: never) => string | null,
    anh: (d: never) => string[],
  ) => {
    const thay = idBiThay(ds);
    for (const d of ds) {
      kq.push({
        loai,
        bang,
        id: String(d.id),
        ngay: d.ngay,
        luc: d.luc,
        nguoi: d.nguoi,
        kieu: kieu(d as never),
        sanPhamId: d.san_pham_id,
        soLuong: d.so_luong,
        ghiChu: ghiChu(d as never),
        trangThai: null,
        biThay: thay.has(String(d.id)),
        daHuy: false,
        laThu: opt.idThu.has(d.nguoi),
        anh: anh(d as never),
      });
    }
  };
  themDong(
    "dem",
    "ca_dem_hang",
    du.dem,
    (d: CaDemHang) => d.che_do,
    () => null,
    () => [],
  );
  // Ra kệ riêng; nhập kho và trả nhãn gộp vào "Nhận hàng"
  const raKe = du.xuatNhap.filter((d) => d.chieu === "ra_ke");
  const nhan = du.xuatNhap.filter((d) => d.chieu !== "ra_ke");
  const thayXn = idBiThay(du.xuatNhap);
  const sauXn = kq.length;
  themDong("ra_ke", "ca_xuat_nhap_kho", raKe, (d: CaXuatNhapKho) => d.chieu, (d: CaXuatNhapKho) => d.ghi_chu, () => []);
  themDong("nhan", "ca_xuat_nhap_kho", nhan, (d: CaXuatNhapKho) => d.chieu, (d: CaXuatNhapKho) => d.ghi_chu, () => []);
  // `thay_cho` có thể trỏ sang dòng ở nhóm kia (cùng bảng): xét trên cả bảng
  for (let i = sauXn; i < kq.length; i++) kq[i].biThay = thayXn.has(kq[i].id);
  themDong(
    "loi",
    "ca_hang_loi",
    du.loi,
    (d: CaHangLoi) => d.loai,
    (d: CaHangLoi) => [d.so_hoa_don ? `HĐ ${d.so_hoa_don}` : null, d.ghi_chu].filter(Boolean).join(" · ") || null,
    (d: CaHangLoi) => (d.anh_path ? [d.anh_path] : []),
  );

  return kq
    .filter(
      (m) =>
        (opt.thayThu || !m.laThu) &&
        (!opt.loai || m.loai === opt.loai) &&
        (!opt.nguoi || m.nguoi === opt.nguoi),
    )
    .sort((a, b) => b.luc.localeCompare(a.luc));
}

// ===================== Nhật ký sửa =====================

export interface ThayDoiCot {
  cot: string;
  cu: string;
  moi: string;
}

/** Cột kỹ thuật không hiện trong "cũ → mới". */
const COT_BO_QUA = new Set(["cap_nhat_luc", "sua_luc", "chenh_lech"]);

function chuoiGiaTri(x: unknown): string {
  if (x === null || x === undefined) return "—";
  if (typeof x === "string") return x;
  return JSON.stringify(x);
}

/** Các cột khác nhau giữa bản cũ và bản mới của 1 dòng nhật ký. */
export function khacBiet(
  cu: Record<string, unknown> | null | undefined,
  moi: Record<string, unknown> | null | undefined,
): ThayDoiCot[] {
  const khoa = new Set([...Object.keys(cu ?? {}), ...Object.keys(moi ?? {})]);
  const kq: ThayDoiCot[] = [];
  for (const k of [...khoa].sort()) {
    if (COT_BO_QUA.has(k)) continue;
    const a = chuoiGiaTri(cu?.[k]);
    const b = chuoiGiaTri(moi?.[k]);
    if (a !== b) kq.push({ cot: k, cu: a, moi: b });
  }
  return kq;
}

// ===================== Cài đặt =====================

/**
 * Đổi thứ tự 1 mục lên (-1) / xuống (+1) trong nhóm: trả các mục cần ghi `thu_tu` mới
 * (đánh lại 10, 20, 30… để không trùng). Ở đầu / cuối thì rỗng.
 */
export function doiThuTu(
  ds: ReadonlyArray<{ id: number; thu_tu: number }>,
  id: number,
  huong: -1 | 1,
): Array<{ id: number; thu_tu: number }> {
  const sx = [...ds].sort((a, b) => a.thu_tu - b.thu_tu || a.id - b.id);
  const i = sx.findIndex((m) => m.id === id);
  const j = i + huong;
  if (i < 0 || j < 0 || j >= sx.length) return [];
  [sx[i], sx[j]] = [sx[j], sx[i]];
  return sx
    .map((m, k) => ({ id: m.id, thu_tu: (k + 1) * 10, cu: m.thu_tu }))
    .filter((m) => m.thu_tu !== m.cu)
    .map(({ id: x, thu_tu }) => ({ id: x, thu_tu }));
}

/** Thứ tự cho mục mới: sau mục cuối. */
export function thuTuCuoi(ds: ReadonlyArray<{ thu_tu: number }>): number {
  return ds.reduce((m, x) => Math.max(m, x.thu_tu), 0) + 10;
}

/** Gợi ý hệ số quy đổi POS: mặt nạ "Hộp 4 miếng" / "/4ea" = 4, còn lại null (không gợi ý). */
export function goiYQuyDoiPos(sp: { quy_cach?: string | null; ten_hien_thi?: string }): number | null {
  const s = `${sp.quy_cach ?? ""} ${sp.ten_hien_thi ?? ""}`.toLowerCase();
  const m = s.match(/h[ộo]p\s*(\d+)\s*mi[ếe]ng|\/\s*(\d+)\s*ea\b/);
  if (!m) return null;
  const so = Number(m[1] ?? m[2]);
  return Number.isInteger(so) && so > 1 ? so : null;
}
