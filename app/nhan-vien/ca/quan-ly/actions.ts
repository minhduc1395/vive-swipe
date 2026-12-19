"use server";

/**
 * Server Actions màn Quản lý (#195 J4): doanh thu + Excel, cài đặt, ca trễ.
 * Mọi action chỉ cho quản trị (`quan_tri`), kiểm ở server; trả `{ ok, data }` / `{ ok: false, ma, loi }`.
 */
import { laySanPhamCaServer } from "@/lib/ca/san-pham-server";
import { layAdmin } from "@/lib/supabase/admin";
import { dichLoiDoiMatKhauSupabase, kiemMatKhauDatLai } from "@/lib/nhan-vien/auth";
import { ngayVN } from "@/lib/ca/tinh";
import { guiEmailNhacDongCa } from "@/lib/email/nhac-dong-ca";
import { congNgay, laNgayHopLe } from "@/lib/ca/lich-truc";
import { timSanPhamNhap } from "@/lib/ca/nhap-hang";
import { LOAI_PHIEU, type CaMucChecklist, type CaVatTu, type KieuMucChecklist, type KieuVatTu, type LoaiPhieu } from "@/lib/ca/types";
import type { KetQuaCa } from "../actions";
import {
  LoiNhapQuanLy,
  boolQL,
  chayQuanLy,
  chuoiBatBuocQL,
  chuoiQL,
  soNguyenQL,
  trongDsQL,
  xongCa,
} from "@/lib/ca/quan-ly/chay";
import {
  SO_NGAY_CA_TRE,
  SO_NGAY_TOI_DA,
  caTre,
  congDoanhThu,
  doiThuTu,
  dongDoanhThu,
  goiYQuyDoiPos,
  khoangMacDinh,
  phieuDoanhThu,
  thuTuCuoi,
  type DongDoanhThu,
  type MucCaTre,
  type TongDoanhThu,
  type TongNgayDoanhThu,
} from "@/lib/ca/quan-ly/tinh";
import { taoExcelDoanhThu, taoExcelDoiChieuPos, tenFileDoanhThu, tenFileDoiChieuPos } from "@/lib/ca/quan-ly/excel";
import type { CauHinhSanPham, KhoQuanLy, TonPosMoi } from "@/lib/ca/quan-ly/kho";
import {
  docFileTonPos,
  locDoiChieuPos,
  tinhDoiChieuPos,
  type DongDoiChieuPos,
  type LocDoiChieuPos,
  type MaPosKhongKhop,
} from "@/lib/ca/quan-ly/pos";
import { tonHang } from "@/lib/ca/ton-hang";
import type { KhoCa } from "@/lib/ca/kho-ca";
import { kiemTraPhanHoiDuyet } from "@/lib/ca/yeu-cau-sua";
import type { CaPhieu, CaYeuCauSua } from "@/lib/ca/types";

const KIEU_MUC: KieuMucChecklist[] = ["tich", "so", "anh", "ghi_chu"];
const KIEU_VAT_TU: KieuVatTu[] = ["muc", "khac"];

/** Khoảng ngày hợp lệ (mặc định 7 ngày tới hôm nay, tối đa 93 ngày). */
function docKhoang(tu: unknown, den: unknown): { tu: string; den: string } {
  const homNay = ngayVN();
  const md = khoangMacDinh(homNay);
  const t = tu === undefined || tu === null || tu === "" ? md.tu : tu;
  const d = den === undefined || den === null || den === "" ? md.den : den;
  if (!laNgayHopLe(t) || !laNgayHopLe(d)) throw new LoiNhapQuanLy("Ngày không hợp lệ");
  if (t > d) throw new LoiNhapQuanLy("Ngày bắt đầu sau ngày kết thúc");
  if (congNgay(t, SO_NGAY_TOI_DA - 1) < d)
    throw new LoiNhapQuanLy(`Chỉ xem tối đa ${SO_NGAY_TOI_DA} ngày một lần`);
  return { tu: t, den: d };
}

