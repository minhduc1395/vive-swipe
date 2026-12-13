/**
 * Tự đóng phiếu ca và nhắc qua email (BOD 12/12). Hàm thuần, không đọc DB.
 *
 * - Quầy đóng cố định 21:00 (giờ VN). 21:15 nhắc người chưa đóng ca. 22:00 (1 tiếng sau giờ
 *   đóng) mọi phiếu còn nháp tự chuyển "xong" với dữ liệu đã lưu trên server.
 * - Giao ca chưa ai bấm Nhận: mặc định đồng ý (người trực kết ca nhận).
 * - Sau 22:00 nhân viên không sửa phiếu của ngày đó nữa, chỉ quản trị sửa.
 */
import { tongDoanhThuCa } from "./tinh";
import type { CaLichTruc, CaPhieu, CaTien } from "./types";
import type { SuaPhieu } from "./kho-ca";
import { phieuCungTheGioi } from "./tai-khoan-thu";

export const GIO_DONG_QUAY = "21:00";
export const GIO_NHAC_DONG_CA = "21:15";
export const GIO_TU_DONG = "22:00";

/** Mốc giờ VN (UTC+7, không đổi giờ) của 1 ngày "YYYY-MM-DD". */
export function mocVN(ngay: string, gio: string): Date {
  return new Date(`${ngay}T${gio}:00+07:00`);
}

const ms = (t: Date | string | number) => new Date(t).getTime();

/** Đã quá giờ tự đóng của ngày `ngay` chưa. */
export function quaGioTuDong(ngay: string, bayGio: Date | string | number = Date.now()): boolean {
  // e2e chạy giờ thật: tắt để test buổi tối không bị khoá (playwright.config)
  if (process.env.NEXT_PUBLIC_CA_TAT_TU_DONG === "1") return false;
  return ms(bayGio) >= mocVN(ngay, GIO_TU_DONG).getTime();
}

/** Đang trong khung gửi nhắc (21:15 tới trước 22:00). */
export function trongKhungNhac(ngay: string, bayGio: Date | string | number = Date.now()): boolean {
  const t = ms(bayGio);
  return t >= mocVN(ngay, GIO_NHAC_DONG_CA).getTime() && t < mocVN(ngay, GIO_TU_DONG).getTime();
}

/**
 * Phiếu do hệ thống tự đóng: nhân viên không còn hoàn tất được sau 22:00, nên mốc hoàn tất
 * (hoặc nhận ca) từ 22:00 trở đi là do tự đóng.
 */
export function laTuDong(p: Pick<CaPhieu, "ngay" | "trang_thai" | "hoan_tat_luc" | "nhan_luc" | "loai">): boolean {
  if (p.trang_thai !== "xong") return false;
  const moc = p.loai === "giao_ca" ? p.nhan_luc : p.hoan_tat_luc;
  return Boolean(moc) && quaGioTuDong(p.ngay, moc!);
}

/** Người mặc định nhận ca giao chưa ai bấm Nhận: người trực kết ca, rồi người lập kết ca, rồi chính người giao. */
export function nguoiNhanMacDinh(giao: CaPhieu, cungNgay: readonly CaPhieu[], lich: readonly CaLichTruc[]): string {
  const theoLich = lich.find((l) => l.ngay === giao.ngay && l.vai === "ket_ca" && l.nhan_vien_id !== giao.nguoi_lap);
  if (theoLich) return theoLich.nhan_vien_id;
  const ket = cungNgay
    .filter((p) => p.loai === "ket_ca" && p.trang_thai !== "huy" && p.nguoi_lap !== giao.nguoi_lap)
    .sort((a, b) => b.tao_luc.localeCompare(a.tao_luc))[0];
  return ket?.nguoi_lap ?? giao.nguoi_lap;
}

export interface ViecDong {
  id: string;
  sua: SuaPhieu;
  khiTrangThai: CaPhieu["trang_thai"];
}

