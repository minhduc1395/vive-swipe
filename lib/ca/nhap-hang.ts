/**
 * Hàm thuần cho màn nhập hàng của app "Ca làm việc" (WEB-023 J3, BOD 08/12):
 * tìm sản phẩm khi gõ nhãn, đơn vị đếm, danh sách "Đã nhập", nhãn nơi nhập.
 * Không đọc DB, không đọc giờ hệ thống trừ khi người gọi không truyền mốc giờ.
 */
import { chuanHoaTimKiem } from "@/lib/dinh-dang";
import { conSuaDuoc, dongMoiNhat } from "./tinh";
import type { BangDong, CheDoDem, ChieuXuatNhap, LoaiHangLoi } from "./types";

export const SO_GOI_Y_NHAP = 12;

/** Ảnh hàng lỗi sau khi nén ở máy (canvas, JPEG): tối đa 300 KB. */
export const ANH_TOI_DA_BYTE = 300 * 1024;

export interface SanPhamNhap {
  id: string;
  ten_hien_thi: string;
  ten_goc?: string | null;
  thuong_hieu: string;
  barcode: string | null;
  quy_cach?: string | null;
  danh_muc?: string;
  anh?: string | null;
}

function soSanhTen(a: SanPhamNhap, b: SanPhamNhap): number {
  return a.ten_hien_thi.localeCompare(b.ten_hien_thi, "vi", { sensitivity: "base" });
}

/**
 * Tìm sản phẩm để nhập (gõ tên thương hiệu hoặc phần bất kỳ của tên, không dấu, barcode).
 * - Dưới 2 ký tự: rỗng.
 * - Gõ đúng tên 1 nhãn: mọi sản phẩm của nhãn đó, sắp theo tên (không cắt).
 * - Còn lại: mỗi từ phải có trong nhãn / tên hiển thị / tên gốc / barcode; sản phẩm có nhãn
 *   bắt đầu bằng từ đầu tiên lên trước, rồi theo nhãn, theo tên; tối đa 12.
 */
export function timSanPhamNhap<T extends SanPhamNhap>(ds: readonly T[], chuoi: string): T[] {
  const q = chuanHoaTimKiem(chuoi ?? "").replace(/\s+/g, " ");
  if (q.length < 2) return [];

  const dungNhan = ds.filter((sp) => chuanHoaTimKiem(sp.thuong_hieu) === q);
  if (dungNhan.length > 0) return [...dungNhan].sort(soSanhTen);

  const tu = q.split(" ").filter(Boolean);
  const kq = ds.filter((sp) => {
    const noi = chuanHoaTimKiem(
      [sp.thuong_hieu, sp.ten_hien_thi, sp.ten_goc ?? "", sp.barcode ?? ""].join(" "),
    );
    return tu.every((t) => noi.includes(t));
  });
  const nhanTruoc = (sp: T) => (chuanHoaTimKiem(sp.thuong_hieu).startsWith(tu[0]) ? 0 : 1);
  return kq
    .sort(
      (a, b) =>
        nhanTruoc(a) - nhanTruoc(b) ||
        a.thuong_hieu.localeCompare(b.thuong_hieu, "vi", { sensitivity: "base" }) ||
        soSanhTen(a, b),
    )
    .slice(0, SO_GOI_Y_NHAP);
}

export type DonViDem = "cái" | "hũ" | "sp";

/** Quy cách chỉ có khối lượng / dung tích (vd "120g", "270 g", "100ml"). */
const CHI_G_ML = /^\s*\d+(?:[.,]\d+)?\s*(?:g|gr|ml)\s*$/i;

/**
 * Đơn vị đếm (BOD 08/12): mặt nạ giấy đếm theo CÁI (miếng), hộp 4 miếng = 4 cái;
 * mặt nạ dạng hũ rửa (quy cách chỉ có g/ml) đếm theo hũ; còn lại theo sản phẩm.
 */
export function donViDem(sp: Pick<SanPhamNhap, "danh_muc" | "quy_cach">): DonViDem {
  if (sp.danh_muc !== "mat-na") return "sp";
  if (sp.quy_cach && CHI_G_ML.test(sp.quy_cach)) return "hũ";
  return "cái";
}

/** Câu nhắc cạnh ô số khi đếm theo cái. */
export function nhacDonVi(dv: DonViDem): string | null {
  return dv === "cái" ? "Đếm từng miếng, hộp 4 miếng = 4 cái" : null;
}

// ===================== Nơi nhập =====================

/** Màn nhập: 3 bảng, mỗi bảng có "nơi" riêng (chế độ đếm / chiều / loại lỗi). */
export type CheDoNhap =
  | { bang: "ca_dem_hang"; noi: CheDoDem }
  | { bang: "ca_xuat_nhap_kho"; noi: Extract<ChieuXuatNhap, "ra_ke" | "nhap_kho"> }
  | { bang: "ca_hang_loi"; noi: LoaiHangLoi };