async function tenVaThu(kho: KhoCa) {
  const nv = await kho.layNhanVien();
  const ten: Record<string, string> = {};
  for (const x of nv) ten[x.id] = x.ten;
  return { ten, idThu: new Set(nv.filter((x) => x.la_tai_khoan_thu).map((x) => x.id)) };
}

// ===================== Doanh thu =====================

export interface LocDoanhThu {
  tu?: string;
  den?: string;
  /** Xem kèm dữ liệu tài khoản thử (mặc định bỏ). */
  kemThu?: boolean;
}

export interface DoanhThu {
  tu: string;
  den: string;
  kemThu: boolean;
  dong: DongDoanhThu[];
  theoNgay: TongNgayDoanhThu[];
  tong: TongDoanhThu;
  ten: Record<string, string>;
}

async function tinhDoanhThu(kho: KhoCa, ql: KhoQuanLy, loc: LocDoanhThu | undefined) {
  const { tu, den } = docKhoang(loc?.tu, loc?.den);
  const kemThu = loc?.kemThu === true;
  const [ds, { ten, idThu }] = await Promise.all([ql.layPhieuKhoang(tu, den), tenVaThu(kho)]);
  const phieu = phieuDoanhThu(ds, idThu, kemThu);
  const tien = new Map((await kho.layTienNhieuPhieu(phieu.map((p) => p.id))).map((t) => [t.phieu_id, t]));
  const dong = phieu.map((p) => dongDoanhThu(p, tien.get(p.id), idThu));
  return { tu, den, kemThu, dong, ...congDoanhThu(dong), ten };
}

export async function actionDoanhThu(
  token: string | null,
  loc?: LocDoanhThu,
): Promise<KetQuaCa<DoanhThu>> {
  return chayQuanLy(token, "quan_tri", async (_nv, kho, ql) => xongCa(await tinhDoanhThu(kho, ql, loc)));
}

export async function actionXuatExcelDoanhThu(
  token: string | null,
  loc?: LocDoanhThu,
): Promise<KetQuaCa<{ tenFile: string; base64: string; soPhieu: number }>> {
  return chayQuanLy(token, "quan_tri", async (_nv, kho, ql) => {
    const dt = await tinhDoanhThu(kho, ql, loc);
    const buf = await taoExcelDoanhThu(dt.dong, dt.ten);
    return xongCa({
      tenFile: tenFileDoanhThu(dt.tu, dt.den),
      base64: buf.toString("base64"),
      soPhieu: dt.dong.length,
    });
  });
}

// ===================== Cài đặt =====================

export interface CaiDat {
  checklist: CaMucChecklist[];
  vatTu: CaVatTu[];
  homNay: string;
}

export async function actionCaiDat(token: string | null): Promise<KetQuaCa<CaiDat>> {
  return chayQuanLy(token, "quan_tri", async (_nv, _kho, ql) => {
    const [checklist, vatTu] = await Promise.all([ql.layChecklistTatCa(), ql.layVatTuTatCa()]);
    return xongCa({ checklist, vatTu, homNay: ngayVN() });
  });
}

/**
 * BOD 12/12: quản trị gửi 1 mail nhắc đóng ca mẫu tới chính email của mình (không gửi ai khác),
 * để kiểm khoá Resend trên máy chủ. Lời chào dùng đúng tên của người bấm.
 */
export async function actionGuiMailNhacThu(
  token: string | null,
): Promise<KetQuaCa<{ to: string; dev: boolean }>> {
  return chayQuanLy(token, "quan_tri", async (nv, kho) => {
    const [email, ten] = await Promise.all([kho.layEmailNhanVien([nv.id]), kho.layTenNhanVien([nv.id])]);
    const to = email[nv.id];
    if (!to) throw new LoiNhapQuanLy("Không tìm thấy email của tài khoản này");
    const n = ngayVN();
    const kq = await guiEmailNhacDongCa({
      to,
      ten: ten[nv.id] ?? "bạn",
      ngay: `${n.slice(8, 10)}/${n.slice(5, 7)}`,
      viec: ["Phiếu Kết ca chưa hoàn tất", "Phiếu Kết ca chưa có tiền (đang là 0đ)"],
      thu: true,
    });
    if (!kq.ok) throw new LoiNhapQuanLy(`Resend từ chối: ${kq.error ?? "không rõ lỗi"}`);
    return xongCa({ to, dev: kq.dev === true });
  });
}

