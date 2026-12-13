/**
 * Chạy tự đóng phiếu + nhắc đóng ca (BOD 12/12) trên kho thật hoặc kho tạm.
 * Gọi từ cron `/api/cron/dong-ca` (mỗi 15 phút) và lúc nhân viên mở màn Ca (dự phòng khi cron chưa chạy).
 */
import type { KhoCa } from "./kho-ca";
import { ngayVN } from "./tinh";
import { congNgay, ngayNgan } from "./lich-truc";
import { canNhac, keHoachTuDong, keHoachTuDongTheoTheGioi, trongKhungNhac } from "./tu-dong-dong";
import { phieuCungTheGioi } from "./tai-khoan-thu";
import { guiEmailNhacDongCa } from "@/lib/email/nhac-dong-ca";

/** Đóng mọi phiếu hôm qua / hôm nay đã quá 22:00 mà còn nháp hoặc chờ nhận. Trả số phiếu đã đóng. */
export async function dongPhieuQuaHan(kho: KhoCa, bayGio: Date = new Date()): Promise<number> {
  const ngay = ngayVN(bayGio);
  const homQua = congNgay(ngay, -1);
  const [a, b, lich] = await Promise.all([
    kho.layPhieuTheoNgay(homQua),
    kho.layPhieuTheoNgay(ngay),
    kho.layLichTruc(homQua, ngay),
  ]);
  const phieu = [...a, ...b];
  // Không có phiếu nào cần đóng (trường hợp thường gặp khi mở app): khỏi đọc thêm danh sách nhân viên
  if (keHoachTuDong(phieu, lich, bayGio).length === 0) return 0;
  // Bảo mật 13/12: thế giới thật và thử tính riêng (người nhận mặc định không lẫn sang thế giới kia)
  const idThu = new Set((await kho.layNhanVien()).filter((n) => n.la_tai_khoan_thu).map((n) => n.id));
  let so = 0;
  for (const v of keHoachTuDongTheoTheGioi(phieu, lich, idThu, bayGio)) {
    try {
      if (await kho.capNhatPhieu(v.id, v.sua, v.khiTrangThai)) so += 1;
    } catch (e) {
      console.error("[Ca] Tự đóng phiếu lỗi", v.id, e);
    }
  }
  return so;
}

declare global {
  var __VIVE_CA_DA_NHAC__: Set<string> | undefined;
}

/**
 * 21:15–21:59: gửi email nhắc người chưa đóng ca (mỗi người 1 thư / ngày trên 1 máy chủ).
 * Ngoài khung giờ thì không làm gì.
 */
export async function guiNhacDongCa(
  kho: KhoCa,
  bayGio: Date = new Date(),
): Promise<{ gui: number; loi: number }> {
  const ngay = ngayVN(bayGio);
  if (!trongKhungNhac(ngay, bayGio)) return { gui: 0, loi: 0 };
  const [tatCaPhieu, lich, nhanVien] = await Promise.all([
    kho.layPhieuTheoNgay(ngay),
    kho.layLichTruc(ngay, ngay),
    kho.layNhanVien(),
  ]);
  const thu = new Set(nhanVien.filter((n) => n.la_tai_khoan_thu).map((n) => n.id));
  // Bảo mật 13/12: chỉ nhắc theo phiếu thế giới thật (phiếu của tài khoản thử không làm lệch việc nhắc)
  const phieu = phieuCungTheGioi(tatCaPhieu, false, thu);
  const tien = await kho.layTienNhieuPhieu(phieu.filter((p) => p.loai === "ket_ca").map((p) => p.id));
  const ten = Object.fromEntries(nhanVien.map((n) => [n.id, n.ten]));
  const daNhac = (globalThis.__VIVE_CA_DA_NHAC__ ??= new Set());
  const can = [...canNhac(ngay, phieu, tien, lich, (id) => thu.has(id))].filter(
    ([id]) => !daNhac.has(`${kho.loai}:${ngay}:${id}`),
  );
  if (can.length === 0) return { gui: 0, loi: 0 };
  const email = await kho.layEmailNhanVien(can.map(([id]) => id));
  let gui = 0;
  let loi = 0;
  for (const [id, viec] of can) {
    if (!email[id]) {
      loi += 1;
      continue;
    }
    const kq = await guiEmailNhacDongCa({ to: email[id], ten: ten[id] ?? "bạn", ngay: ngayNgan(ngay), viec });
    if (kq.ok) {
      gui += 1;
      daNhac.add(`${kho.loai}:${ngay}:${id}`);
    } else {
      loi += 1;
      console.error("[Ca] Gửi nhắc đóng ca lỗi", id, kq.error);
    }
  }
  return { gui, loi };
}
