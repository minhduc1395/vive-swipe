/**
 * Gom mục Lịch sử thành nhóm (BOD 12/12): cùng ngày + cùng người + cùng loại (và kiểu:
 * chế độ đếm, chiều, loại lỗi) thì chung 1 nhóm, bấm vào mới mở chi tiết.
 * Phiếu luôn đứng riêng; nhóm chỉ lập khi có từ 2 mục trở lên.
 */
import type { MucLichSu } from "./tinh";

export interface NhomLichSu {
  khoa: string;
  /** Mục trong nhóm, giữ thứ tự đầu vào (mới nhất trước). */
  muc: MucLichSu[];
  /** Lúc sớm nhất và muộn nhất trong nhóm. */
  dau: string;
  cuoi: string;
  /** Số sản phẩm khác nhau trong nhóm. */
  soSanPham: number;
  /** Số mục đã có bản mới thay. */
  soBiThay: number;
}

export type DongLichSuGom = { loai: "muc"; muc: MucLichSu } | { loai: "nhom"; nhom: NhomLichSu };

export function khoaNhomLichSu(m: MucLichSu): string | null {
  if (m.loai === "phieu") return null;
  return `${m.ngay}|${m.loai}|${m.kieu}|${m.nguoi}`;
}

/**
 * Gom danh sách mục (đã sắp mới nhất trước). Nhóm nằm ở chỗ mục mới nhất của nó;
 * thứ tự các mục khác giữ nguyên.
 */
export function gomLichSu(ds: readonly MucLichSu[]): DongLichSuGom[] {
  const theoKhoa = new Map<string, MucLichSu[]>();
  for (const m of ds) {
    const k = khoaNhomLichSu(m);
    if (!k) continue;
    const nhom = theoKhoa.get(k) ?? [];
    nhom.push(m);
    theoKhoa.set(k, nhom);
  }
  const kq: DongLichSuGom[] = [];
  const daDat = new Set<string>();
  for (const m of ds) {
    const k = khoaNhomLichSu(m);
    const nhom = k ? theoKhoa.get(k)! : null;
    if (!k || !nhom || nhom.length < 2) {
      kq.push({ loai: "muc", muc: m });
      continue;
    }
    if (daDat.has(k)) continue;
    daDat.add(k);
    let dau = nhom[0].luc;
    let cuoi = nhom[0].luc;
    for (const x of nhom) {
      if (x.luc < dau) dau = x.luc;
      if (x.luc > cuoi) cuoi = x.luc;
    }
    kq.push({
      loai: "nhom",
      nhom: {
        khoa: k,
        muc: nhom,
        dau,
        cuoi,
        soSanPham: new Set(nhom.map((x) => x.sanPhamId).filter(Boolean)).size,
        soBiThay: nhom.filter((x) => x.biThay).length,
      },
    });
  }
  return kq;
}