export interface MucChecklistNhap {
  /** Có id: sửa; không có: thêm vào cuối nhóm. */
  id?: number;
  loai_phieu: LoaiPhieu;
  noi_dung: string;
  kieu: KieuMucChecklist;
  bat_buoc: boolean;
  dang_dung?: boolean;
}

export async function actionLuuChecklist(
  token: string | null,
  m: MucChecklistNhap,
): Promise<KetQuaCa<CaMucChecklist>> {
  return chayQuanLy(token, "quan_tri", async (_nv, _kho, ql) => {
    if (typeof m !== "object" || m === null) throw new LoiNhapQuanLy("Dữ liệu không hợp lệ");
    const noi_dung = chuoiBatBuocQL(m.noi_dung, "nội dung", 300);
    const kieu = trongDsQL(m.kieu, KIEU_MUC, "Kiểu");
    const bat_buoc = boolQL(m.bat_buoc, "Bắt buộc");
    if (m.id !== undefined) {
      const id = soNguyenQL(m.id, "Mã mục", 1, Number.MAX_SAFE_INTEGER);
      const sua: Partial<CaMucChecklist> = { noi_dung, kieu, bat_buoc };
      if (m.dang_dung !== undefined) sua.dang_dung = boolQL(m.dang_dung, "Hiện");
      const kq = await ql.suaChecklist(id, sua);
      if (!kq) throw new LoiNhapQuanLy("Không tìm thấy mục");
      return xongCa(kq);
    }
    const loai_phieu = trongDsQL(m.loai_phieu, LOAI_PHIEU, "Loại phiếu");
    const nhom = (await ql.layChecklistTatCa()).filter((x) => x.loai_phieu === loai_phieu);
    return xongCa(
      await ql.themChecklist({
        loai_phieu,
        noi_dung,
        kieu,
        bat_buoc,
        dang_dung: m.dang_dung === undefined ? true : boolQL(m.dang_dung, "Hiện"),
        thu_tu: thuTuCuoi(nhom),
      }),
    );
  });
}

export async function actionAnHienChecklist(
  token: string | null,
  id: number,
  dangDung: boolean,
): Promise<KetQuaCa<CaMucChecklist>> {
  return chayQuanLy(token, "quan_tri", async (_nv, _kho, ql) => {
    const kq = await ql.suaChecklist(soNguyenQL(id, "Mã mục", 1, Number.MAX_SAFE_INTEGER), {
      dang_dung: boolQL(dangDung, "Hiện"),
    });
    if (!kq) throw new LoiNhapQuanLy("Không tìm thấy mục");
    return xongCa(kq);
  });
}

export async function actionDoiThuTuChecklist(
  token: string | null,
  id: number,
  huong: -1 | 1,
): Promise<KetQuaCa<CaMucChecklist[]>> {
  return chayQuanLy(token, "quan_tri", async (_nv, _kho, ql) => {
    soNguyenQL(id, "Mã mục", 1, Number.MAX_SAFE_INTEGER);
    if (huong !== -1 && huong !== 1) throw new LoiNhapQuanLy("Hướng không hợp lệ");
    const tatCa = await ql.layChecklistTatCa();
    const muc = tatCa.find((x) => x.id === id);
    if (!muc) throw new LoiNhapQuanLy("Không tìm thấy mục");
    const doi = doiThuTu(
      tatCa.filter((x) => x.loai_phieu === muc.loai_phieu),
      id,
      huong,
    );
    for (const d of doi) await ql.suaChecklist(d.id, { thu_tu: d.thu_tu });
    return xongCa(await ql.layChecklistTatCa());
  });
}

export interface VatTuNhap {
  id?: number;
  ten: string;
  don_vi: string | null;
  ghi_chu_khi_thieu: boolean;
  kieu: KieuVatTu;
  dang_dung?: boolean;
}