/** Các phiếu cần tự đóng (đã quá 22:00 của ngày phiếu). */
export function keHoachTuDong(
  phieu: readonly CaPhieu[],
  lich: readonly CaLichTruc[],
  bayGio: Date | string | number = Date.now(),
): ViecDong[] {
  const luc = new Date(bayGio).toISOString();
  const kq: ViecDong[] = [];
  for (const p of phieu) {
    if (!quaGioTuDong(p.ngay, bayGio)) continue;
    const cungNgay = phieu.filter((x) => x.ngay === p.ngay);
    if (p.trang_thai === "nhap" && p.loai !== "giao_ca") {
      kq.push({ id: p.id, sua: { trang_thai: "xong", hoan_tat_luc: luc }, khiTrangThai: "nhap" });
    } else if (p.trang_thai === "nhap" && p.loai === "giao_ca") {
      kq.push({
        id: p.id,
        sua: { trang_thai: "xong", hoan_tat_luc: luc, nguoi_nhan: nguoiNhanMacDinh(p, cungNgay, lich), nhan_luc: luc },
        khiTrangThai: "nhap",
      });
    } else if (p.trang_thai === "cho_nhan") {
      // Trigger DB chỉ cho bước nhận ca đổi trang_thai / nguoi_nhan / nhan_luc
      kq.push({
        id: p.id,
        sua: { trang_thai: "xong", nguoi_nhan: nguoiNhanMacDinh(p, cungNgay, lich), nhan_luc: luc },
        khiTrangThai: "cho_nhan",
      });
    }
  }
  return kq;
}

/**
 * Kế hoạch tự đóng tính riêng từng "thế giới" (bảo mật 13/12): phiếu thật và phiếu của tài khoản
 * thử không dùng chung người nhận mặc định. Lịch trực chỉ có nhân viên thật nên thế giới thử không
 * dùng lịch (người nhận mặc định = người lập kết ca thử, rồi chính người giao).
 */
export function keHoachTuDongTheoTheGioi(
  phieu: readonly CaPhieu[],
  lich: readonly CaLichTruc[],
  idThu: ReadonlySet<string>,
  bayGio: Date | string | number = Date.now(),
): ViecDong[] {
  const lichThat = lich.filter((l) => !idThu.has(l.nhan_vien_id));
  return [
    ...keHoachTuDong(phieuCungTheGioi(phieu, false, idThu), lichThat, bayGio),
    ...keHoachTuDong(phieuCungTheGioi(phieu, true, idThu), [], bayGio),
  ];
}

const TEN_LOAI: Record<CaPhieu["loai"], string> = { mo_ca: "Mở ca", giao_ca: "Giao ca", ket_ca: "Kết ca" };

/**
 * Ai cần nhắc lúc 21:15 và vì sao: phiếu còn nháp (người lập), chưa có Kết ca (người trực kết ca),
 * Kết ca có tổng tiền bằng 0 (người lập, thường là quên nhập). Bỏ phiếu và người của tài khoản thử.
 */
export function canNhac(
  ngay: string,
  phieu: readonly CaPhieu[],
  tien: readonly Pick<CaTien, "phieu_id" | "tien_mat_pos" | "the_pos" | "chuyen_khoan_pos" | "vi_khac_pos" | "hoan_tien_pos">[],
  lich: readonly CaLichTruc[],
  laThu: (id: string) => boolean = () => false,
): Map<string, string[]> {
  const kq = new Map<string, string[]>();
  const them = (id: string, viec: string) => {
    if (laThu(id)) return;
    const ds = kq.get(id) ?? [];
    if (!ds.includes(viec)) ds.push(viec);
    kq.set(id, ds);
  };
  const homNay = phieu.filter((p) => p.ngay === ngay && p.trang_thai !== "huy");
  for (const p of homNay) {
    if (p.trang_thai === "nhap") them(p.nguoi_lap, `Phiếu ${TEN_LOAI[p.loai]} chưa hoàn tất`);
  }
  const ket = homNay.filter((p) => p.loai === "ket_ca");
  if (ket.length === 0) {
    for (const l of lich) if (l.ngay === ngay && l.vai === "ket_ca") them(l.nhan_vien_id, "Chưa lập phiếu Kết ca");
  }
  const tienTheoPhieu = new Map(tien.map((t) => [t.phieu_id, t]));
  for (const p of ket) {
    const t = tienTheoPhieu.get(p.id);
    if (!t || tongDoanhThuCa(t) === 0) them(p.nguoi_lap, "Phiếu Kết ca chưa có tiền (đang là 0đ)");
  }
  return kq;
}
