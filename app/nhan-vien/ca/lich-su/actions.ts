"use server";

/**
 * Server Actions màn Lịch sử (#195 J4, HR-006 mục 3.9).
 * - Staff: phiếu + các lần nhập hàng 7 ngày gần nhất, chỉ xem; không thấy dữ liệu tài khoản thử.
 * - Quản trị: mọi ngày (lọc ngày, người, loại), nhật ký sửa, bình luận.
 */
import { laySanPhamCaServer } from "@/lib/ca/san-pham-server";
import { ngayVN } from "@/lib/ca/tinh";
import { congNgay, laNgayHopLe } from "@/lib/ca/lich-truc";
import { laPhieuThu, thayDuLieuThu } from "@/lib/ca/tai-khoan-thu";
import { BANG_DONG } from "@/lib/ca/types";
import type { KetQuaCa } from "../actions";
import { LoiNhapQuanLy, chayQuanLy, loiCa, trongDsQL, xongCa } from "@/lib/ca/quan-ly/chay";
import {
  LOAI_LICH_SU,
  SO_NGAY_LICH_SU_STAFF,
  SO_NGAY_TOI_DA,
  gopLichSu,
  khacBiet,
  khoangMacDinh,
  trongHanXemStaff,
  type LoaiLichSu,
  type MucLichSu,
  type ThayDoiCot,
} from "@/lib/ca/quan-ly/tinh";
import { chiTietPhieu, linkAnh, type ChiTietPhieu } from "@/lib/ca/quan-ly/chi-tiet";
import { locTienNhap, thieuCuaPhieu, tienKhacServer } from "@/lib/ca/nhap-may";
import { laTuDong } from "@/lib/ca/tu-dong-dong";

export interface LocLichSu {
  tu?: string;
  den?: string;
  loai?: LoaiLichSu | "";
  nguoi?: string;
}

export interface LichSu {
  tu: string;
  den: string;
  laQuanTri: boolean;
  /** id nhân viên đang xem (W097: người lập phiếu mới thấy nút gửi yêu cầu sửa). */
  toiId: string;
  muc: MucLichSu[];
  /** id nhân viên → tên (chỉ người có trong danh sách). */
  ten: Record<string, string>;
  /** id sản phẩm → "Nhãn · Tên". */
  tenSp: Record<string, string>;
  /** Link mở ảnh hàng lỗi (tham chiếu → link). */
  linkAnh: Record<string, string>;
  /** Danh sách người để lọc (chỉ quản trị). */
  nhanVien: Array<{ id: string; ten: string; laThu: boolean }>;
  idThu: string[];
}

const SO_MUC_TOI_DA = 1500;

export async function actionLichSu(
  token: string | null,
  loc?: LocLichSu,
): Promise<KetQuaCa<LichSu>> {
  return chayQuanLy(token, "nhan_vien", async (nv, kho, ql) => {
    const laQuanTri = nv.vaiTro === "quan_tri";
    const homNay = ngayVN();
    let { tu, den } = khoangMacDinh(homNay, SO_NGAY_LICH_SU_STAFF);
    let loai: LoaiLichSu | null = null;
    let nguoi: string | null = null;
    if (laQuanTri) {
      if (loc?.tu) tu = loc.tu;
      if (loc?.den) den = loc.den;
      if (!laNgayHopLe(tu) || !laNgayHopLe(den)) throw new LoiNhapQuanLy("Ngày không hợp lệ");
      if (tu > den) throw new LoiNhapQuanLy("Ngày bắt đầu sau ngày kết thúc");
      if (congNgay(tu, SO_NGAY_TOI_DA - 1) < den)
        throw new LoiNhapQuanLy(`Chỉ xem tối đa ${SO_NGAY_TOI_DA} ngày một lần`);
      if (loc?.loai) loai = trongDsQL(loc.loai, LOAI_LICH_SU, "Loại");
      if (loc?.nguoi) {
        if (typeof loc.nguoi !== "string" || loc.nguoi.length > 64)
          throw new LoiNhapQuanLy("Người không hợp lệ");
        nguoi = loc.nguoi;
      }
    }
    const [phieu, dem, xuatNhap, loi, dsNv] = await Promise.all([
      ql.layPhieuKhoang(tu, den),
      ql.layDongKhoang("ca_dem_hang", tu, den),
      ql.layDongKhoang("ca_xuat_nhap_kho", tu, den),
      ql.layDongKhoang("ca_hang_loi", tu, den),
      kho.layNhanVien(),
    ]);
    const idThu = new Set(dsNv.filter((x) => x.la_tai_khoan_thu).map((x) => x.id));
    const xem = { id: nv.id, laQuanTri, laThu: idThu.has(nv.id) };
    const thayThu = thayDuLieuThu(xem);
    const muc = gopLichSu({ phieu, dem, xuatNhap, loi }, { idThu, thayThu, loai, nguoi }).slice(
      0,
      SO_MUC_TOI_DA,
    );

    // BOD 13/12: phiếu đã chốt mà thiếu tiền / mục bắt buộc / có số nháp từ máy thì hiện rõ
    const idPhieu = muc.filter((m) => m.loai === "phieu").map((m) => m.id);
    if (idPhieu.length > 0) {
      const [tienDs, mucCl, nhapMayDs] = await Promise.all([
        kho.layTienNhieuPhieu(idPhieu),
        ql.layChecklistTatCa(),
        kho.layNhapMay(idPhieu).catch(() => []),
      ]);
      const tienTheo = new Map(tienDs.map((t) => [t.phieu_id, t]));
      const phieuTheo = new Map(phieu.map((p) => [p.id, p]));
      for (const m of muc) {
        const p = m.loai === "phieu" ? phieuTheo.get(m.id) : undefined;
        if (!p) continue;
        const tien = tienTheo.get(p.id) ?? null;
        const coNhapMay = nhapMayDs.some(
          (n) => n.phieu_id === p.id && (!n.du_lieu.tien || tienKhacServer(locTienNhap(n.du_lieu.tien) ?? {}, tien)),
        );
        m.thieu = thieuCuaPhieu(p, tien, mucCl, { tuDong: laTuDong(p), coNhapMay });
      }
    }

    const tenTatCa: Record<string, string> = {};
    for (const x of dsNv) tenTatCa[x.id] = x.ten;
    tenTatCa[nv.id] = nv.ten;
    const ten: Record<string, string> = {};
    const tenSp: Record<string, string> = {};
    const anh: Record<string, string> = {};
    const spTheoId = new Map((await laySanPhamCaServer()).map((s) => [s.id, s]));
    for (const m of muc) {
      ten[m.nguoi] = tenTatCa[m.nguoi] ?? "Nhân viên";
      if (m.sanPhamId && !tenSp[m.sanPhamId]) {
        const s = spTheoId.get(m.sanPhamId);
        tenSp[m.sanPhamId] = s ? `${s.thuong_hieu} · ${s.ten_hien_thi}` : m.sanPhamId;
      }
      if (m.loai === "loi") {
        for (const a of m.anh) {
          const l = await linkAnh(kho, a);
          if (l) anh[a] = l;
        }
      }
    }
    return xongCa({
      tu,
      den,
      laQuanTri,
      toiId: nv.id,
      muc,
      ten,
      tenSp,
      linkAnh: anh,
      nhanVien: laQuanTri
        ? dsNv.map((x) => ({ id: x.id, ten: x.ten, laThu: x.la_tai_khoan_thu }))
        : [],
      idThu: thayThu ? [...idThu] : [],
    });
  });
}