export async function actionLuuVatTu(
  token: string | null,
  v: VatTuNhap,
): Promise<KetQuaCa<CaVatTu>> {
  return chayQuanLy(token, "quan_tri", async (_nv, _kho, ql) => {
    if (typeof v !== "object" || v === null) throw new LoiNhapQuanLy("Dữ liệu không hợp lệ");
    const ten = chuoiBatBuocQL(v.ten, "tên vật tư", 100);
    const don_vi = chuoiQL(v.don_vi, "Đơn vị", 30);
    const ghi_chu_khi_thieu = boolQL(v.ghi_chu_khi_thieu, "Ghi chú khi thiếu");
    const kieu = trongDsQL(v.kieu, KIEU_VAT_TU, "Kiểu vật tư");
    if (v.id !== undefined) {
      const id = soNguyenQL(v.id, "Mã vật tư", 1, Number.MAX_SAFE_INTEGER);
      const sua: Partial<CaVatTu> = { ten, don_vi, ghi_chu_khi_thieu, kieu };
      if (v.dang_dung !== undefined) sua.dang_dung = boolQL(v.dang_dung, "Hiện");
      const kq = await ql.suaVatTu(id, sua);
      if (!kq) throw new LoiNhapQuanLy("Không tìm thấy vật tư");
      return xongCa(kq);
    }
    const ds = await ql.layVatTuTatCa();
    return xongCa(
      await ql.themVatTu({
        ten,
        don_vi,
        ghi_chu_khi_thieu,
        kieu,
        dang_dung: v.dang_dung === undefined ? true : boolQL(v.dang_dung, "Hiện"),
        thu_tu: thuTuCuoi(ds),
      }),
    );
  });
}

export async function actionAnHienVatTu(
  token: string | null,
  id: number,
  dangDung: boolean,
): Promise<KetQuaCa<CaVatTu>> {
  return chayQuanLy(token, "quan_tri", async (_nv, _kho, ql) => {
    const kq = await ql.suaVatTu(soNguyenQL(id, "Mã vật tư", 1, Number.MAX_SAFE_INTEGER), {
      dang_dung: boolQL(dangDung, "Hiện"),
    });
    if (!kq) throw new LoiNhapQuanLy("Không tìm thấy vật tư");
    return xongCa(kq);
  });
}

export async function actionDoiThuTuVatTu(
  token: string | null,
  id: number,
  huong: -1 | 1,
): Promise<KetQuaCa<CaVatTu[]>> {
  return chayQuanLy(token, "quan_tri", async (_nv, _kho, ql) => {
    soNguyenQL(id, "Mã vật tư", 1, Number.MAX_SAFE_INTEGER);
    if (huong !== -1 && huong !== 1) throw new LoiNhapQuanLy("Hướng không hợp lệ");
    const ds = await ql.layVatTuTatCa();
    if (!ds.some((x) => x.id === id)) throw new LoiNhapQuanLy("Không tìm thấy vật tư");
    for (const d of doiThuTu(ds, id, huong)) await ql.suaVatTu(d.id, { thu_tu: d.thu_tu });
    return xongCa(await ql.layVatTuTatCa());
  });
}

// ===================== Cấu hình sản phẩm =====================

export interface SanPhamCauHinh {
  id: string;
  ten: string;
  nhan: string;
  quy_cach: string | null;
  barcode: string | null;
  /** Gợi ý hệ số quy đổi POS (mặt nạ hộp 4 miếng = 4), không có thì null. */
  goiYQuyDoi: number | null;
  cauHinh: CauHinhSanPham;
}

export async function actionTimCauHinhSanPham(
  token: string | null,
  chuoiTim: string,
): Promise<KetQuaCa<SanPhamCauHinh[]>> {
  return chayQuanLy(token, "quan_tri", async (_nv, _kho, ql) => {
    if (typeof chuoiTim !== "string" || chuoiTim.length > 100)
      throw new LoiNhapQuanLy("Chuỗi tìm không hợp lệ");
    const sp = timSanPhamNhap(await laySanPhamCaServer(), chuoiTim);
    const ch = new Map((await ql.layCauHinh(sp.map((x) => x.id))).map((c) => [c.san_pham_id, c]));
    return xongCa(
      sp.map((x) => ({
        id: x.id,
        ten: x.ten_hien_thi,
        nhan: x.thuong_hieu,
        quy_cach: x.quy_cach ?? null,
        barcode: x.barcode,
        goiYQuyDoi: goiYQuyDoiPos(x),
        cauHinh: ch.get(x.id) ?? {
          san_pham_id: x.id,
          nhom_chu_luc: false,
          so_chuan_ke: null,
          ghi_chu: null,
          so_cai_moi_don_vi_pos: 1,
        },
      })),
    );
  });
}

