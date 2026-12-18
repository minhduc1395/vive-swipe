/**
 * Thanh KPI doanh thu từng nhân viên (BOD 17/12). Hàm thuần, server và giao diện cùng dùng.
 *
 * Chính sách (thông báo ca id 3, "Chính sách bonus giờ công mới"; BOD 18/12: cộng dồn từ 11/12/2026):
 * - Mỗi 4.500.000đ doanh thu cộng dồn = 1 giờ công (mốc = bội số 4,5 triệu).
 * - Ca có doanh thu ≥ 4.500.000đ = thêm 2 giờ công.
 * - Mỗi mức chỉ tính một lần: 4,5tr đã tính cho ca đạt không tính lại vào cộng dồn.
 * - Doanh thu tính cho từng người.
 *
 * Doanh thu của người: 11–16/12 báo cáo ca thiếu nên lấy số nền từ KiotViet (`NEN_KPI`, chia theo
 * giờ trực trong lịch trực; hóa đơn ngoài giờ trực của ai thì không tính);
 * từ 17/12 cộng phiếu Giao ca / Kết ca đã hoàn tất. Phiếu Giao ca thuộc người mở ca theo lịch
 * trực, Kết ca thuộc người kết ca. Người lập phiếu không có trong lịch trực ngày đó (chủ shop
 * trực thay ngoài giờ) thì doanh thu đoạn đó không tính cho ai.
 */
import { tienGonTuKho, tongDoanhThuCa } from "./tinh";
import type { CaLichTruc, CaPhieu, CaTien } from "./types";

/** 1 mốc KPI. */
export const MOC_KPI = 4_500_000;
export const GIO_CONG_MOI_MOC = 1;
export const GIO_CONG_CA_DAT = 2;
export const NGAY_BAT_DAU_KPI = "2026-12-11";
/** Ngày cuối của số nền KiotViet; phiếu ca tính từ ngày sau. */
export const NGAY_CHOT_NEN_KPI = "2026-12-16";

/**
 * Doanh thu 11–16/12 theo KiotViet (khóa = id nhân viên), chia theo giờ trực:
 * - Như Ý: 11/12 kết ca 549k + 1.000k (HD000187 21:20, người kết ca) · 12/12 mở ca 2.618k
 *   · 16/12 kết ca 938k = 5.105.000
 * - Thùy Phương: 13/12 kết ca 1.006k · 14/12 kết ca 875k = 1.881.000
 * - Huyền Trang: 11/12 mở ca 734k · 13/12 mở ca 926k · 16/12 mở ca 790k = 2.450.000
 * - Lan Hương: 12/12 kết ca 938k · 15/12 760k = 1.698.000
 * HD000199 (14/12 15:13, 528k) rơi vào giờ trống giữa 2 ca nên không tính cho ai.
 */
export const NEN_KPI: Readonly<Record<string, number>> = {
  "0c015140-38c9-40e5-81b0-ad31d57498d8": 5_105_000, // Như Ý
  "c11c4509-3483-4629-8b25-8226c0e48f02": 1_881_000, // Thùy Phương
  "cd27df06-1208-4ef8-9f91-c1be7faf616d": 2_450_000, // Huyền Trang
  "383c328b-a506-4584-81f7-6c5f748d5d49": 1_698_000, // Lan Hương
};