export interface ChiTietPhieuXem extends ChiTietPhieu {
  ten: Record<string, string>;
  laThu: boolean;
}

/** Xem 1 phiếu (chỉ đọc). Staff: phiếu 7 ngày gần nhất, không phải phiếu tài khoản thử. */
export async function actionChiTietPhieu(
  token: string | null,
  id: string,
): Promise<KetQuaCa<ChiTietPhieuXem>> {
  return chayQuanLy(token, "nhan_vien", async (nv, kho, ql) => {
    if (typeof id !== "string" || id.length > 64) throw new LoiNhapQuanLy("Mã phiếu không hợp lệ");
    const p = await kho.layPhieu(id);
    if (!p) return loiCa("khong_tim_thay", "Không tìm thấy phiếu");
    const laQuanTri = nv.vaiTro === "quan_tri";
    const dsNv = await kho.layNhanVien();
    const idThu = new Set(dsNv.filter((x) => x.la_tai_khoan_thu).map((x) => x.id));
    const laThu = laPhieuThu(p, idThu);
    if (!laQuanTri) {
      const thayThu = thayDuLieuThu({ id: nv.id, laQuanTri, laThu: idThu.has(nv.id) });
      if (!trongHanXemStaff(p.ngay, ngayVN()) || (laThu && !thayThu))
        return loiCa("khong_tim_thay", "Không tìm thấy phiếu");
    }
    const ct = await chiTietPhieu(kho, ql, p, laQuanTri);
    const ten: Record<string, string> = {};
    for (const x of dsNv) ten[x.id] = x.ten;
    ten[nv.id] = nv.ten;
    return xongCa({ ...ct, ten, laThu });
  });
}

export interface DongNhatKyXem {
  id: number;
  bang: string;
  hanhDong: string;
  nguoi: string;
  luc: string;
  thayDoi: ThayDoiCot[];
}

const BANG_NHAT_KY = ["ca_phieu", ...BANG_DONG] as const;

/** Nhật ký sửa của 1 phiếu (gồm tiền) hoặc 1 dòng nhập. Chỉ quản trị. */
export async function actionNhatKy(
  token: string | null,
  bang: (typeof BANG_NHAT_KY)[number],
  id: string,
): Promise<KetQuaCa<DongNhatKyXem[]>> {
  return chayQuanLy(token, "quan_tri", async (_nv, kho, ql) => {
    const b = trongDsQL(bang, BANG_NHAT_KY, "Bảng");
    if (typeof id !== "string" || !id || id.length > 64) throw new LoiNhapQuanLy("Mã không hợp lệ");
    const [ds, dsNv] = await Promise.all([
      ql.layNhatKy(b === "ca_phieu" ? ["ca_phieu", "ca_tien"] : [b], id),
      kho.layNhanVien(),
    ]);
    const ten = new Map(dsNv.map((x) => [x.id, x.ten]));
    return xongCa(
      ds.map((n) => ({
        id: n.id,
        bang: n.bang,
        hanhDong: n.hanh_dong,
        nguoi: n.nguoi ? ten.get(n.nguoi) ?? "Nhân viên" : "Hệ thống",
        luc: n.luc,
        thayDoi: n.hanh_dong === "INSERT" ? [] : khacBiet(n.cu, n.moi),
      })),
    );
  });
}