export async function actionLuuCauHinhSanPham(
  token: string | null,
  c: Omit<CauHinhSanPham, "cap_nhat_luc">,
): Promise<KetQuaCa<CauHinhSanPham>> {
  return chayQuanLy(token, "quan_tri", async (_nv, _kho, ql) => {
    if (typeof c !== "object" || c === null) throw new LoiNhapQuanLy("Dữ liệu không hợp lệ");
    const id = chuoiBatBuocQL(c.san_pham_id, "sản phẩm", 100);
    const dsSp = await laySanPhamCaServer();
    if (!dsSp.some((x) => x.id === id)) throw new LoiNhapQuanLy("Không có sản phẩm này");
    return xongCa(
      await ql.luuCauHinh({
        san_pham_id: id,
        nhom_chu_luc: boolQL(c.nhom_chu_luc, "Nhóm chủ lực"),
        so_chuan_ke: c.so_chuan_ke === null ? null : soNguyenQL(c.so_chuan_ke, "Số chuẩn kệ", 0, 100_000),
        ghi_chu: chuoiQL(c.ghi_chu, "Ghi chú", 500),
        so_cai_moi_don_vi_pos: soNguyenQL(c.so_cai_moi_don_vi_pos, "Hệ số quy đổi POS", 1, 1000),
      }),
    );
  });
}

// ===================== Ghi chú đầu ca =====================

export async function actionGhiChuNgay(
  token: string | null,
  ngay: string,
): Promise<KetQuaCa<{ ngay: string; ghiChu: string | null }>> {
  return chayQuanLy(token, "quan_tri", async (_nv, kho) => {
    if (!laNgayHopLe(ngay)) throw new LoiNhapQuanLy("Ngày không hợp lệ");
    const n = await kho.layNgay(ngay);
    return xongCa({ ngay, ghiChu: n?.ghi_chu_dau_ca ?? null });
  });
}

// ===================== Ca trễ =====================

export interface CaTreKq {
  tu: string;
  den: string;
  muc: MucCaTre[];
  ten: Record<string, string>;
}

export async function actionCaTre(token: string | null): Promise<KetQuaCa<CaTreKq>> {
  return chayQuanLy(token, "quan_tri", async (_nv, kho, ql) => {
    const den = ngayVN();
    const tu = congNgay(den, -(SO_NGAY_CA_TRE - 1));
    const [ds, { ten, idThu }] = await Promise.all([ql.layPhieuKhoang(tu, den), tenVaThu(kho)]);
    return xongCa({ tu, den, muc: caTre(ds, { tu, den, bayGio: Date.now(), idThu }), ten });
  });
}

// ===================== Đối chiếu POS (W082) =====================

const MAX_BYTES_FILE_POS = 5 * 1024 * 1024;

export interface LoTonPosThongTin {
  id: string;
  ngay: string;
  luc: string;
  nguoi: string;
}

export interface DoiChieuPosKq {
  lo: LoTonPosThongTin | null;
  dong: DongDoiChieuPos[];
  khongKhop: MaPosKhongKhop[];
  thuongHieu: string[];
  ten: Record<string, string>;
  kemThu: boolean;
}