export const TEN_CHE_DO_DEM: Record<CheDoDem, string> = {
  ke: "Quầy",
  kho: "Kho",
  kiem_ke: "Kiểm kê",
};

export const TEN_CHIEU: Record<ChieuXuatNhap, string> = {
  ra_ke: "Lấy ra kệ",
  nhap_kho: "Nhận hàng",
  tra_nhan: "Trả nhãn",
};

export const TEN_LOAI_LOI: Record<LoaiHangLoi, string> = {
  hong_tai_quay: "Hỏng tại quầy",
  loi_nsx: "Lỗi NSX",
  khach_tra: "Khách trả",
  tester: "Tester",
};

/** Nhãn nơi nhập hiện ở hộp xác nhận. */
export function tenNoiNhap(c: CheDoNhap): string {
  if (c.bang === "ca_dem_hang") return `Đếm hàng · ${TEN_CHE_DO_DEM[c.noi]}`;
  if (c.bang === "ca_xuat_nhap_kho") return TEN_CHIEU[c.noi];
  return `Hàng lỗi · ${TEN_LOAI_LOI[c.noi]}`;
}

/** Số nhỏ nhất được nhập: đếm hàng cho 0 (hết hàng), các bảng khác từ 1 (ràng buộc DB). */
export function soToiThieu(bang: BangDong): number {
  return bang === "ca_dem_hang" ? 0 : 1;
}

/** Ô số (chuỗi) → số nguyên hợp lệ, hoặc null khi trống / dưới mức tối thiểu. Không điền sẵn. */
export function docSoLuong(chuoi: string, bang: BangDong): number | null {
  const t = chuoi.trim();
  if (!/^\d{1,6}$/.test(t)) return null;
  const n = Number(t);
  return n >= soToiThieu(bang) ? n : null;
}

// ===================== Danh sách "Đã nhập" =====================

export interface DongNhapToiThieu {
  id: number;
  san_pham_id: string;
  so_luong: number;
  nguoi: string;
  luc: string;
  thay_cho: number | null;
  phieu_id?: string | null;
  che_do?: CheDoDem;
  chieu?: ChieuXuatNhap;
  loai?: LoaiHangLoi;
}

/** Dòng thuộc đúng màn đang mở (cùng nơi, cùng phiếu nếu mở từ phiếu). */
export function dongCuaMan<T extends DongNhapToiThieu>(
  ds: readonly T[],
  c: CheDoNhap,
  phieuId?: string | null,
): T[] {
  return ds.filter((d) => {
    if (c.bang === "ca_dem_hang") {
      if (d.che_do !== c.noi) return false;
      return phieuId ? d.phieu_id === phieuId : true;
    }
    if (c.bang === "ca_xuat_nhap_kho") return d.chieu === c.noi;
    return true;
  });
}

export interface DongDaNhap<T> {
  dong: T;
  /** Dòng mới hơn đã thay dòng này (gạch ngang "Đã thay lúc hh:mm"). */
  thayBoi: T | null;
}

/** "Đã nhập": mới nhất lên đầu; dòng đã bị thay kèm dòng thay nó. */
export function danhSachDaNhap<T extends DongNhapToiThieu>(ds: readonly T[]): DongDaNhap<T>[] {
  const thay = new Map<number, T>();
  for (const d of ds) if (d.thay_cho !== null) thay.set(d.thay_cho, d);
  return [...ds]
    .sort((a, b) => b.luc.localeCompare(a.luc) || b.id - a.id)
    .map((dong) => ({ dong, thayBoi: thay.get(dong.id) ?? null }));
}

/** Số sản phẩm khác nhau đã đếm (chỉ dòng mới nhất). */
export function soSanPhamDaDem(ds: readonly DongNhapToiThieu[]): number {
  return new Set(dongMoiNhat(ds).map((d) => d.san_pham_id)).size;
}

/** Lần nhập mới nhất của từng sản phẩm (cho chip "Đã đếm hh:mm · N"). */
export function lanNhapCuoi<T extends DongNhapToiThieu>(ds: readonly T[]): Map<string, T> {
  const kq = new Map<string, T>();
  for (const d of dongMoiNhat(ds)) {
    const cu = kq.get(d.san_pham_id);
    if (!cu || d.luc > cu.luc) kq.set(d.san_pham_id, d);
  }
  return kq;
}

/** Dòng còn sửa tại chỗ được: của mình, chưa bị thay, trong 15 phút. */
export function dongConSua(
  d: DongNhapToiThieu,
  toi: string,
  biThay: boolean,
  bayGio: Date | string | number = Date.now(),
): boolean {
  return d.nguoi === toi && !biThay && conSuaDuoc(d.luc, bayGio);
}
