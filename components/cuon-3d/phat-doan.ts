import { khungTuP } from "./phat-khung";

/**
 * Phát theo đoạn trên điện thoại (BOD 06/12): thay vì hình bám từng pixel cuộn (giật khi máy giải mã không kịp nhịp tay),
 * chuỗi khung được cắt thành các đoạn ngắn giữa những điểm nghỉ. Mỗi lần vuốt phát đúng 1 đoạn, chạy theo thời gian
 * (tốc độ cố định như video), không phụ thuộc tốc độ cuộn; đang phát thì bỏ qua tín hiệu cuộn, phát xong mới nhận lần vuốt kế.
 */
export type MocDoan = { p: number; chu?: number };
export type CauHinhDoan = {
  /** số lần vẽ mỗi giây khi phát */
  fps: number;
  /** số khung của chuỗi đi qua mỗi giây: thời lượng đoạn = số khung / toc_do, kẹp trong [t_min, t_max] */
  toc_do: number;
  t_min: number;
  t_max: number;
  /** quãng cuộn (px) tính là 1 lần vuốt */
  nguong: number;
  /** quãng cuộn dư sau điểm nghỉ cuối (theo số bước giữa 2 điểm nghỉ) */
  du_cuoi: number;
  /** điểm nghỉ theo tiến trình cảnh (tăng dần, đầu 0, cuối 1); chu = tiến trình chữ nếu khác mốc tự nhiên */
  moc: MocDoan[];
};
export type LichDoan = { T: number; khung: number[] };

const kep01 = (v: number) => Math.max(0, Math.min(1, v));
/** Vào, ra êm nhưng không quá chậm ở 2 đầu (chuỗi khung vốn đã dựng có nhịp). */
export const nhipDoan = (u: number) => { u = kep01(u); return 0.35 * u + 0.65 * u * u * (3 - 2 * u); };

/** Khung của từng điểm nghỉ (tăng dần nghiêm ngặt, đầu = 0, cuối = khung cuối). */
export function khungMoc(pKhung: number[], moc: MocDoan[]): number[] {
  const n = pKhung.length, ra: number[] = [];
  moc.forEach((m, i) => {
    let f = i === 0 ? 0 : i === moc.length - 1 ? n - 1 : Math.round(khungTuP(pKhung, m.p));
    if (ra.length) f = Math.max(f, ra[ra.length - 1] + 1);
    ra.push(Math.min(n - 1, f));
  });
  return ra;
}

/** Lịch phát 1 đoạn từ khung f0 tới f1 (f1 > f0): khung vẽ ở từng nhịp 1/fps giây. Phát ngược = đảo mảng. */
export function lichDoan(f0: number, f1: number, o: Pick<CauHinhDoan, "fps" | "toc_do" | "t_min" | "t_max">): LichDoan {
  const so = Math.max(1, f1 - f0);
  const T = Math.max(o.t_min, Math.min(o.t_max, so / o.toc_do));
  const nhip = Math.max(2, Math.round(T * o.fps));
  const khung: number[] = [];
  for (let j = 0; j <= nhip; j++) khung.push(f0 + Math.round(so * nhipDoan(j / nhip)));
  khung[0] = f0; khung[nhip] = f1;
  return { T, khung };
}

/** 1 lần vuốt: +1 (đoạn kế), −1 (đoạn trước), 0 (chưa đủ quãng hoặc hết đoạn). lech = cuộn hiện tại − cuộn lúc sẵn sàng. */
export function huongVuot(lech: number, nguong: number, k: number, soMoc: number): -1 | 0 | 1 {
  if (lech > nguong && k < soMoc - 1) return 1;
  if (lech < -nguong && k > 0) return -1;
  return 0;
}

/**
 * Vị trí cuộn (px, tính từ đầu khối) của điểm nghỉ k. quang = quãng cuộn mà khối còn dính kín màn hình.
 * duCuoi: quãng dư sau điểm nghỉ cuối, tính theo số "bước" (0,6 = 60% khoảng cách 2 điểm nghỉ): vuốt mạnh ở đoạn cuối
 * thì khối chưa trôi khỏi màn hình khi đoạn còn đang phát, và khách có một nhịp dừng ở hình kết trước khi sang phần dưới.
 */
export const viTriMoc = (k: number, soMoc: number, quang: number, duCuoi = 0) => (k * quang) / Math.max(1e-9, soMoc - 1 + duCuoi);

/** Điểm nghỉ ứng với vị trí cuộn trong khối (khi vào giữa khối: khôi phục vị trí cuộn, quay lại trang). */
export const mocTheoCuon = (tienTrinhCuon: number, soMoc: number, duCuoi = 0) =>
  Math.max(0, Math.min(soMoc - 1, Math.round(kep01(tienTrinhCuon) * (soMoc - 1 + duCuoi))));

/**
 * Tiến trình chữ tại khung i đang ở giữa điểm nghỉ c và c + 1: theo mốc tự nhiên x của khung, nắn tuyến tính để tại 2 điểm nghỉ
 * chữ đúng bằng chu[c], chu[c + 1] (không có mốc `chu` riêng thì trả đúng x).
 */
export function chuTaiKhung(x: number, tuNhien: [number, number], chu: [number, number]): number {
  const [a0, b0] = tuNhien, [a1, b1] = chu;
  if (b0 - a0 < 1e-9) return a1;
  return a1 + ((x - a0) * (b1 - a1)) / (b0 - a0);
}