async function taiDoiChieuPos(
  kho: KhoCa,
  ql: KhoQuanLy,
  kemThu: boolean,
): Promise<DoiChieuPosKq> {
  const [loPos, dsCauHinh, dem, xuatNhap, loi, { ten, idThu }, dsSp] = await Promise.all([
    ql.layLoTonPosMoiNhat(),
    ql.layCauHinhTatCa(),
    kho.layDongTatCa("ca_dem_hang"),
    kho.layDongTatCa("ca_xuat_nhap_kho"),
    kho.layDongTatCa("ca_hang_loi"),
    tenVaThu(kho),
    laySanPhamCaServer(),
  ]);

  const tonApp = tonHang({ dem, xuatNhap, loi }, { idThu, kemThu });
  const mapCauHinh = new Map(dsCauHinh.map((c) => [c.san_pham_id, c]));
  const { dong, khongKhop } = tinhDoiChieuPos(loPos, tonApp, mapCauHinh, dsSp);
  const thuongHieu = [...new Set(dong.map((d) => d.thuong_hieu))].sort((a, b) =>
    a.localeCompare(b, "vi"),
  );
  const dau = loPos[0];
  const lo: LoTonPosThongTin | null = dau
    ? { id: dau.lo, ngay: dau.ngay, luc: dau.luc, nguoi: dau.nguoi }
    : null;

  return { lo, dong, khongKhop, thuongHieu, ten, kemThu };
}

export async function actionDoiChieuPos(
  token: string | null,
  loc?: { kemThu?: boolean },
): Promise<KetQuaCa<DoiChieuPosKq>> {
  return chayQuanLy(token, "quan_tri", async (_nv, kho, ql) =>
    xongCa(await taiDoiChieuPos(kho, ql, loc?.kemThu === true)),
  );
}

export interface TaiLenTonPosNhap {
  tenFile: string;
  base64: string;
  kemThu?: boolean;
}

export interface TaiLenTonPosKq extends DoiChieuPosKq {
  tomTat: {
    soKhop: number;
    soKhongKhop: number;
    soLoi: number;
  };
}

export async function actionTaiLenTonPos(
  token: string | null,
  nhap: TaiLenTonPosNhap,
): Promise<KetQuaCa<TaiLenTonPosKq>> {
  return chayQuanLy(token, "quan_tri", async (nv, kho, ql) => {
    if (typeof nhap !== "object" || nhap === null) throw new LoiNhapQuanLy("Dữ liệu không hợp lệ");
    const tenFile = chuoiBatBuocQL(nhap.tenFile, "tên file", 255);
    const duoi = tenFile.toLowerCase();
    if (!duoi.endsWith(".csv") && !duoi.endsWith(".xlsx")) {
      throw new LoiNhapQuanLy("Chỉ hỗ trợ file .csv hoặc .xlsx xuất từ KiotViet.");
    }
    if (typeof nhap.base64 !== "string" || nhap.base64.length === 0) {
      throw new LoiNhapQuanLy("File tải lên trống.");
    }
    const buf = Buffer.from(nhap.base64, "base64");
    if (buf.byteLength === 0) throw new LoiNhapQuanLy("File tải lên trống.");
    if (buf.byteLength > MAX_BYTES_FILE_POS) {
      throw new LoiNhapQuanLy("File quá lớn (tối đa 5 MB).");
    }

    const parsed = await docFileTonPos(tenFile, duoi.endsWith(".csv") ? buf.toString("utf-8") : buf, await laySanPhamCaServer());
    if (!parsed.thanhCong) {
      throw new LoiNhapQuanLy(parsed.loi ?? "Không đọc được dữ liệu tồn kho.");
    }
    if (parsed.khop.length === 0 && parsed.khongKhop.length === 0) {
      throw new LoiNhapQuanLy("File không có dòng tồn kho hợp lệ nào.");
    }

    const lo = crypto.randomUUID();
    const ngay = ngayVN();
    const dsLuu: TonPosMoi[] = [
      ...parsed.khop.map((k) => ({
        lo,
        ngay,
        san_pham_id: k.san_pham_id,
        ma_hang: k.ma_hang,
        ton: k.ton,
        nguoi: nv.id,
      })),
      ...parsed.khongKhop.map((kk) => ({
        lo,
        ngay,
        san_pham_id: null,
        ma_hang: kk.ma_hang,
        ton: kk.ton,
        nguoi: nv.id,
      })),
    ];

    await ql.luuLoTonPos(dsLuu);
    const kq = await taiDoiChieuPos(kho, ql, nhap.kemThu === true);
    return xongCa({
      ...kq,
      tomTat: {
        soKhop: parsed.khop.length,
        soKhongKhop: parsed.khongKhop.length,
        soLoi: parsed.dongLoi.length,
      },
    });
  });
}