/** Ngày đầu tiên tính doanh thu từ phiếu ca. */
export function ngayBatDauPhieuKpi(): string {
  const [y, m, d] = NGAY_CHOT_NEN_KPI.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

export interface DoanhThuNgay {
  ngay: string;
  soTien: number;
}

/**
 * Chia doanh thu phiếu (đã lọc: Giao ca / Kết ca hoàn tất, bản mới nhất) cho người theo lịch
 * trực. Trả về theo người → theo ngày (tăng dần).
 */
export function phanBoDoanhThu(
  phieu: readonly CaPhieu[],
  tien: Readonly<Record<string, Partial<CaTien> | undefined>>,
  lich: readonly CaLichTruc[],
  tuNgay = ngayBatDauPhieuKpi(),
): Map<string, DoanhThuNgay[]> {
  const theoNguoiNgay = new Map<string, Map<string, number>>();
  for (const p of phieu) {
    if (p.ngay < tuNgay) continue;
    if (p.loai !== "giao_ca" && p.loai !== "ket_ca") continue;
    const lichNgay = lich.filter((l) => l.ngay === p.ngay);
    if (!lichNgay.some((l) => l.nhan_vien_id === p.nguoi_lap)) continue; // ngoài lịch trực
    const vai = p.loai === "giao_ca" ? "mo_ca" : "ket_ca";
    const nguoiVai = lichNgay.filter((l) => l.vai === vai).map((l) => l.nhan_vien_id);
    const nguoi = nguoiVai.includes(p.nguoi_lap) ? p.nguoi_lap : (nguoiVai[0] ?? p.nguoi_lap);
    const soTien = tongDoanhThuCa(tienGonTuKho(tien[p.id]));
    const ngayMap = theoNguoiNgay.get(nguoi) ?? new Map<string, number>();
    ngayMap.set(p.ngay, (ngayMap.get(p.ngay) ?? 0) + soTien);
    theoNguoiNgay.set(nguoi, ngayMap);
  }
  const kq = new Map<string, DoanhThuNgay[]>();
  for (const [nguoi, ngayMap] of theoNguoiNgay) {
    kq.set(
      nguoi,
      [...ngayMap.entries()]
        .map(([ngay, soTien]) => ({ ngay, soTien }))
        .sort((a, b) => a.ngay.localeCompare(b.ngay)),
    );
  }
  return kq;
}

export interface MocDaDat {
  /** Số tiền của mốc (bội số MOC_KPI). */
  soTien: number;
  /** Ngày doanh thu cộng dồn vượt mốc này. */
  ngayDat: string;
  /** Vượt mốc ngay hôm nay: hiện ngôi sao. */
  homNay: boolean;
}

export interface KpiNguoi {
  /** Doanh thu cộng dồn tới hiện tại. */
  tong: number;
  /** Doanh thu hôm nay (từ phiếu đã đóng). */
  homNay: number;
  mocDaDat: MocDaDat[];
  /** Mốc kế tiếp phải đạt. */
  mocTiep: number;
  /** Còn thiếu tới mốc kế tiếp. */
  conThieu: number;
  /** Số ca có doanh thu ≥ 1 mốc. */
  soCaDat: number;
  /** Giờ công từ cộng dồn (đã trừ phần dùng cho ca đạt). */
  gioCongMoc: number;
  gioCongCa: number;
  tongGioCong: number;
}

/** Tính thanh KPI 1 người từ số nền + doanh thu theo ngày. */
export function tinhKpi(
  nen: number,
  theoNgay: readonly DoanhThuNgay[],
  homNay: string,
  ngayNen = NGAY_CHOT_NEN_KPI,
): KpiNguoi {
  const mocDaDat: MocDaDat[] = [];
  let tong = 0;
  const cong = (soTien: number, ngay: string) => {
    tong += Math.max(0, soTien);
    while ((mocDaDat.length + 1) * MOC_KPI <= tong) {
      mocDaDat.push({ soTien: (mocDaDat.length + 1) * MOC_KPI, ngayDat: ngay, homNay: ngay === homNay });
    }
  };
  cong(nen, ngayNen);
  for (const d of [...theoNgay].sort((a, b) => a.ngay.localeCompare(b.ngay))) cong(d.soTien, d.ngay);
  const mocTiep = (mocDaDat.length + 1) * MOC_KPI;
  const soCaDat = theoNgay.filter((d) => d.soTien >= MOC_KPI).length;
  // "Mỗi mức bonus chỉ tính một lần" (ví dụ chính sách: 18tr, 1 ca đạt = 2 + 3): mỗi ca đạt đã
  // dùng 1 mốc 4,5tr cho 2 giờ công, phần cộng dồn tính trên số còn lại.
  const gioCongMoc =
    Math.floor(Math.max(0, tong - soCaDat * MOC_KPI) / MOC_KPI) * GIO_CONG_MOI_MOC;
  const gioCongCa = soCaDat * GIO_CONG_CA_DAT;
  return {
    tong,
    homNay: theoNgay.filter((d) => d.ngay === homNay).reduce((s, d) => s + d.soTien, 0),
    mocDaDat,
    mocTiep,
    conThieu: mocTiep - tong,
    soCaDat,
    gioCongMoc,
    gioCongCa,
    tongGioCong: gioCongMoc + gioCongCa,
  };
}

/** Phần trăm (0–100) của `soTien` trên thang 0 → `mocTiep`. */
export function phanTram(soTien: number, mocTiep: number): number {
  if (mocTiep <= 0) return 0;
  return Math.min(100, Math.max(0, (soTien / mocTiep) * 100));
}
