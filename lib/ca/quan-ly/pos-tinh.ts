/**
 * Hàm thuần đối chiếu tồn POS KiotViet với kho chung app Ca (#207 / W082).
 * Không dùng `exceljs` hay đọc DB để dùng chung an toàn ở cả client và server.
 */
import type { SanPham } from "@/lib/data/types";
import { chuanHoaTimKiem } from "@/lib/dinh-dang";
import type { TonHangSp } from "@/lib/ca/ton-hang";
import type { CauHinhSanPham, TonPosDong } from "./kho";

export interface DongDoiChieuPos {
  san_pham_id: string;
  ten: string;
  thuong_hieu: string;
  barcode: string | null;
  ma_hang_pos: string | null;
  ton_pos: number;
  he_so: number;
  ton_pos_quy_doi: number;
  quay: number;
  kho: number;
  tong_app: number;
  lech: number;
  chua_dem: boolean;
  cap_nhat_luc: string | null;
  cap_nhat_nguoi: string | null;
}

export interface MaPosKhongKhop {
  ma_hang: string;
  ton: number;
}

export interface KetQuaDoiChieuPos {
  dong: DongDoiChieuPos[];
  khongKhop: MaPosKhongKhop[];
}

export interface LocDoiChieuPos {
  chiLech?: boolean;
  thuongHieu?: string;
  tuKhoa?: string;
}

/**
 * Đối chiếu lô tồn POS mới nhất với tồn app từ `tonHang` và hệ số `so_cai_moi_don_vi_pos`.
 * Mã chưa có trong lô POS nhưng đã phát sinh/đếm trong app vẫn hiện với `ton_pos = 0`.
 */
export function tinhDoiChieuPos(
  loPos: readonly TonPosDong[],
  tonApp: ReadonlyMap<string, TonHangSp>,
  cauHinh: ReadonlyMap<string, CauHinhSanPham>,
  sanPham: readonly SanPham[],
): KetQuaDoiChieuPos {
  const mapSp = new Map<string, SanPham>(sanPham.map((sp) => [sp.id, sp]));
  // Dòng lô cũ lưu lúc danh sách sản phẩm chưa có mã (vd RUEM, JEEARA chỉ có trên bảng `san_pham`)
  // có `san_pham_id` rỗng: khớp lại theo mã hàng = id hoặc mã vạch, như lúc đọc file.
  const mapMa = new Map<string, string>();
  for (const sp of sanPham) {
    mapMa.set(chuanHoaTimKiem(sp.id), sp.id);
    if (sp.barcode && !mapMa.has(chuanHoaTimKiem(sp.barcode)))
      mapMa.set(chuanHoaTimKiem(sp.barcode), sp.id);
  }
  const mapPos = new Map<string, TonPosDong>();
  const khongKhop: MaPosKhongKhop[] = [];

  for (const row of loPos) {
    let id = row.san_pham_id && mapSp.has(row.san_pham_id) ? row.san_pham_id : undefined;
    if (!row.san_pham_id) {
      const khop = mapMa.get(chuanHoaTimKiem(row.ma_hang));
      if (khop && !mapPos.has(khop)) id = khop;
    }
    if (!id) {
      khongKhop.push({ ma_hang: row.ma_hang, ton: row.ton });
      continue;
    }
    mapPos.set(id, row);
  }

  const tatCaId = new Set<string>(mapPos.keys());
  for (const [id, t] of tonApp) {
    if (mapSp.has(id) && (!t.chuaDem || t.tong !== 0)) {
      tatCaId.add(id);
    }
  }

  const dong: DongDoiChieuPos[] = [];
  for (const id of tatCaId) {
    const sp = mapSp.get(id);
    if (!sp) continue;
    const pos = mapPos.get(id);
    const app = tonApp.get(id);
    const ch = cauHinh.get(id);
    const heSo = ch && ch.so_cai_moi_don_vi_pos >= 1 ? ch.so_cai_moi_don_vi_pos : 1;
    const tonPos = pos?.ton ?? 0;
    const tonPosQuyDoi = tonPos * heSo;
    const quay = app?.quay ?? 0;
    const kho = app?.kho ?? 0;
    const tongApp = app?.tong ?? 0;
    const lech = tongApp - tonPosQuyDoi;

    dong.push({
      san_pham_id: id,
      ten: sp.ten_hien_thi,
      thuong_hieu: sp.thuong_hieu,
      barcode: sp.barcode,
      ma_hang_pos: pos?.ma_hang ?? null,
      ton_pos: tonPos,
      he_so: heSo,
      ton_pos_quy_doi: tonPosQuyDoi,
      quay,
      kho,
      tong_app: tongApp,
      lech,
      chua_dem: app ? app.chuaDem : true,
      cap_nhat_luc: app?.capNhat?.luc ?? null,
      cap_nhat_nguoi: app?.capNhat?.nguoi ?? null,
    });
  }

  dong.sort((a, b) => {
    const aLech = a.lech !== 0 ? 1 : 0;
    const bLech = b.lech !== 0 ? 1 : 0;
    if (aLech !== bLech) return bLech - aLech;
    const absDiff = Math.abs(b.lech) - Math.abs(a.lech);
    if (absDiff !== 0) return absDiff;
    return a.ten.localeCompare(b.ten, "vi");
  });

  return { dong, khongKhop };
}

/** Lọc bảng đối chiếu theo chỉ mã lệch, thương hiệu, từ khóa tên / barcode / mã. */
export function locDoiChieuPos(
  dong: readonly DongDoiChieuPos[],
  loc: LocDoiChieuPos,
): DongDoiChieuPos[] {
  const tuKhoa = loc.tuKhoa ? chuanHoaTimKiem(loc.tuKhoa) : "";
  const thuongHieu = loc.thuongHieu?.trim() || "";

  return dong.filter((d) => {
    if (loc.chiLech && d.lech === 0) return false;
    if (thuongHieu && d.thuong_hieu !== thuongHieu) return false;
    if (tuKhoa) {
      const khop =
        chuanHoaTimKiem(d.ten).includes(tuKhoa) ||
        chuanHoaTimKiem(d.san_pham_id).includes(tuKhoa) ||
        (d.barcode ? chuanHoaTimKiem(d.barcode).includes(tuKhoa) : false) ||
        (d.ma_hang_pos ? chuanHoaTimKiem(d.ma_hang_pos).includes(tuKhoa) : false);
      if (!khop) return false;
    }
    return true;
  });
}