export interface XuatExcelDoiChieuLoc extends LocDoiChieuPos {
  kemThu?: boolean;
}

export async function actionXuatExcelDoiChieuPos(
  token: string | null,
  loc?: XuatExcelDoiChieuLoc,
): Promise<KetQuaCa<{ tenFile: string; base64: string; soDong: number }>> {
  return chayQuanLy(token, "quan_tri", async (_nv, kho, ql) => {
    const dc = await taiDoiChieuPos(kho, ql, loc?.kemThu === true);
    const dongLoc = locDoiChieuPos(dc.dong, {
      chiLech: loc?.chiLech,
      thuongHieu: loc?.thuongHieu,
      tuKhoa: loc?.tuKhoa,
    });
    const buf = await taoExcelDoiChieuPos(dongLoc, dc.khongKhop, dc.ten);
    return xongCa({
      tenFile: tenFileDoiChieuPos(dc.lo?.ngay ?? ngayVN()),
      base64: buf.toString("base64"),
      soDong: dongLoc.length,
    });
  });
}

// ===================== Tài khoản nhân viên (W084) =====================

export interface TaiKhoanNhanVienMuc {
  id: string;
  ten: string;
  email: string | null;
  vai_tro: string;
  la_toi: boolean;
  la_tai_khoan_thu: boolean;
}

function emailDevTheoVaiTro(vaiTro: string, ten: string): string | null {
  const t = ten.toLowerCase();
  if (t.includes("mới") || t.includes("moi")) return "moi@vive.vn";
  if (vaiTro === "quan_tri") return "admin@vive.vn";
  if (vaiTro === "kho") return "kho@vive.vn";
  if (vaiTro === "nhan_vien") return "booth@vive.vn";
  return null;
}

export async function actionDanhSachTaiKhoanNhanVien(
  token: string | null,
): Promise<KetQuaCa<TaiKhoanNhanVienMuc[]>> {
  return chayQuanLy(token, "quan_tri", async (nv, kho) => {
    const ds = await kho.layNhanVien();
    const emailMap = new Map<string, string>();
    const admin = layAdmin();
    if (admin) {
      const { data } = await admin.auth.admin.listUsers({ perPage: 200 });
      for (const u of data?.users ?? []) {
        if (u.id && u.email) emailMap.set(u.id, u.email);
      }
    }
    return xongCa(
      ds.map((x) => ({
        id: x.id,
        ten: x.ten,
        email: emailMap.get(x.id) ?? (admin ? null : emailDevTheoVaiTro(x.vai_tro, x.ten)),
        vai_tro: x.vai_tro,
        la_toi: x.id === nv.id,
        la_tai_khoan_thu: x.la_tai_khoan_thu,
      })),
    );
  });
}

export async function actionDatLaiMatKhauNhanVien(
  token: string | null,
  nhap: { nhanVienId: string; matKhauMoi: string; nhapLai: string },
): Promise<KetQuaCa<{ id: string; ten: string }>> {
  return chayQuanLy(token, "quan_tri", async (nv, kho) => {
    if (typeof nhap !== "object" || nhap === null) throw new LoiNhapQuanLy("Dữ liệu không hợp lệ");
    const nhanVienId = chuoiBatBuocQL(nhap.nhanVienId, "tài khoản nhân viên", 100);
    if (nhanVienId === nv.id) {
      throw new LoiNhapQuanLy("Không thể đặt lại mật khẩu của chính mình ở đây. Hãy dùng nút Đổi mật khẩu.");
    }
    if (typeof nhap.matKhauMoi !== "string" || typeof nhap.nhapLai !== "string") {
      throw new LoiNhapQuanLy("Mật khẩu không hợp lệ");
    }
    const sai = kiemMatKhauDatLai(nhap.matKhauMoi, nhap.nhapLai);
    if (sai) throw new LoiNhapQuanLy(sai.loi);

    const ds = await kho.layNhanVien();
    const mucTieu = ds.find((x) => x.id === nhanVienId);
    if (!mucTieu) throw new LoiNhapQuanLy("Không tìm thấy nhân viên này");

    const admin = layAdmin();
    if (admin) {
      const { error } = await admin.auth.admin.updateUserById(nhanVienId, {
        password: nhap.matKhauMoi,
      });
      if (error) {
        throw new LoiNhapQuanLy(dichLoiDoiMatKhauSupabase(error));
      }
      const { error: loiNk } = await admin.from("ca_nhat_ky").insert({
        bang: "nhan_vien",
        ban_ghi_id: nhanVienId,
        hanh_dong: "UPDATE",
        nguoi: nv.id,
        cu: null,
        moi: { thao_tac: "dat_lai_mat_khau" },
      });
      if (loiNk) {
        console.info("[W084] dat_lai_mat_khau", {
          boi: nv.id,
          cho: nhanVienId,
          luc: new Date().toISOString(),
        });
      }
    } else {
      console.info("[W084] dat_lai_mat_khau_dev", {
        boi: nv.id,
        cho: nhanVienId,
        luc: new Date().toISOString(),
      });
    }

    return xongCa({ id: mucTieu.id, ten: mucTieu.ten });
  });
}

// ===================== W097: Yêu cầu sửa phiếu sau khi khoá =====================

export interface DsYeuCauSuaQuanLy {
  choDuyet: CaYeuCauSua[];
  lichSu: CaYeuCauSua[];
  phieuMap: Record<string, Pick<CaPhieu, "id" | "ngay" | "loai" | "trang_thai">>;
  tenNguoi: Record<string, string>;
}

export async function actionDsYeuCauSua(token: string | null): Promise<KetQuaCa<DsYeuCauSuaQuanLy>> {
  return chayQuanLy(token, "quan_tri", async (_nv, kho) => {
    const [tatCa, dsNv] = await Promise.all([kho.layYeuCauSuaQuanLy(30), kho.layNhanVien()]);
    const tenNguoi: Record<string, string> = {};
    for (const x of dsNv) tenNguoi[x.id] = x.ten;

    const phieuIds = [...new Set(tatCa.map((y) => y.phieu_id))];
    const dsPhieu = await Promise.all(phieuIds.map((pid) => kho.layPhieu(pid)));
    const phieuMap: DsYeuCauSuaQuanLy["phieuMap"] = {};
    for (const p of dsPhieu) {
      if (p) phieuMap[p.id] = { id: p.id, ngay: p.ngay, loai: p.loai, trang_thai: p.trang_thai };
    }

    return xongCa({
      choDuyet: tatCa.filter((y) => y.trang_thai === "cho_duyet"),
      lichSu: tatCa.filter((y) => y.trang_thai !== "cho_duyet"),
      phieuMap,
      tenNguoi,
    });
  });
}

export async function actionDuyetYeuCauSua(
  token: string | null,
  id: string,
  trangThai: "dong_y" | "tu_choi",
  phanHoi?: string | null,
): Promise<KetQuaCa<{ yeuCau: CaYeuCauSua }>> {
  return chayQuanLy(token, "quan_tri", async (nv, kho) => {
    if (trangThai !== "dong_y" && trangThai !== "tu_choi") {
      throw new LoiNhapQuanLy("Trạng thái duyệt không hợp lệ.");
    }
    const maId = chuoiBatBuocQL(id, "mã yêu cầu", 80);
    const kt = kiemTraPhanHoiDuyet(phanHoi);
    if (!kt.ok) throw new LoiNhapQuanLy(kt.loi);

    const kq = await kho.duyetYeuCauSua({
      id: maId,
      trang_thai: trangThai,
      phan_hoi: kt.phanHoi,
      duyet_boi: nv.id,
    });
    if (!kq) {
      throw new LoiNhapQuanLy("Yêu cầu không tồn tại hoặc đã được duyệt trước đó.");
    }
    return xongCa({ yeuCau: kq });
  });
}
