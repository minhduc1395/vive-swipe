"use server";

/**
 * Server Actions app "Ca làm việc" (WEB-023 J1, HR-006, QD-BOD-100/101).
 * - Mỗi action xác thực ở server bằng token phiên (`xacThucNhanVien` / `xacThucQuanTri`);
 *   người lập / người nhập luôn lấy từ phiên, không nhận từ client.
 * - Không có action xóa. Sửa dòng chỉ trong 15 phút (DB chặn), quá hạn thì "nhập lần mới" (`thay_cho`).
 * - Trả `{ ok: true, data }` hoặc `{ ok: false, ma, loi }`; không ném lỗi ra client.
 */
import { cookies } from "next/headers";
import { laySanPhamCaServer } from "@/lib/ca/san-pham-server";
import {
  xacThucNhanVien,
  xacThucQuanTri,
  type NhanVienDaXacThuc,
} from "@/lib/nhan-vien/xac-thuc-server";
import { layKhoCa, laLoiKhoa15Phut, type DongMoi, type KhoCa } from "@/lib/ca/kho-ca";
import {
  LOAI_ANH_CA,
  MAU_ANH_BUCKET,
  SO_ANH_SAI_SOT_TOI_DA,
  laAnhDrive,
  linkAnhDrive,
  tenFileAnh,
  thamChieuDrive,
  type LoaiAnhCa,
} from "@/lib/ca/anh";
import { LoiAnhDrive, taiAnhLenDrive } from "@/lib/ca/anh-drive";
import { conSuaDuoc, khoaMenhGiaLa, ngayVN, tienMatTuMenhGia } from "@/lib/ca/tinh";
import { ANH_TOI_DA_BYTE, donViDem, timSanPhamNhap, type DonViDem } from "@/lib/ca/nhap-hang";
import {
  TEN_PHIEU,
  GHI_CHU_VAT_TU_TOI_DA,
  chuanHoaVatTu,
  batDauCaHienTai,
  mocDongHo,
  nguoiLapConTrongCa,
  loiVatTu,
  nguoiDangTrongCa,
} from "@/lib/ca/hien-thi";
import {
  CAU_CHI_NGUOI_TRONG_CA,
  quyenNhanCa,
  quyenSuaTonHang,
  quyenThayPhieu,
  quyenTheoCa,
  type NguoiCa,
  type QuyenCa,
} from "@/lib/ca/quyen";
import { demCuaNguoiKhacTrongCa, raKeVuotKho, tonCua, tonHang, type TonHangSp } from "@/lib/ca/ton-hang";
import { demTheoPhieu, type DemPhieu } from "@/lib/ca/dem-nhap";
import { docChecklistTheoMuc } from "@/lib/ca/checklist";
import { cacNgay, phieuDoanhThu, trongHanXemStaff } from "@/lib/ca/quan-ly/tinh";
import { NEN_KPI, ngayBatDauPhieuKpi, phanBoDoanhThu, tinhKpi, type KpiNguoi } from "@/lib/ca/kpi";
import { laTuDong, quaGioTuDong, GIO_TU_DONG } from "@/lib/ca/tu-dong-dong";
import {
  locTienNhap,
  tienCoSo,
  tienKhacServer,
  type CachLuuNhap,
  type GoiNhap,
  type TienNhapMay,
} from "@/lib/ca/nhap-may";
import { dongPhieuQuaHan } from "@/lib/ca/chay-tu-dong";
import {
  laPhieuThu,
  locDongChoNguoiXem,
  locPhieuChoNguoiXem,
  phieuCungTheGioi,
  thayDuLieuThu,
} from "@/lib/ca/tai-khoan-thu";
import { congNgay, laNgayHopLe, thuHaiCuaTuan } from "@/lib/ca/lich-truc";
import {
  BINH_LUAN_TOI_DA,
  binhLuanQuanTriMoiNhat,
  lanQuanTriSua,
  quanTriSuaDuoc,
  quyenBinhLuan,
  type LanQuanTriSua,
} from "@/lib/ca/quan-tri-sua";
import {
  duocGuiYeuCauSua,
  kiemTraNoiDungYeuCau,
} from "@/lib/ca/yeu-cau-sua";
import { guiEmailYeuCauSua } from "@/lib/email/yeu-cau-sua";
import {
  BANG_DONG,
  CHE_DO_DEM,
  CHIEU_XUAT_NHAP,
  HANG_LOI_CAN_ANH,
  LOAI_HANG_LOI,
  LOAI_PHIEU,
  VAI_LICH_TRUC,
  type BangDong,
  type CaBinhLuan,
  type CaLichTruc,
  type CaMucChecklist,
  type CaNgay,
  type CaPhieu,
  type CaTien,
  type CaTienGhi,
  type CaVatTu,
  type DongTheoBang,
  type GiaTriChecklist,
  type GiaTriVatTu,
  type LoaiPhieu,
  type MenhGia,
  type NhanVienCa,
  type NoiDungDong,
  type SuaDong,
  type VatTuPhieu,
} from "@/lib/ca/types";

// ===================== Kết quả, lỗi =====================

export type MaLoiCa =
  | "chua_dang_nhap"
  | "khong_quyen"
  | "khong_hop_le"
  | "khong_tim_thay"
  | "qua_15_phut"
  | "loi_kho";

export type KetQuaCa<T> = { ok: true; data: T } | { ok: false; ma: MaLoiCa; loi: string };

const CAU_QUA_15_PHUT = "Đã quá 15 phút, hãy nhập lần mới";

function loi(ma: MaLoiCa, cau: string): { ok: false; ma: MaLoiCa; loi: string } {
  return { ok: false, ma, loi: cau };
}

function xong<T>(data: T): KetQuaCa<T> {
  return { ok: true, data };
}

class LoiNhap extends Error {}

/**
 * Chỉ máy dev/e2e (kho tạm; có Supabase thì `layKhoCa` bỏ qua): cookie `vive_ca_dev_khoang`
 * chọn khoang kho tạm riêng cho 1 test, `vive_ca_dev_thu` liệt kê id tài khoản dev đóng vai
 * tài khoản thử. Ngoài request (unit test) thì không có cookie.
 */
async function docDev(): Promise<{ khoang?: string; thu?: string[] } | undefined> {
  try {
    const c = await cookies();
    const hopLe = (x: string | undefined) => (x && /^[A-Za-z0-9_,-]{1,80}$/.test(x) ? x : undefined);
    const khoang = hopLe(c.get("vive_ca_dev_khoang")?.value);
    const thu = hopLe(c.get("vive_ca_dev_thu")?.value)?.split(",").filter(Boolean);
    return khoang || thu ? { khoang, thu } : undefined;
  } catch {
    return undefined;
  }
}

/** Xác thực trước, rồi mới mở kho. Không có phiên thì không đọc/ghi gì. */
async function chay<T>(
  token: string | null | undefined,
  quyen: "nhan_vien" | "quan_tri",
  viec: (nv: NhanVienDaXacThuc, kho: KhoCa) => Promise<KetQuaCa<T>>,
): Promise<KetQuaCa<T>> {
  // Máy dev cho phép token rỗng thành quản trị thử; app Ca luôn đòi phiên.
  if (!token) return loi("chua_dang_nhap", "Chưa đăng nhập nhân viên");
  let nv: NhanVienDaXacThuc;
  try {
    nv = quyen === "quan_tri" ? await xacThucQuanTri(token) : await xacThucNhanVien(token);
  } catch {
    return quyen === "quan_tri"
      ? loi("khong_quyen", "Chỉ quản trị được làm việc này")
      : loi("chua_dang_nhap", "Phiên đăng nhập không hợp lệ");
  }
  try {
    return await viec(nv, layKhoCa(await docDev()));
  } catch (e) {
    if (e instanceof LoiNhap) return loi("khong_hop_le", e.message);
    if (laLoiKhoa15Phut(e)) return loi("qua_15_phut", CAU_QUA_15_PHUT);
    console.error("[Ca] Lỗi kho:", e instanceof Error ? e.message : e);
    return loi("loi_kho", "Không lưu được, thử lại sau");
  }
}

// ===================== Kiểm dữ liệu vào =====================

function soNguyen(x: unknown, ten: string, min = 0): number {
  if (typeof x !== "number" || !Number.isInteger(x) || x < min || x > Number.MAX_SAFE_INTEGER)
    throw new LoiNhap(`${ten} phải là số nguyên ≥ ${min}`);
  return x;
}

function soNguyenHoacNull(x: unknown, ten: string): number | null {
  return x === null ? null : soNguyen(x, ten);
}

function chuoi(x: unknown, ten: string, toiDa = 2000): string | null {
  if (x === null || x === undefined) return null;
  if (typeof x !== "string") throw new LoiNhap(`${ten} không hợp lệ`);
  const t = x.trim();
  if (t.length > toiDa) throw new LoiNhap(`${ten} quá dài`);
  return t || null;
}

function chuoiBatBuoc(x: unknown, ten: string, toiDa = 200): string {
  const t = chuoi(x, ten, toiDa);
  if (!t) throw new LoiNhap(`Thiếu ${ten}`);
  return t;
}

function trongDs<T extends string>(x: unknown, ds: readonly T[], ten: string): T {
  if (typeof x !== "string" || !ds.includes(x as T)) throw new LoiNhap(`${ten} không hợp lệ`);
  return x as T;
}

function laDoiTuong(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

/**
 * Đọc checklist từ client theo kiểu từng mục (bảo mật 13/12, luật ở `lib/ca/checklist.ts`):
 * mục ảnh chỉ nhận `drive:<id>`, mục tích chỉ nhận true / false... `cu`: checklist đã lưu của phiếu.
 */
function docChecklist(
  x: unknown,
  muc: readonly CaMucChecklist[],
  cu?: Readonly<Record<string, GiaTriChecklist>>,
): Record<string, GiaTriChecklist> {
  const kq = docChecklistTheoMuc(x, muc, cu);
  if (!kq.ok) throw new LoiNhap(kq.loi);
  return kq.giaTri;
}

/** Đọc vật tư từ client: nhận dạng cũ (số) và dạng mới; lưu theo dạng mới đã chuẩn hóa. */
function docVatTu(x: unknown): VatTuPhieu {
  if (!laDoiTuong(x)) throw new LoiNhap("Vật tư không hợp lệ");
  const khoa = Object.keys(x);
  if (khoa.length > 200) throw new LoiNhap("Vật tư quá dài");
  for (const k of khoa) {
    if (!/^\d{1,12}$/.test(k)) throw new LoiNhap("Vật tư không hợp lệ");
    const v = x[k];
    if (typeof v === "number") {
      if (v !== 0 && v !== 1 && v !== 2) throw new LoiNhap("Mức vật tư không hợp lệ");
    } else if (!laDoiTuong(v)) throw new LoiNhap("Vật tư không hợp lệ");
    else {
      if (v.muc !== undefined && v.muc !== 0 && v.muc !== 1 && v.muc !== 2)
        throw new LoiNhap("Mức vật tư không hợp lệ");
      if (v.co !== undefined && typeof v.co !== "boolean") throw new LoiNhap("Vật tư không hợp lệ");
      if (v.ghi_chu !== undefined && v.ghi_chu !== null) {
        if (typeof v.ghi_chu !== "string") throw new LoiNhap("Ghi chú vật tư không hợp lệ");
        if (v.ghi_chu.trim().length > GHI_CHU_VAT_TU_TOI_DA)
          throw new LoiNhap("Ghi chú vật tư quá dài");
      }
    }
  }
  return chuanHoaVatTu(x);
}

function docMenhGia(x: unknown): MenhGia {
  if (!laDoiTuong(x)) throw new LoiNhap("Mệnh giá không hợp lệ");
  // QA J1: khóa lạ (vd "5000") trước đây bị bỏ qua khi tính tiền mặt thực; nay báo lỗi.
  const la = khoaMenhGiaLa(x);
  if (la.length > 0) throw new LoiNhap(`Mệnh giá không hợp lệ: ${la[0].slice(0, 12)}`);
  const kq: MenhGia = {};
  for (const [k, v] of Object.entries(x)) {
    kq[k] = soNguyen(v, "Số tờ");
  }
  return kq;
}

/** Mục bắt buộc đã làm chưa (ảnh: J1 chưa tải ảnh, nhận true hoặc đường dẫn). */
function mucDaLam(muc: CaMucChecklist, v: GiaTriChecklist | undefined): boolean {
  switch (muc.kieu) {
    case "tich":
      return v === true;
    case "so":
      return typeof v === "number" && Number.isFinite(v);
    case "anh":
      return v === true || (typeof v === "string" && v.trim().length > 0);
    case "ghi_chu":
      return typeof v === "string" && v.trim().length > 0;
  }
}

/** Người lập còn được sửa nội dung phiếu ở trạng thái này (DB còn chặn thêm 15 phút). */
function phieuConSuaNoiDung(p: CaPhieu): boolean {
  if (p.trang_thai === "nhap") return true;
  if (p.loai === "giao_ca") return p.trang_thai === "cho_nhan";
  return p.trang_thai === "xong";
}

// ===================== Hôm nay =====================

export interface HomNayCa {
  ngay: string;
  /** Phiếu hôm nay người xem được thấy (nhân viên thật không thấy phiếu của tài khoản thử). */
  phieu: CaPhieu[];
  ghiChuDauCa: string | null;
  /** Số đơn giữ hàng mới / đã soạn; null khi đọc lỗi. */
  soDonGiuHangCho: number | null;
  /** Người đang đăng nhập (theo phiên ở server). */
  toi: { id: string; ten: string; vaiTro: string; laThu: boolean };
  /** Tiền của các phiếu hôm nay, khóa = id phiếu. */
  tien: Record<string, CaTien>;
  /** Tên người lập / người nhận / người trong lịch, khóa = id nhân viên. */
  tenNguoi: Record<string, string>;
  vatTu: CaVatTu[];
  /** Id tài khoản thử (chỉ quản trị và tài khoản thử nhận được; nhân viên thật nhận mảng rỗng). */
  idThu: string[];
  /** Lịch trực hôm nay: id nhân viên theo vai (chỉ để xem, không cấp quyền — #207). */
  lichTruc: Record<"mo_ca" | "ket_ca", string[]>;
  /** Ghi chú lịch trực hôm nay theo vai ("" khi không có). */
  lichGhiChu: Record<"mo_ca" | "ket_ca", string>;
  /** Người đang trong ca theo chuỗi phiếu (thế giới của người xem). */
  dangTrongCa: { id: string | null; daKetCa: boolean };
  /** Quyền bắt đầu / tiếp nhận từng loại phiếu của người xem. */
  quyen: Record<LoaiPhieu, QuyenCa>;
  /** Quyền nhận ca (chưa xét "khác người giao"): mọi nhân viên. */
  quyenNhan: QuyenCa;
  /**
   * #212: giờ bình luận quản trị mới nhất của các phiếu hôm nay mà người xem lập / nhận
   * (khoá = id phiếu) — so với mốc "đã xem" ở máy để hiện chấm đỏ.
   */
  binhLuanQuanTri: Record<string, string>;
}

/** Bối cảnh người gọi: nhân viên, tài khoản thử, "thế giới" (thật / thử). */
interface BoiCanhNguoi {
  nhanVien: NhanVienCa[];
  idThu: Set<string>;
  nguoi: NguoiCa;
  ten: Record<string, string>;
}

async function boiCanhNguoi(kho: KhoCa, nv: NhanVienDaXacThuc): Promise<BoiCanhNguoi> {
  const nhanVien = await kho.layNhanVien();
  const idThu = new Set(nhanVien.filter((x) => x.la_tai_khoan_thu).map((x) => x.id));
  const ten: Record<string, string> = {};
  for (const x of nhanVien) ten[x.id] = x.ten;
  ten[nv.id] = nv.ten;
  return {
    nhanVien,
    idThu,
    nguoi: { id: nv.id, laQuanTri: nv.vaiTro === "quan_tri", laThu: idThu.has(nv.id) },
    ten,
  };
}

/** Hàm "id này là quản trị" theo danh sách nhân viên. */
function laQuanTriTheo(bc: BoiCanhNguoi): (id: string) => boolean {
  const qt = new Set(bc.nhanVien.filter((x) => x.vai_tro === "quan_tri").map((x) => x.id));
  if (bc.nguoi.laQuanTri) qt.add(bc.nguoi.id);
  return (id) => qt.has(id);
}

/** Người gọi có được thấy phiếu này không (nhân viên thật không thấy phiếu thử). */
function thayPhieu(bc: BoiCanhNguoi, p: CaPhieu): boolean {
  return thayDuLieuThu(bc.nguoi) || !laPhieuThu(p, bc.idThu);
}

/**
 * Người gọi có được ĐỌC phiếu này theo id không (bảo mật 13/12): như `thayPhieu`, thêm giới hạn
 * của màn Lịch sử: nhân viên (không phải quản trị) chỉ xem phiếu 7 ngày gần nhất.
 */
function xemDuocPhieu(bc: BoiCanhNguoi, p: CaPhieu): boolean {
  return thayPhieu(bc, p) && (bc.nguoi.laQuanTri || trongHanXemStaff(p.ngay, ngayVN()));
}

/**
 * Người gọi có được ghi vào phiếu này không: tài khoản thử chỉ ghi phiếu thử; nhân viên thật
 * chỉ ghi phiếu thật; quản trị ghi cả hai.
 */
function cungTheGioi(bc: BoiCanhNguoi, p: CaPhieu): boolean {
  return bc.nguoi.laQuanTri || laPhieuThu(p, bc.idThu) === bc.nguoi.laThu;
}

/** Quyền theo ca của người gọi trong ngày `ngay` (phiếu đúng thế giới; lịch không cấp quyền). */
async function quyenHomNay(kho: KhoCa, bc: BoiCanhNguoi, ngay: string, phieuNgay?: CaPhieu[]) {
  const phieu = phieuNgay ?? (await kho.layPhieuTheoNgay(ngay));
  const theGioi = phieuCungTheGioi(phieu, bc.nguoi.laThu, bc.idThu);
  const boiCanh = { phieu: theGioi, ten: bc.ten };
  return { theGioi, boiCanh };
}

export async function actionHomNayCa(token: string | null): Promise<KetQuaCa<HomNayCa>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    await dongQuaHan(kho);
    const ngay = ngayVN();
    const [tatCaPhieu, ngayCa, vatTu, bc, lich] = await Promise.all([
      kho.layPhieuTheoNgay(ngay),
      kho.layNgay(ngay),
      kho.layVatTu(),
      boiCanhNguoi(kho, nv),
      kho.layLichTruc(ngay, ngay),
    ]);
    const phieu = locPhieuChoNguoiXem(tatCaPhieu, bc.nguoi, bc.idThu);
    const { theGioi, boiCanh } = await quyenHomNay(kho, bc, ngay, tatCaPhieu);
    const cuaToi = phieu.filter((p) => p.nguoi_lap === nv.id || p.nguoi_nhan === nv.id);
    const [dsTien, dsBinhLuan] = await Promise.all([
      kho.layTienNhieuPhieu(phieu.map((p) => p.id)),
      kho.layBinhLuan(cuaToi.map((p) => p.id)),
    ]);
    const binhLuanQuanTri: Record<string, string> = {};
    const laQT = laQuanTriTheo(bc);
    for (const p of cuaToi) {
      const moc = binhLuanQuanTriMoiNhat(dsBinhLuan.filter((b) => b.phieu_id === p.id), laQT);
      if (moc) binhLuanQuanTri[p.id] = moc;
    }
    const tien: Record<string, CaTien> = {};
    for (const t of dsTien) tien[t.phieu_id] = t;
    // Tên: chỉ những người xuất hiện trong dữ liệu người xem được thấy
    const idNguoi = new Set<string>([nv.id]);
    for (const p of phieu) {
      idNguoi.add(p.nguoi_lap);
      if (p.nguoi_nhan) idNguoi.add(p.nguoi_nhan);
      if (p.huy_boi) idNguoi.add(p.huy_boi);
    }
    const lichTruc: HomNayCa["lichTruc"] = { mo_ca: [], ket_ca: [] };
    const lichGhiChu: HomNayCa["lichGhiChu"] = { mo_ca: "", ket_ca: "" };
    for (const l of lich) {
      if (!lichTruc[l.vai].includes(l.nhan_vien_id)) lichTruc[l.vai].push(l.nhan_vien_id);
      if (l.ghi_chu && !lichGhiChu[l.vai]) lichGhiChu[l.vai] = l.ghi_chu;
      idNguoi.add(l.nhan_vien_id);
    }
    const tenNguoi: Record<string, string> = {};
    for (const id of idNguoi) tenNguoi[id] = bc.ten[id] ?? "Nhân viên";
    let soDonGiuHangCho: number | null = null;
    try {
      soDonGiuHangCho = await kho.demDonGiuHangCho();
    } catch (e) {
      console.error("[Ca] Không đếm được đơn giữ hàng:", e instanceof Error ? e.message : e);
    }
    return xong({
      ngay,
      phieu,
      ghiChuDauCa: ngayCa?.ghi_chu_dau_ca ?? null,
      soDonGiuHangCho,
      toi: { id: nv.id, ten: nv.ten, vaiTro: nv.vaiTro, laThu: bc.nguoi.laThu },
      tien,
      tenNguoi,
      vatTu,
      idThu: thayDuLieuThu(bc.nguoi) ? [...bc.idThu] : [],
      lichTruc,
      lichGhiChu,
      dangTrongCa: nguoiDangTrongCa(theGioi),
      quyen: {
        mo_ca: quyenTheoCa("mo_ca", bc.nguoi, boiCanh),
        giao_ca: quyenTheoCa("giao_ca", bc.nguoi, boiCanh),
        ket_ca: quyenTheoCa("ket_ca", bc.nguoi, boiCanh),
      },
      quyenNhan: quyenNhanCa({ nguoi_lap: "" }, bc.nguoi),
      binhLuanQuanTri,
    });
  });
}

/** 1 dòng thanh KPI doanh thu (BOD 17/12). */
export interface DongKpi extends KpiNguoi {
  id: string;
  ten: string;
  laToi: boolean;
}

/**
 * Thanh KPI doanh thu cộng dồn từng nhân viên. Nhân viên thấy của mình; quản trị thấy mọi
 * nhân viên (không tính quản trị, không tính tài khoản thử). Số chỉ đổi khi có phiếu
 * Giao ca / Kết ca hoàn tất.
 */
export async function actionKpiCa(token: string | null): Promise<KetQuaCa<DongKpi[]>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    const homNay = ngayVN();
    const tuNgay = ngayBatDauPhieuKpi();
    const bc = await boiCanhNguoi(kho, nv);
    if (bc.nguoi.laThu) return xong([]);
    const ngay = homNay >= tuNgay ? cacNgay(tuNgay, homNay) : [];
    const [dsPhieu, lich] = await Promise.all([
      Promise.all(ngay.map((d) => kho.layPhieuTheoNgay(d))),
      ngay.length > 0 ? kho.layLichTruc(tuNgay, homNay) : Promise.resolve([]),
    ]);
    const phieu = phieuDoanhThu(dsPhieu.flat(), bc.idThu);
    const dsTien = await kho.layTienNhieuPhieu(phieu.map((p) => p.id));
    const tien: Record<string, CaTien> = {};
    for (const t of dsTien) tien[t.phieu_id] = t;
    const theoNguoi = phanBoDoanhThu(phieu, tien, lich, tuNgay);
    const nhanVien = bc.nhanVien.filter(
      (x) =>
        !x.la_tai_khoan_thu &&
        x.vai_tro !== "quan_tri" &&
        (bc.nguoi.laQuanTri || x.id === nv.id) &&
        (x.id === nv.id || NEN_KPI[x.id] !== undefined || theoNguoi.has(x.id)),
    );
    const dong = nhanVien.map((x) => ({
      id: x.id,
      ten: x.ten,
      laToi: x.id === nv.id,
      ...tinhKpi(NEN_KPI[x.id] ?? 0, theoNguoi.get(x.id) ?? [], homNay),
    }));
    dong.sort((a, b) => Number(b.laToi) - Number(a.laToi) || b.tong - a.tong);
    return xong(dong);
  });
}

export async function actionMucChecklist(
  token: string | null,
  loai: LoaiPhieu,
): Promise<KetQuaCa<CaMucChecklist[]>> {
  return chay(token, "nhan_vien", async (_nv, kho) =>
    xong(await kho.layMucChecklist(trongDs(loai, LOAI_PHIEU, "Loại phiếu"))),
  );
}

export interface GoiYSanPham {
  id: string;
  ten: string;
  nhan: string;
  barcode: string | null;
  anh: string | null;
  quy_cach: string | null;
  don_vi: DonViDem;
}

export async function actionTimSanPhamCa(
  token: string | null,
  chuoiTim: string,
): Promise<KetQuaCa<GoiYSanPham[]>> {
  return chay(token, "nhan_vien", async () => {
    if (typeof chuoiTim !== "string" || chuoiTim.length > 100)
      throw new LoiNhap("Chuỗi tìm không hợp lệ");
    return xong(
      timSanPhamNhap(await laySanPhamCaServer(), chuoiTim).map((sp) => ({
        id: sp.id,
        ten: sp.ten_hien_thi,
        nhan: sp.thuong_hieu,
        barcode: sp.barcode,
        anh: sp.anh,
        quy_cach: sp.quy_cach,
        don_vi: donViDem(sp),
      })),
    );
  });
}

// ===================== Phiếu =====================

export interface PhieuNhap {
  loai: LoaiPhieu;
  checklist?: Record<string, GiaTriChecklist>;
  vat_tu?: Record<string, GiaTriVatTu | number>;
  ghi_chu?: string | null;
  /** Lập phiếu mới thay phiếu đã khóa. */
  thay_cho?: string | null;
}

export async function actionTaoPhieu(
  token: string | null,
  vao: PhieuNhap,
): Promise<KetQuaCa<CaPhieu>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    if (!laDoiTuong(vao)) throw new LoiNhap("Dữ liệu phiếu không hợp lệ");
    if (nv.vaiTro !== "quan_tri" && quaGioTuDong(ngayVN()))
      return loi("khong_quyen", `Đã quá ${GIO_TU_DONG}, không lập phiếu mới cho hôm nay.`);
    const loai = trongDs(vao.loai, LOAI_PHIEU, "Loại phiếu");
    const thayCho = chuoi(vao.thay_cho, "Phiếu cũ", 64);
    const homNay = ngayVN();
    const bc = await boiCanhNguoi(kho, nv);
    if (thayCho) {
      const cu = await kho.layPhieu(thayCho);
      if (!cu || cu.loai !== loai || !thayPhieu(bc, cu)) throw new LoiNhap("Phiếu cũ không hợp lệ");
      // Bảo mật 13/12: phiếu thay cũng theo luật ngày, thế giới thật / thử và người đang trong ca
      const phieuHomNay = await kho.layPhieuTheoNgay(homNay);
      const { theGioi } = await quyenHomNay(kho, bc, homNay, phieuHomNay);
      const q = quyenThayPhieu(cu, bc.nguoi, {
        phieu: theGioi,
        ten: bc.ten,
        homNay,
        cungTheGioi: cungTheGioi(bc, cu),
        phieuHomNay,
      });
      if (!q.duoc) return loi("khong_quyen", q.lyDo ?? "Không lập được phiếu thay");
    } else {
      // #206/#207: quyền theo người đang trong ca (lịch không cấp quyền). Phiếu thay phiếu cũ có luật riêng ở trên.
      const q = quyenTheoCa(loai, bc.nguoi, (await quyenHomNay(kho, bc, homNay)).boiCanh);
      if (!q.duoc) return loi("khong_quyen", q.lyDo ?? "Bạn không phụ trách ca này");
    }
    const p = await kho.taoPhieu({
      ngay: homNay,
      loai,
      nguoi_lap: nv.id,
      checklist:
        vao.checklist === undefined ? {} : docChecklist(vao.checklist, await kho.layMucChecklist(loai)),
      vat_tu: vao.vat_tu === undefined ? {} : docVatTu(vao.vat_tu),
      ghi_chu: chuoi(vao.ghi_chu, "Ghi chú"),
      thay_cho: thayCho,
    });
    return xong(p);
  });
}

async function layPhieuCuaToi(
  kho: KhoCa,
  nv: NhanVienDaXacThuc,
  id: unknown,
): Promise<CaPhieu | { ok: false; ma: MaLoiCa; loi: string }> {
  if (typeof id !== "string" || !id || id.length > 64) throw new LoiNhap("Mã phiếu không hợp lệ");
  const p = await kho.layPhieu(id);
  if (!p) return loi("khong_tim_thay", "Không tìm thấy phiếu");
  if (p.nguoi_lap !== nv.id) return loi("khong_quyen", "Chỉ người lập phiếu được sửa phiếu");
  if (quaGioTuDong(p.ngay)) return loi("khong_quyen", CAU_DA_TU_DONG);
  return p;
}

/** BOD 12/12: sau 22:00 phiếu của ngày đó tự đóng, nhân viên không sửa nữa. */
const CAU_DA_TU_DONG = `Đã quá ${GIO_TU_DONG}, phiếu đã tự đóng. Chỉ quản trị sửa được.`;

/** Đóng phiếu quá hạn trước khi đọc (dự phòng khi cron chưa chạy); lỗi thì bỏ qua. */
async function dongQuaHan(kho: KhoCa): Promise<void> {
  try {
    await dongPhieuQuaHan(kho);
  } catch (e) {
    console.error("[Ca] Tự đóng khi mở app lỗi", e);
  }
}

export async function actionLuuNhapPhieu(
  token: string | null,
  id: string,
  sua: Pick<PhieuNhap, "checklist" | "vat_tu" | "ghi_chu">,
): Promise<KetQuaCa<CaPhieu>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    const p = await layPhieuCuaToi(kho, nv, id);
    if ("ok" in p) return p;
    if (!laDoiTuong(sua)) throw new LoiNhap("Dữ liệu phiếu không hợp lệ");
    if (!phieuConSuaNoiDung(p)) throw new LoiNhap("Phiếu đã nhận, không sửa được");
    const moi = await kho.capNhatPhieu(p.id, {
      ...(sua.checklist !== undefined && {
        checklist: docChecklist(sua.checklist, await kho.layMucChecklist(p.loai), p.checklist),
      }),
      ...(sua.vat_tu !== undefined && { vat_tu: docVatTu(sua.vat_tu) }),
      ...(sua.ghi_chu !== undefined && { ghi_chu: chuoi(sua.ghi_chu, "Ghi chú") }),
    });
    if (!moi) return loi("khong_tim_thay", "Không tìm thấy phiếu");
    return xong(moi);
  });
}

/**
 * Tiếp nhận phiếu nháp do người khác lỡ bấm "Bắt đầu" (#206): đổi `nguoi_lap` sang người gọi.
 * Người gọi phải có quyền làm loại phiếu đó và cùng thế giới (thật / thử) với phiếu.
 */
export async function actionTiepNhanPhieu(
  token: string | null,
  id: string,
): Promise<KetQuaCa<CaPhieu>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    if (typeof id !== "string" || !id || id.length > 64) throw new LoiNhap("Mã phiếu không hợp lệ");
    const [p, bc] = await Promise.all([kho.layPhieu(id), boiCanhNguoi(kho, nv)]);
    if (!p || !thayPhieu(bc, p)) return loi("khong_tim_thay", "Không tìm thấy phiếu");
    if (p.trang_thai !== "nhap") throw new LoiNhap("Chỉ tiếp nhận được phiếu còn nháp");
    if (p.nguoi_lap === nv.id) throw new LoiNhap("Phiếu này đã là của bạn");
    if (!cungTheGioi(bc, p)) return loi("khong_quyen", "Tài khoản thử không tiếp nhận phiếu thật");
    const q = quyenTheoCa(p.loai, bc.nguoi, (await quyenHomNay(kho, bc, p.ngay)).boiCanh);
    if (!q.duoc) return loi("khong_quyen", q.lyDo ?? "Bạn không phụ trách ca này");
    const moi = await kho.capNhatPhieu(p.id, { nguoi_lap: nv.id }, "nhap");
    if (!moi) throw new LoiNhap("Phiếu không còn là nháp");
    return xong(moi);
  });
}

/** Huỷ phiếu nháp (#206): người lập hoặc quản trị. Lý do ngắn, không bắt buộc. */
export async function actionHuyPhieuNhap(
  token: string | null,
  id: string,
  lyDo?: string | null,
): Promise<KetQuaCa<CaPhieu>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    if (typeof id !== "string" || !id || id.length > 64) throw new LoiNhap("Mã phiếu không hợp lệ");
    const lyDoHuy = chuoi(lyDo, "Lý do huỷ", 200);
    const [p, bc] = await Promise.all([kho.layPhieu(id), boiCanhNguoi(kho, nv)]);
    if (!p || !thayPhieu(bc, p)) return loi("khong_tim_thay", "Không tìm thấy phiếu");
    if (p.nguoi_lap !== nv.id && nv.vaiTro !== "quan_tri")
      return loi("khong_quyen", "Chỉ người lập hoặc quản trị được huỷ phiếu nháp");
    if (p.trang_thai !== "nhap") throw new LoiNhap("Chỉ huỷ được phiếu còn nháp");
    const moi = await kho.capNhatPhieu(
      p.id,
      { trang_thai: "huy", huy_boi: nv.id, ly_do_huy: lyDoHuy, hoan_tat_luc: new Date().toISOString() },
      "nhap",
    );
    if (!moi) throw new LoiNhap("Phiếu không còn là nháp");
    return xong(moi);
  });
}

/** Kiểm trước khi hoàn tất / giao ca: đủ mục bắt buộc, vật tư thiếu có ghi chú. */
async function kiemTruocHoanTat(kho: KhoCa, p: CaPhieu): Promise<void> {
  const muc = await kho.layMucChecklist(p.loai);
  const thieu = muc.filter((m) => m.bat_buoc && !mucDaLam(m, p.checklist[String(m.id)]));
  if (thieu.length > 0)
    throw new LoiNhap(`Còn ${thieu.length} mục bắt buộc chưa làm: ${thieu[0].noi_dung}`);
  // Vật tư chỉ có ở mở ca, kết ca: Sample còn ít / hết và "Khác" có tích thì phải có ghi chú
  if (p.loai !== "giao_ca") {
    const thieuGhiChu = loiVatTu(await kho.layVatTu(), chuanHoaVatTu(p.vat_tu));
    if (thieuGhiChu) throw new LoiNhap(thieuGhiChu);
  }
}

/**
 * Bảo mật 13/12: lúc hoàn tất / giao ca kiểm lại quyền theo ca như lúc lập phiếu (người lập phiếu
 * nháp có thể không còn là người đang trong ca). Mở ca: ai cũng được. Người đang trong ca thật sự
 * dùng "Tiếp nhận phiếu này" để làm tiếp phiếu nháp của người khác.
 */
async function kiemQuyenHoanTat(
  kho: KhoCa,
  nv: NhanVienDaXacThuc,
  p: CaPhieu,
): Promise<{ ok: false; ma: MaLoiCa; loi: string } | null> {
  if (p.loai === "mo_ca" || nv.vaiTro === "quan_tri") return null;
  const bc = await boiCanhNguoi(kho, nv);
  const q = quyenTheoCa(p.loai, bc.nguoi, (await quyenHomNay(kho, bc, p.ngay)).boiCanh);
  return q.duoc ? null : loi("khong_quyen", q.lyDo ?? "Bạn không phụ trách ca này");
}

/** Hoàn tất mở ca / kết ca: nhap → xong. */
export async function actionHoanTatPhieu(
  token: string | null,
  id: string,
): Promise<KetQuaCa<CaPhieu>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    const p = await layPhieuCuaToi(kho, nv, id);
    if ("ok" in p) return p;
    if (p.loai === "giao_ca") throw new LoiNhap("Phiếu giao ca dùng nút Giao ca");
    if (p.trang_thai !== "nhap") throw new LoiNhap("Phiếu đã hoàn tất");
    const cam = await kiemQuyenHoanTat(kho, nv, p);
    if (cam) return cam;
    await kiemTruocHoanTat(kho, p);
    const moi = await kho.capNhatPhieu(
      p.id,
      { trang_thai: "xong", hoan_tat_luc: new Date().toISOString() },
      "nhap",
    );
    if (!moi) throw new LoiNhap("Phiếu đã hoàn tất");
    return xong(moi);
  });
}

/** Giao ca: nhap → cho_nhan (người giao bấm). */
export async function actionGiaoCa(token: string | null, id: string): Promise<KetQuaCa<CaPhieu>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    const p = await layPhieuCuaToi(kho, nv, id);
    if ("ok" in p) return p;
    if (p.loai !== "giao_ca") throw new LoiNhap("Không phải phiếu giao ca");
    if (p.trang_thai !== "nhap") throw new LoiNhap("Phiếu đã giao");
    const cam = await kiemQuyenHoanTat(kho, nv, p);
    if (cam) return cam;
    await kiemTruocHoanTat(kho, p);
    const moi = await kho.capNhatPhieu(
      p.id,
      { trang_thai: "cho_nhan", hoan_tat_luc: new Date().toISOString() },
      "nhap",
    );
    if (!moi) throw new LoiNhap("Phiếu đã giao");
    return xong(moi);
  });
}

async function nhanPhieu(
  token: string | null,
  id: string,
  ketQua: "xong" | "bao_lech",
  lyDo: unknown,
  anh: unknown = [],
): Promise<KetQuaCa<CaPhieu>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    if (typeof id !== "string" || !id || id.length > 64) throw new LoiNhap("Mã phiếu không hợp lệ");
    const lyDoLech = ketQua === "bao_lech" ? chuoi(lyDo, "Lý do lệch") : null;
    if (ketQua === "bao_lech" && !lyDoLech) throw new LoiNhap("Báo lệch cần ghi lý do");
    if (!Array.isArray(anh) || anh.length > SO_ANH_SAI_SOT_TOI_DA)
      throw new LoiNhap(`Tối đa ${SO_ANH_SAI_SOT_TOI_DA} ảnh`);
    if (!anh.every(laAnhDrive) || new Set(anh).size !== anh.length)
      throw new LoiNhap("Ảnh không hợp lệ");
    const [p, bc] = await Promise.all([kho.layPhieu(id), boiCanhNguoi(kho, nv)]);
    if (!p || !thayPhieu(bc, p)) return loi("khong_tim_thay", "Không tìm thấy phiếu");
    if (p.loai !== "giao_ca" || p.trang_thai !== "cho_nhan")
      throw new LoiNhap("Phiếu không ở trạng thái chờ nhận");
    if (quaGioTuDong(p.ngay)) return loi("khong_quyen", CAU_DA_TU_DONG);
    if (!cungTheGioi(bc, p)) return loi("khong_quyen", "Tài khoản thử không nhận ca thật");
    // #207: nhận ca = bất kỳ nhân viên nào khác người giao (lịch không cấp quyền)
    const q = quyenNhanCa(p, bc.nguoi);
    if (!q.duoc) return loi("khong_quyen", q.lyDo ?? "Bạn không phụ trách ca này");
    const moi = await kho.capNhatPhieu(
      p.id,
      {
        trang_thai: ketQua,
        nguoi_nhan: nv.id,
        nhan_luc: new Date().toISOString(),
        ...(lyDoLech && { ly_do_lech: lyDoLech }),
      },
      "cho_nhan",
    );
    if (!moi) throw new LoiNhap("Phiếu đã được nhận");
    if (ketQua !== "bao_lech" || anh.length === 0) return xong(moi);
    // Ảnh ghi ở lần cập nhật thứ 2: trigger DB chỉ cho bước nhận ca đổi 4 cột trạng thái,
    // còn sau khi nhận thì phiếu sửa được trong 15 phút kể từ `nhan_luc`.
    const coAnh = await kho.capNhatPhieu(p.id, { anh: [...p.anh, ...(anh as string[])] }, "bao_lech");
    return xong(coAnh ?? moi);
  });
}

/** Nhận ca: cho_nhan → xong (người nhận khác người giao). */
export async function actionNhanCa(token: string | null, id: string): Promise<KetQuaCa<CaPhieu>> {
  return nhanPhieu(token, id, "xong", null);
}

/**
 * Có sai sót: cho_nhan → bao_lech, bắt buộc ghi chú; kèm tối đa 10 ảnh đã tải lên Drive
 * (`drive:<id>` do `actionTaiAnhCa` trả).
 */
export async function actionBaoLech(
  token: string | null,
  id: string,
  lyDo: string,
  anh: string[] = [],
): Promise<KetQuaCa<CaPhieu>> {
  return nhanPhieu(token, id, "bao_lech", lyDo, anh);
}

// ===================== Tiền =====================

export type TienNhap = Partial<Omit<CaTienGhi, "phieu_id" | "quan_tri_sua_boi" | "quan_tri_sua_luc">>;

const COT_TIEN_SO = [
  "tien_mat_pos",
  "the_pos",
  "chuyen_khoan_pos",
  "vi_khac_pos",
  "hoan_tien_pos",
  "hoan_tien_mat",
  "bill_huy",
  "quy_dau",
  "tien_nop",
] as const;

function tienMacDinh(phieuId: string): CaTienGhi {
  return {
    phieu_id: phieuId,
    tien_mat_pos: 0,
    the_pos: 0,
    chuyen_khoan_pos: 0,
    vi_khac_pos: 0,
    hoan_tien_pos: 0,
    hoan_tien_mat: 0,
    so_hoa_don: null,
    bill_tu: null,
    bill_den: null,
    bill_huy: 0,
    ly_do_bill_huy: null,
    quy_dau: 0,
    menh_gia: {},
    tien_mat_thuc: null,
    ly_do_chenh_lech: null,
    hoa_don_do: null,
    tien_nop: 0,
    quy_ban_giao: null,
  };
}

/** Lưu tiền POS + đếm két của phiếu (gộp với bản đã lưu). Không ghi `chenh_lech`. */
export async function actionLuuTien(
  token: string | null,
  phieuId: string,
  vao: TienNhap,
): Promise<KetQuaCa<CaTien>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    const p = await layPhieuCuaToi(kho, nv, phieuId);
    if ("ok" in p) return p;
    if (!laDoiTuong(vao)) throw new LoiNhap("Dữ liệu tiền không hợp lệ");
    if (!phieuConSuaNoiDung(p)) throw new LoiNhap("Phiếu đã nhận, không sửa được");
    return xong(await kho.luuTien(ganTien(p.id, await kho.layTien(p.id), vao)));
  });
}

/** Ô tiền đúng loại phiếu: mở ca chỉ quỹ đầu, giao / kết ca không có quỹ đầu. */
function tienTheoLoai(loai: LoaiPhieu, t: TienNhapMay): TienNhap {
  const { quy_dau, ...con } = t;
  return (loai === "mo_ca" ? (quy_dau === undefined ? {} : { quy_dau }) : con) as TienNhap;
}

function docLucMay(x: unknown): string | null {
  if (typeof x !== "string" || x.length > 40) return null;
  const t = Date.parse(x);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

/**
 * BOD 13/12: nháp trên máy tự gửi lên (ngừng tay 10 giây, ẩn / đóng trang, mở lại app).
 * - Phiếu còn nháp của tôi, chưa quá giờ tự đóng: ghi vào phiếu như tự lưu, vẫn là nháp → "phieu".
 * - Phiếu đã tự đóng (hoặc quá giờ mà chưa đóng): KHÔNG đổi phiếu. Số trên máy khác server thì cất
 *   vào `ca_nhap_may` cho quản trị xem → "cho_duyet"; giống server → "trung".
 * - Phiếu tôi đã tự bấm hoàn tất, phiếu của người khác, đã huỷ, không còn: "bo" (máy xoá nháp).
 */
export async function actionLuuNhap(
  token: string | null,
  phieuId: string,
  goi: GoiNhap,
): Promise<KetQuaCa<{ cach: CachLuuNhap }>> {
  return chay<{ cach: CachLuuNhap }>(token, "nhan_vien", async (nv, kho) => {
    if (typeof phieuId !== "string" || !phieuId || phieuId.length > 64)
      throw new LoiNhap("Mã phiếu không hợp lệ");
    if (!laDoiTuong(goi)) throw new LoiNhap("Dữ liệu nháp không hợp lệ");
    if (JSON.stringify(goi).length > 50_000) throw new LoiNhap("Nháp quá lớn");
    const p = await kho.layPhieu(phieuId);
    if (!p || p.nguoi_lap !== nv.id || p.trang_thai === "huy") return xong({ cach: "bo" as const });
    const tien = goi.tien === undefined || goi.tien === null ? undefined : locTienNhap(goi.tien);

    if (p.trang_thai === "nhap" && !quaGioTuDong(p.ngay)) {
      const sua: Parameters<KhoCa["capNhatPhieu"]>[1] = {};
      if (goi.checklist !== undefined && goi.checklist !== null)
        sua.checklist = docChecklist(goi.checklist, await kho.layMucChecklist(p.loai), p.checklist);
      if (goi.vat_tu !== undefined && goi.vat_tu !== null) sua.vat_tu = docVatTu(goi.vat_tu);
      if (goi.ghi_chu !== undefined) sua.ghi_chu = chuoi(goi.ghi_chu, "Ghi chú");
      if (Object.keys(sua).length > 0) await kho.capNhatPhieu(p.id, sua, "nhap");
      if (tien) await kho.luuTien(ganTien(p.id, await kho.layTien(p.id), tienTheoLoai(p.loai, tien)));
      return xong({ cach: "phieu" as const });
    }

    // Phiếu đã khoá. Chỉ cất khi hệ thống đóng thay (người lập chưa tự bấm hoàn tất).
    const heThongDong = laTuDong(p) || (p.trang_thai === "nhap" && quaGioTuDong(p.ngay));
    if (!heThongDong) return xong({ cach: "bo" as const });
    const tienMay = tien ? (tienTheoLoai(p.loai, tien) as TienNhapMay) : undefined;
    const tienKhac = tienMay && tienCoSo(tienMay) && tienKhacServer(tienMay, await kho.layTien(p.id));
    const checklist = goi.checklist
      ? docChecklist(goi.checklist, await kho.layMucChecklist(p.loai), p.checklist)
      : null;
    const checklistKhac =
      checklist !== null &&
      Object.entries(checklist).some(
        ([k, v]) => v !== null && v !== false && v !== "" && p.checklist[k] !== v,
      );
    const ghiChu = chuoi(goi.ghi_chu, "Ghi chú");
    const ghiChuKhac = ghiChu !== null && ghiChu !== (p.ghi_chu ?? null);
    if (!tienKhac && !checklistKhac && !ghiChuKhac) return xong({ cach: "trung" as const });
    await kho.luuNhapMay({
      phieu_id: p.id,
      nguoi: nv.id,
      du_lieu: {
        tien: tienKhac ? (tienMay as Record<string, unknown>) : null,
        checklist: checklistKhac ? checklist : null,
        vat_tu: null,
        ghi_chu: ghiChuKhac ? ghiChu : null,
      },
      luu_tren_may_luc: docLucMay(goi.luc),
    });
    return xong({ cach: "cho_duyet" as const });
  });
}

/**
 * Gộp tiền gửi lên với bản đã lưu (chỉ các cột tiền; không bao giờ nhận cột dấu quản trị
 * `quan_tri_sua_*` từ client).
 */
function ganTien(phieuId: string, cu: CaTien | null, vao: TienNhap): CaTienGhi {
  if (!laDoiTuong(vao)) throw new LoiNhap("Dữ liệu tiền không hợp lệ");
  const t: CaTienGhi = { ...tienMacDinh(phieuId) };
  if (cu) {
    for (const k of Object.keys(t) as Array<keyof CaTienGhi>) {
      (t as unknown as Record<string, unknown>)[k] = cu[k];
    }
  }
  for (const k of COT_TIEN_SO) if (vao[k] !== undefined) t[k] = soNguyen(vao[k], k);
  if (vao.so_hoa_don !== undefined) t.so_hoa_don = soNguyenHoacNull(vao.so_hoa_don, "Số hóa đơn");
  if (vao.quy_ban_giao !== undefined)
    t.quy_ban_giao = soNguyenHoacNull(vao.quy_ban_giao, "Quỹ bàn giao");
  if (vao.bill_tu !== undefined) t.bill_tu = chuoi(vao.bill_tu, "Bill từ", 50);
  if (vao.bill_den !== undefined) t.bill_den = chuoi(vao.bill_den, "Bill đến", 50);
  if (vao.ly_do_bill_huy !== undefined)
    t.ly_do_bill_huy = chuoi(vao.ly_do_bill_huy, "Lý do hủy bill");
  if (vao.ly_do_chenh_lech !== undefined)
    t.ly_do_chenh_lech = chuoi(vao.ly_do_chenh_lech, "Lý do chênh lệch");
  if (vao.hoa_don_do !== undefined) t.hoa_don_do = chuoi(vao.hoa_don_do, "Hoá đơn đỏ", 500);
  if (vao.menh_gia !== undefined) {
    t.menh_gia = docMenhGia(vao.menh_gia);
    // Đếm theo mệnh giá thì tiền mặt thực là tổng mệnh giá (trừ khi gửi kèm số khác).
    if (vao.tien_mat_thuc === undefined) t.tien_mat_thuc = tienMatTuMenhGia(t.menh_gia);
  }
  if (vao.tien_mat_thuc !== undefined)
    t.tien_mat_thuc = soNguyenHoacNull(vao.tien_mat_thuc, "Tiền mặt thực");

  if (t.bill_huy > 0 && !t.ly_do_bill_huy) throw new LoiNhap("Hủy bill cần ghi lý do");
  return t;
}

export async function actionLayTien(
  token: string | null,
  phieuId: string,
): Promise<KetQuaCa<CaTien | null>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    if (typeof phieuId !== "string" || !phieuId || phieuId.length > 64)
      throw new LoiNhap("Mã phiếu không hợp lệ");
    const [p, bc] = await Promise.all([kho.layPhieu(phieuId), boiCanhNguoi(kho, nv)]);
    if (!p || !xemDuocPhieu(bc, p)) return xong(null);
    return xong(await kho.layTien(phieuId));
  });
}

// ===================== Dòng nhập: đếm hàng, xuất nhập kho, hàng lỗi =====================

const CAU_GIAO_CA_KHONG_DEM = "Giao ca không cần đếm sản phẩm. Chỉ đếm lúc mở ca và kết ca.";

/** Đọc và kiểm nội dung 1 dòng (gộp với dòng cũ khi sửa). */

async function docNoiDung<B extends BangDong>(
  kho: KhoCa,
  nv: NhanVienDaXacThuc,
  bang: B,
  vao: unknown,
  cu?: NoiDungDong<B>,
): Promise<NoiDungDong<B>> {
  if (!laDoiTuong(vao)) throw new LoiNhap("Dữ liệu không hợp lệ");
  const gop: Record<string, unknown> = { ...(cu ?? {}) };
  for (const [k, v] of Object.entries(vao)) if (v !== undefined) gop[k] = v;
  const san_pham_id = chuoiBatBuoc(gop.san_pham_id, "sản phẩm", 100);

  if (bang === "ca_dem_hang") {
    const phieu_id = chuoi(gop.phieu_id, "Phiếu", 64);
    if (phieu_id && phieu_id !== cu?.["phieu_id" as keyof NoiDungDong<B>]) {
      const p = await kho.layPhieu(phieu_id);
      if (!p) throw new LoiNhap("Phiếu không tồn tại");
      // BOD 13/12: giao giữa ca không đếm sản phẩm, không nhận dòng đếm mới gắn phiếu giao ca
      if (p.loai === "giao_ca") throw new LoiNhap(CAU_GIAO_CA_KHONG_DEM);
    }
    const che_do = trongDs(gop.che_do, CHE_DO_DEM, "Chế độ đếm");
    if (che_do === "kiem_ke" && nv.vaiTro !== "quan_tri")
      throw new LoiNhap("Chỉ quản trị mở kiểm kê");
    const kq: NoiDungDong<"ca_dem_hang"> = {
      phieu_id,
      che_do,
      san_pham_id,
      so_luong: soNguyen(gop.so_luong, "Số lượng", 0),
    };
    return kq as NoiDungDong<B>;
  }
  if (bang === "ca_xuat_nhap_kho") {
    const kq: NoiDungDong<"ca_xuat_nhap_kho"> = {
      chieu: trongDs(gop.chieu, CHIEU_XUAT_NHAP, "Chiều"),
      san_pham_id,
      so_luong: soNguyen(gop.so_luong, "Số lượng", 1),
      ghi_chu: chuoi(gop.ghi_chu, "Ghi chú"),
    };
    return kq as NoiDungDong<B>;
  }
  const loai = trongDs(gop.loai, LOAI_HANG_LOI, "Loại hàng lỗi");
  const anh_path = chuoi(gop.anh_path, "Ảnh", 300);
  // Ảnh mới phải là ảnh Drive do `actionTaiAnhCa` trả; đường dẫn bucket cũ chỉ được giữ nguyên
  if (anh_path && anh_path !== cu?.["anh_path" as keyof NoiDungDong<B>] && !laAnhDrive(anh_path))
    throw new LoiNhap("Ảnh không hợp lệ");
  if (HANG_LOI_CAN_ANH.includes(loai) && !anh_path) throw new LoiNhap("Hàng lỗi loại này cần ảnh");
  const kq: NoiDungDong<"ca_hang_loi"> = {
    san_pham_id,
    so_luong: soNguyen(gop.so_luong, "Số lượng", 1),
    loai,
    anh_path,
    so_hoa_don: chuoi(gop.so_hoa_don, "Số hóa đơn", 50),
    ghi_chu: chuoi(gop.ghi_chu, "Ghi chú"),
  };
  return kq as NoiDungDong<B>;
}

function noiDungCua<B extends BangDong>(dong: DongTheoBang[B]): NoiDungDong<B> {
  const o: Record<string, unknown> = { ...dong };
  for (const k of ["id", "ngay", "nguoi", "luc", "sua_luc", "thay_cho"]) delete o[k];
  return o as NoiDungDong<B>;
}

/** Phiếu gắn với dòng đếm (chỉ bảng đếm hàng có `phieu_id`). */
function phieuCuaNoiDung(nd: unknown): string | null {
  const id = (nd as { phieu_id?: unknown }).phieu_id;
  return typeof id === "string" && id ? id : null;
}

function kiemBang(bang: unknown): BangDong {
  return trongDs(bang, BANG_DONG, "Bảng");
}

function kiemId(id: unknown): number {
  if (typeof id !== "number" || !Number.isSafeInteger(id) || id <= 0)
    throw new LoiNhap("Mã dòng không hợp lệ");
  return id;
}

// ===================== Tồn hàng (#207) =====================

/** Dòng dùng để tính tồn theo thế giới người gọi: tài khoản thử → dòng thử; còn lại → dòng thật
 * (quản trị bật "Tính cả dữ liệu thử" thì lấy hết). */
function dongTinhTon<T extends { nguoi: string }>(ds: readonly T[], bc: BoiCanhNguoi, kemThu = false): T[] {
  if (bc.nguoi.laThu) return ds.filter((d) => bc.idThu.has(d.nguoi));
  if (kemThu && bc.nguoi.laQuanTri) return [...ds];
  return ds.filter((d) => !bc.idThu.has(d.nguoi));
}

async function tinhTon(kho: KhoCa, bc: BoiCanhNguoi, kemThu = false, boDongId?: { bang: BangDong; id: number }) {
  const [dem, xuatNhap, loiHang] = await Promise.all([
    kho.layDongTatCa("ca_dem_hang"),
    kho.layDongTatCa("ca_xuat_nhap_kho"),
    kho.layDongTatCa("ca_hang_loi"),
  ]);
  const bo = <T extends { id: number }>(b: BangDong, ds: T[]) =>
    boDongId && boDongId.bang === b ? ds.filter((d) => d.id !== boDongId.id) : ds;
  return tonHang({
    dem: dongTinhTon(bo("ca_dem_hang", dem), bc, kemThu),
    xuatNhap: dongTinhTon(bo("ca_xuat_nhap_kho", xuatNhap), bc, kemThu),
    loi: dongTinhTon(bo("ca_hang_loi", loiHang), bc, kemThu),
  });
}

/**
 * #207: chỉ người đang trong ca (hoặc quản trị) được ghi vào tồn hàng. Ngoại lệ: dòng đếm gắn
 * phiếu do chính người gọi lập và phiếu còn sửa được (vd bước 02 Mở ca, lúc ca chưa bắt đầu).
 */
async function kiemQuyenTon(
  kho: KhoCa,
  nv: NhanVienDaXacThuc,
  bc: BoiCanhNguoi,
  phieuId: string | null | undefined,
): Promise<{ ok: false; ma: MaLoiCa; loi: string } | null> {
  if (bc.nguoi.laQuanTri) return null;
  if (phieuId) {
    const p = await kho.layPhieu(phieuId);
    if (p) {
      // BOD 17/12: chỉ người lập đếm vào phiếu của mình (không phiếu người khác, phiếu huỷ)
      if (p.nguoi_lap !== nv.id || p.trang_thai === "huy" || !cungTheGioi(bc, p))
        return loi("khong_quyen", CAU_PHIEU_NGUOI_KHAC);
      const moc = mocDongHo(p);
      if (p.trang_thai === "nhap" || (phieuConSuaNoiDung(p) && moc !== null && conSuaDuoc(moc))) return null;
      // Quá 15 phút: người lập còn trong ca vẫn đếm / sửa số (giống DB `ca_nguoi_lap_trong_ca`)
      if (nguoiLapConTrongCa(p, await kho.layPhieuTheoNgay(p.ngay), bc.idThu)) return null;
      return loi("khong_quyen", CAU_PHIEU_DA_KHOA);
    }
  }
  const { theGioi } = await quyenHomNay(kho, bc, ngayVN());
  const q = quyenSuaTonHang(bc.nguoi, theGioi);
  return q.duoc ? null : loi("khong_quyen", q.lyDo ?? CAU_CHI_NGUOI_TRONG_CA);
}

const CAU_PHIEU_NGUOI_KHAC = "Chỉ người lập phiếu được đếm vào phiếu này.";
const CAU_PHIEU_DA_KHOA = "Phiếu đã khoá (đã giao ca / kết ca), không đếm thêm vào phiếu này.";
const CAU_DEM_NGUOI_KHAC = "Mã này người khác đã đếm trong ca. Bạn chỉ xem được.";

/**
 * BOD 12/12: đếm quầy mở riêng (không gắn phiếu) không được đếm đè lần đếm người khác đã nhập
 * trong ca hiện tại. Quản trị luôn được.
 */
async function kiemDemNguoiKhac(kho: KhoCa, bc: BoiCanhNguoi, nv: NhanVienDaXacThuc, nd: unknown) {
  const d = nd as { che_do?: unknown; san_pham_id?: unknown; phieu_id?: unknown };
  if (bc.nguoi.laQuanTri || d.che_do !== "ke" || phieuCuaNoiDung(nd) || typeof d.san_pham_id !== "string")
    return null;
  const [ton, { theGioi }] = await Promise.all([tinhTon(kho, bc), quyenHomNay(kho, bc, ngayVN())]);
  const lan = tonCua(ton, d.san_pham_id).demQuay;
  return demCuaNguoiKhacTrongCa(lan, nv.id, batDauCaHienTai(theGioi))
    ? loi("khong_quyen", CAU_DEM_NGUOI_KHAC)
    : null;
}

const CAU_RA_KE_VUOT_KHO = "Lấy ra kệ nhiều hơn số trong Kho: hãy ghi chú lý do";

/** Lấy ra kệ > Kho thì bắt ghi chú (mục 4). `boDong`: dòng cũ đang được thay. */
async function kiemRaKe<B extends BangDong>(
  kho: KhoCa,
  bc: BoiCanhNguoi,
  bang: B,
  nd: NoiDungDong<B>,
  boDong?: number,
): Promise<void> {
  if (bang !== "ca_xuat_nhap_kho") return;
  const x = nd as NoiDungDong<"ca_xuat_nhap_kho">;
  if (x.chieu !== "ra_ke" || x.ghi_chu) return;
  const ton = await tinhTon(kho, bc, false, boDong ? { bang, id: boDong } : undefined);
  if (raKeVuotKho(x.so_luong, tonCua(ton, x.san_pham_id).kho)) throw new LoiNhap(CAU_RA_KE_VUOT_KHO);
}

export interface TonHangCa {
  ngay: string;
  /** Tồn mọi sản phẩm có dòng, theo thế giới người xem. */
  ton: TonHangSp[];
  dangTrongCa: { id: string | null; daKetCa: boolean };
  /** Mốc bắt đầu ca hiện tại: lần đếm quầy người khác nhập sau mốc này chỉ được xem. */
  batDauCa: string | null;
  /** Số đếm quầy hôm nay theo phiếu (khóa = phiếu id): tiến độ và xem lại số trong phiếu. */
  demPhieu: Record<string, DemPhieu>;
  /** Quyền sửa (đếm, ra kệ, nhận hàng, hàng lỗi) của người xem. */
  quyen: QuyenCa;
  /** Tên người đang trong ca + người ghi gần nhất, khóa = id. */
  tenNguoi: Record<string, string>;
  /** Quản trị: có dòng của tài khoản thử để bật "Tính cả dữ liệu thử". */
  coDuLieuThu: boolean;
  kemThu: boolean;
}

/** Màn Tồn hàng: mọi nhân viên xem; chỉ người đang trong ca / quản trị sửa (#207). */
export async function actionTonHang(
  token: string | null,
  kemThu = false,
): Promise<KetQuaCa<TonHangCa>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    const ngay = ngayVN();
    const bc = await boiCanhNguoi(kho, nv);
    const kem = kemThu === true && bc.nguoi.laQuanTri;
    const [ton, { theGioi }, demTatCa, demHomNay] = await Promise.all([
      tinhTon(kho, bc, kem),
      quyenHomNay(kho, bc, ngay),
      bc.nguoi.laQuanTri ? kho.layDongTatCa("ca_dem_hang") : Promise.resolve([]),
      kho.layDongTheoNgay("ca_dem_hang", ngay),
    ]);
    const demPhieu = demTheoPhieu(locDongChoNguoiXem(demHomNay, bc.nguoi, bc.idThu));
    const dangTrongCa = nguoiDangTrongCa(theGioi);
    const ds = [...ton.values()];
    const tenNguoi: Record<string, string> = {};
    const them = (id: string | null | undefined) => {
      if (id) tenNguoi[id] = bc.ten[id] ?? "Nhân viên";
    };
    them(dangTrongCa.id);
    for (const p of Object.values(demPhieu)) for (const d of Object.values(p)) them(d.nguoi);
    for (const t of ds) {
      them(t.capNhat?.nguoi);
      them(t.demQuay?.nguoi);
      them(t.demKho?.nguoi);
    }
    let coDuLieuThu = false;
    if (bc.nguoi.laQuanTri && bc.idThu.size > 0) {
      const [xn, lh] = await Promise.all([
        kho.layDongTatCa("ca_xuat_nhap_kho"),
        kho.layDongTatCa("ca_hang_loi"),
      ]);
      coDuLieuThu = [...demTatCa, ...xn, ...lh].some((d) => bc.idThu.has(d.nguoi));
    }
    return xong({
      ngay,
      ton: ds,
      dangTrongCa,
      batDauCa: batDauCaHienTai(theGioi),
      demPhieu,
      quyen: quyenSuaTonHang(bc.nguoi, theGioi),
      tenNguoi,
      coDuLieuThu,
      kemThu: kem,
    });
  });
}

// ===================== Ghi dòng =====================

/** Thêm 1 dòng (đếm hàng / xuất nhập kho / hàng lỗi). Người và giờ lấy ở server. */
export async function actionThemDong<B extends BangDong>(
  token: string | null,
  bang: B,
  vao: NoiDungDong<B>,
): Promise<KetQuaCa<DongTheoBang[B]>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    const b = kiemBang(bang) as B;
    const nd = await docNoiDung(kho, nv, b, vao);
    const bc = await boiCanhNguoi(kho, nv);
    const cam = await kiemQuyenTon(kho, nv, bc, phieuCuaNoiDung(nd));
    if (cam) return cam;
    if (b === "ca_dem_hang") {
      const camDem = await kiemDemNguoiKhac(kho, bc, nv, nd);
      if (camDem) return camDem;
    }
    await kiemRaKe(kho, bc, b, nd);
    const dong = await kho.themDong(b, {
      ...nd,
      ngay: ngayVN(),
      nguoi: nv.id,
      thay_cho: null,
    } as DongMoi<B>);
    return xong(dong);
  });
}

/** Sửa dòng của chính mình trong 15 phút. Quá hạn: `qua_15_phut`. */
export async function actionSuaDong<B extends BangDong>(
  token: string | null,
  bang: B,
  id: number,
  sua: SuaDong<B>,
): Promise<KetQuaCa<DongTheoBang[B]>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    const b = kiemBang(bang) as B;
    const cu = await kho.layDong(b, kiemId(id));
    if (!cu) return loi("khong_tim_thay", "Không tìm thấy dòng");
    if (cu.nguoi !== nv.id) return loi("khong_quyen", "Chỉ người nhập được sửa dòng này");
    const nd = await docNoiDung(kho, nv, b, sua, noiDungCua<B>(cu));
    const bc = await boiCanhNguoi(kho, nv);
    const cam = await kiemQuyenTon(kho, nv, bc, phieuCuaNoiDung(nd));
    if (cam) return cam;
    await kiemRaKe(kho, bc, b, nd, cu.id);
    return xong(await kho.suaDong(b, cu.id, nd as Partial<DongTheoBang[B]>));
  });
}

/** Nhập lần mới thay dòng cũ (dòng cũ giữ làm lịch sử, dòng mới có `thay_cho`). */
export async function actionNhapLanMoi<B extends BangDong>(
  token: string | null,
  bang: B,
  idCu: number,
  vao: NoiDungDong<B>,
): Promise<KetQuaCa<DongTheoBang[B]>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    const b = kiemBang(bang) as B;
    const cu = await kho.layDong(b, kiemId(idCu));
    if (!cu) return loi("khong_tim_thay", "Không tìm thấy dòng cũ");
    // QA J1: chỉ người nhập dòng cũ (hoặc quản trị) được nhập lần mới thay nó.
    if (cu.nguoi !== nv.id && nv.vaiTro !== "quan_tri")
      return loi("khong_quyen", "Chỉ người nhập dòng cũ được nhập lần mới");
    if (await kho.coDongThayCho(b, cu.id)) throw new LoiNhap("Dòng này đã có bản mới hơn");
    const nd = await docNoiDung(kho, nv, b, vao);
    const bc = await boiCanhNguoi(kho, nv);
    const cam = await kiemQuyenTon(kho, nv, bc, phieuCuaNoiDung(nd));
    if (cam) return cam;
    await kiemRaKe(kho, bc, b, nd, cu.id);
    const dong = await kho.themDong(b, {
      ...nd,
      ngay: ngayVN(),
      nguoi: nv.id,
      thay_cho: cu.id,
    } as DongMoi<B>);
    return xong(dong);
  });
}

/** Mọi dòng hôm nay của 1 bảng (cả bản cũ). Số để tính: `dongMoiNhat` trong lib/ca/tinh. */
export async function actionDongHomNay<B extends BangDong>(
  token: string | null,
  bang: B,
): Promise<KetQuaCa<DongTheoBang[B][]>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    const [ds, bc] = await Promise.all([
      kho.layDongTheoNgay(kiemBang(bang) as B, ngayVN()),
      boiCanhNguoi(kho, nv),
    ]);
    // #206: nhân viên thật không thấy dòng của tài khoản thử (lọc ở server)
    return xong(locDongChoNguoiXem(ds, bc.nguoi, bc.idThu));
  });
}

/** Tên người nhập để hiện "· Tên" trên từng dòng Đã nhập (BOD 12/12). Id lạ → "Nhân viên". */
export async function actionTenNguoi(
  token: string | null,
  ids: string[],
): Promise<KetQuaCa<Record<string, string>>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    if (!Array.isArray(ids) || ids.length > 200) return loi("khong_hop_le", "Danh sách người không hợp lệ");
    const bc = await boiCanhNguoi(kho, nv);
    const ten: Record<string, string> = {};
    for (const id of ids) if (typeof id === "string" && id) ten[id] = bc.ten[id] ?? "Nhân viên";
    return xong(ten);
  });
}

// ===================== Ảnh =====================

const GIAY_URL_ANH = 10 * 60;

export interface NoiAnhCa {
  /** 'ban-giao' (sai sót khi nhận ca), 'hang-loi', 'quay' (ảnh quầy ở checklist). */
  loai: LoaiAnhCa;
  /** Mã phiếu hoặc mã dòng, chỉ để đặt tên file. */
  ma?: string;
  thuTu?: number;
}

/**
 * Tải 1 ảnh (JPEG base64, đã nén ở máy ≤ 300 KB) lên Google Drive qua webhook (#205).
 * Trả tham chiếu `drive:<id>` để lưu vào `ca_hang_loi.anh_path` / `ca_phieu.anh` / checklist,
 * và link mở ảnh.
 */
export async function actionTaiAnhCa(
  token: string | null,
  base64: string,
  noi: NoiAnhCa = { loai: "hang-loi" },
): Promise<KetQuaCa<{ duongDan: string; link: string }>> {
  return chay(token, "nhan_vien", async () => {
    if (typeof base64 !== "string" || base64.length > Math.ceil(ANH_TOI_DA_BYTE / 3) * 4 + 64)
      throw new LoiNhap("Ảnh quá lớn (tối đa 300 KB)");
    if (!laDoiTuong(noi)) throw new LoiNhap("Ảnh không hợp lệ");
    const loai = trongDs(noi.loai, LOAI_ANH_CA, "Loại ảnh");
    const ma = typeof noi.ma === "string" && noi.ma ? noi.ma : crypto.randomUUID();
    const thuTu = typeof noi.thuTu === "number" && Number.isInteger(noi.thuTu) && noi.thuTu > 0 && noi.thuTu <= 99 ? noi.thuTu : 1;
    const tho = base64.replace(/^data:image\/jpeg;base64,/, "");
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(tho)) throw new LoiNhap("Ảnh không hợp lệ");
    const bytes = new Uint8Array(Buffer.from(tho, "base64"));
    if (bytes.length === 0 || bytes.length > ANH_TOI_DA_BYTE)
      throw new LoiNhap("Ảnh quá lớn (tối đa 300 KB)");
    // JPEG bắt đầu bằng FF D8 FF
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff)
      throw new LoiNhap("Ảnh phải là JPEG");
    try {
      const kq = await taiAnhLenDrive(tenFileAnh(ngayVN(), loai, ma, thuTu), bytes);
      return xong({ duongDan: thamChieuDrive(kq.id), link: kq.link });
    } catch (e) {
      if (e instanceof LoiAnhDrive) return loi("loi_kho", e.message);
      throw e;
    }
  });
}

/**
 * Link xem ảnh: ảnh Drive (`drive:<id>`) trả link Drive; ảnh cũ trong bucket `ca-anh`
 * trả URL ký hạn 10 phút.
 */
export async function actionUrlAnhCa(
  token: string | null,
  duongDan: string,
): Promise<KetQuaCa<string | null>> {
  return chay(token, "nhan_vien", async (_nv, kho) => {
    const drive = linkAnhDrive(duongDan);
    if (drive) return xong(drive);
    if (typeof duongDan !== "string" || !MAU_ANH_BUCKET.test(duongDan))
      throw new LoiNhap("Ảnh không hợp lệ");
    return xong(await kho.urlAnh(duongDan, GIAY_URL_ANH));
  });
}

// ===================== #212 · Quản trị sửa phiếu + bình luận =====================

export interface QuanTriSuaNhap {
  checklist?: Record<string, GiaTriChecklist>;
  vat_tu?: Record<string, GiaTriVatTu | number>;
  ghi_chu?: string | null;
  /** Chỉ phiếu giao ca đã nhận: đổi giữa Đã nhận (`xong`) và Có sai sót (`bao_lech`). */
  trang_thai?: "xong" | "bao_lech";
  ly_do_lech?: string | null;
  /** Tiền (giao ca, kết ca: POS, tổng tiền mặt, hoá đơn đỏ; mở ca: quỹ đầu). */
  tien?: TienNhap;
}

/**
 * Quản trị sửa phiếu bất kỳ (mọi ngày, mọi trạng thái trừ `huy`), kể cả đã khoá 15 phút.
 * Server kiểm vai trò `quan_tri` rồi mới đặt `quan_tri_sua_boi` + `quan_tri_sua_luc = now()`
 * cùng bản cập nhật phiếu và tiền (trigger DB bỏ khoá khi thấy 2 cột này).
 */
export async function actionQuanTriSuaPhieu(
  token: string | null,
  id: string,
  sua: QuanTriSuaNhap,
): Promise<KetQuaCa<{ phieu: CaPhieu; tien: CaTien | null }>> {
  return chay(token, "quan_tri", async (nv, kho) => {
    if (typeof id !== "string" || !id || id.length > 64) throw new LoiNhap("Mã phiếu không hợp lệ");
    if (!laDoiTuong(sua)) throw new LoiNhap("Dữ liệu phiếu không hợp lệ");
    const p = await kho.layPhieu(id);
    if (!p) return loi("khong_tim_thay", "Không tìm thấy phiếu");
    if (!quanTriSuaDuoc(p)) throw new LoiNhap("Phiếu đã huỷ, không sửa được");
    const doi: Parameters<KhoCa["capNhatPhieu"]>[1] = {};
    if (sua.checklist !== undefined)
      doi.checklist = docChecklist(sua.checklist, await kho.layMucChecklist(p.loai), p.checklist);
    if (sua.vat_tu !== undefined) doi.vat_tu = docVatTu(sua.vat_tu);
    if (sua.ghi_chu !== undefined) doi.ghi_chu = chuoi(sua.ghi_chu, "Ghi chú");
    if (sua.trang_thai !== undefined || sua.ly_do_lech !== undefined) {
      const daNhan = p.loai === "giao_ca" && (p.trang_thai === "xong" || p.trang_thai === "bao_lech");
      if (!daNhan) throw new LoiNhap("Chỉ đổi nhận / sai sót ở phiếu giao ca đã nhận");
      const tt = sua.trang_thai === undefined ? p.trang_thai : trongDs(sua.trang_thai, ["xong", "bao_lech"] as const, "Trạng thái");
      const lyDo = sua.ly_do_lech === undefined ? p.ly_do_lech : chuoi(sua.ly_do_lech, "Sai sót");
      if (tt === "bao_lech" && !lyDo) throw new LoiNhap("Có sai sót cần ghi chú");
      doi.trang_thai = tt;
      doi.ly_do_lech = lyDo;
    }
    const tienVao = sua.tien;
    if (tienVao !== undefined && !laDoiTuong(tienVao)) throw new LoiNhap("Dữ liệu tiền không hợp lệ");
    if (tienVao && p.loai === "mo_ca" && Object.keys(tienVao).some((k) => k !== "quy_dau"))
      throw new LoiNhap("Phiếu mở ca chỉ có quỹ đầu ca");
    const tienMoi = tienVao ? ganTien(p.id, await kho.layTien(p.id), tienVao) : null;
    if (Object.keys(doi).length === 0 && !tienMoi) throw new LoiNhap("Không có gì để sửa");

    // Dấu quản trị chỉ đặt ở đây, sau khi `chay(..., "quan_tri")` đã kiểm vai trò.
    const dau = { quan_tri_sua_boi: nv.id, quan_tri_sua_luc: new Date().toISOString() };
    const moi = await kho.capNhatPhieu(p.id, { ...doi, ...dau });
    if (!moi) return loi("khong_tim_thay", "Không tìm thấy phiếu");
    const tien = tienMoi ? await kho.luuTien({ ...tienMoi, ...dau }) : await kho.layTien(p.id);
    return xong({ phieu: moi, tien });
  });
}

/**
 * Phiếu theo id cho người xem được thấy: quản trị mọi ngày (mở phiếu cũ); nhân viên chỉ 7 ngày
 * gần nhất như màn Lịch sử (`xemDuocPhieu`).
 */
export async function actionLayPhieuCa(
  token: string | null,
  id: string,
): Promise<KetQuaCa<{ phieu: CaPhieu; tien: CaTien | null; tenNguoi: Record<string, string> }>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    if (typeof id !== "string" || !id || id.length > 64) throw new LoiNhap("Mã phiếu không hợp lệ");
    await dongQuaHan(kho);
    const [p, bc] = await Promise.all([kho.layPhieu(id), boiCanhNguoi(kho, nv)]);
    if (!p || !xemDuocPhieu(bc, p)) return loi("khong_tim_thay", "Không tìm thấy phiếu");
    const tenNguoi: Record<string, string> = {};
    for (const x of [p.nguoi_lap, p.nguoi_nhan, p.huy_boi, p.quan_tri_sua_boi])
      if (x) tenNguoi[x] = bc.ten[x] ?? "Nhân viên";
    return xong({ phieu: p, tien: await kho.layTien(p.id), tenNguoi });
  });
}

export interface NhatKyQuanTriSua {
  lan: LanQuanTriSua[];
  tenNguoi: Record<string, string>;
}

/** Nhật ký các lần quản trị sửa phiếu (cũ → mới), từ `ca_nhat_ky`. Ai thấy phiếu thì xem được. */
export async function actionNhatKyQuanTriSua(
  token: string | null,
  phieuId: string,
): Promise<KetQuaCa<NhatKyQuanTriSua>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    if (typeof phieuId !== "string" || !phieuId || phieuId.length > 64)
      throw new LoiNhap("Mã phiếu không hợp lệ");
    const [p, bc] = await Promise.all([kho.layPhieu(phieuId), boiCanhNguoi(kho, nv)]);
    if (!p || !xemDuocPhieu(bc, p)) return loi("khong_tim_thay", "Không tìm thấy phiếu");
    const lan = lanQuanTriSua(await kho.layNhatKyPhieu(p.id));
    const tenNguoi: Record<string, string> = {};
    for (const l of lan) if (l.boi) tenNguoi[l.boi] = bc.ten[l.boi] ?? "Quản trị";
    return xong({ lan, tenNguoi });
  });
}

export interface BinhLuanPhieu {
  binhLuan: CaBinhLuan[];
  /** Tên người viết + cờ quản trị, khoá = id. */
  nguoi: Record<string, { ten: string; quanTri: boolean }>;
  /** Người xem viết được không (quản trị; người lập / nhận khi đã có bình luận quản trị). */
  duocViet: boolean;
  lyDo?: string;
}

async function docBinhLuan(kho: KhoCa, bc: BoiCanhNguoi, p: CaPhieu): Promise<BinhLuanPhieu> {
  const ds = await kho.layBinhLuan([p.id]);
  const laQT = laQuanTriTheo(bc);
  const nguoi: BinhLuanPhieu["nguoi"] = {};
  for (const b of ds) nguoi[b.nguoi] = { ten: bc.ten[b.nguoi] ?? "Nhân viên", quanTri: laQT(b.nguoi) };
  const q = quyenBinhLuan(p, bc.nguoi, ds.some((b) => laQT(b.nguoi)));
  return { binhLuan: ds, nguoi, duocViet: q.duoc, ...(q.lyDo && { lyDo: q.lyDo }) };
}

/** Bình luận của 1 phiếu: ai thấy phiếu thì xem được. */
export async function actionBinhLuanPhieu(
  token: string | null,
  phieuId: string,
): Promise<KetQuaCa<BinhLuanPhieu>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    if (typeof phieuId !== "string" || !phieuId || phieuId.length > 64)
      throw new LoiNhap("Mã phiếu không hợp lệ");
    const [p, bc] = await Promise.all([kho.layPhieu(phieuId), boiCanhNguoi(kho, nv)]);
    if (!p || !xemDuocPhieu(bc, p)) return loi("khong_tim_thay", "Không tìm thấy phiếu");
    return xong(await docBinhLuan(kho, bc, p));
  });
}

/**
 * Viết bình luận: quản trị viết được mọi phiếu; người lập / nhận trả lời khi đã có bình luận
 * của quản trị; người khác chỉ xem. Không có sửa / xoá (giữ lịch sử; nhật ký DB tự ghi).
 */
export async function actionThemBinhLuan(
  token: string | null,
  phieuId: string,
  noiDung: string,
): Promise<KetQuaCa<BinhLuanPhieu>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    if (typeof phieuId !== "string" || !phieuId || phieuId.length > 64)
      throw new LoiNhap("Mã phiếu không hợp lệ");
    const nd = chuoiBatBuoc(noiDung, "nội dung bình luận", BINH_LUAN_TOI_DA);
    const [p, bc] = await Promise.all([kho.layPhieu(phieuId), boiCanhNguoi(kho, nv)]);
    if (!p || !xemDuocPhieu(bc, p)) return loi("khong_tim_thay", "Không tìm thấy phiếu");
    if (!cungTheGioi(bc, p)) return loi("khong_quyen", "Tài khoản thử không bình luận phiếu thật");
    const truoc = await docBinhLuan(kho, bc, p);
    if (!truoc.duocViet) return loi("khong_quyen", truoc.lyDo ?? "Bạn chỉ xem bình luận");
    await kho.themBinhLuan({ phieu_id: p.id, nguoi: nv.id, noi_dung: nd });
    return xong(await docBinhLuan(kho, bc, p));
  });
}

// ===================== Quản trị =====================

/** Ghi chú đầu ca của 1 ngày (mặc định hôm nay). Chỉ quản trị. */
export async function actionLuuGhiChuDauCa(
  token: string | null,
  ghiChu: string | null,
  ngay?: string,
): Promise<KetQuaCa<CaNgay>> {
  return chay(token, "quan_tri", async (nv, kho) => {
    const n = ngay ?? ngayVN();
    if (typeof n !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(n))
      throw new LoiNhap("Ngày không hợp lệ");
    return xong(await kho.luuGhiChuNgay(n, chuoi(ghiChu, "Ghi chú", 4000), nv.id));
  });
}

// ===================== Lịch trực (#206, chỉ quản trị) =====================

export interface LichTuan {
  thuHai: string;
  lich: CaLichTruc[];
  /** Nhân viên thật (không gồm tài khoản thử) để chọn vào lịch. */
  nhanVien: Array<{ id: string; ten: string }>;
}

/** Lịch 1 tuần (T2 → CN) chứa `ngay` (mặc định tuần này) + danh sách nhân viên thật. */
export async function actionLichTuan(
  token: string | null,
  ngay?: string,
): Promise<KetQuaCa<LichTuan>> {
  return chay(token, "nhan_vien", async (_nv, kho) => {
    const n = ngay ?? ngayVN();
    if (!laNgayHopLe(n)) throw new LoiNhap("Ngày không hợp lệ");
    const thuHai = thuHaiCuaTuan(n);
    const [lich, nhanVien] = await Promise.all([
      kho.layLichTruc(thuHai, congNgay(thuHai, 6)),
      kho.layNhanVien(),
    ]);
    return xong({
      thuHai,
      lich,
      nhanVien: nhanVien.filter((x) => !x.la_tai_khoan_thu).map((x) => ({ id: x.id, ten: x.ten })),
    });
  });
}

const SO_NGAY_LICH_TOI_DA = 31;

/**
 * Lưu lịch: thay toàn bộ lịch của các ngày trong `ngay` bằng `lich` (ngày không có dòng thì trống).
 * Lưu cả tuần: `ngay` = 7 ngày. Lưu bảng dán: `ngay` = các ngày có trong bảng.
 */
export async function actionLuuLichTruc(
  token: string | null,
  ngay: string[],
  lich: CaLichTruc[],
): Promise<KetQuaCa<{ soDong: number }>> {
  return chay(token, "quan_tri", async (nv, kho) => {
    if (!Array.isArray(ngay) || ngay.length === 0 || ngay.length > SO_NGAY_LICH_TOI_DA)
      throw new LoiNhap("Danh sách ngày không hợp lệ");
    if (!ngay.every(laNgayHopLe) || new Set(ngay).size !== ngay.length)
      throw new LoiNhap("Ngày không hợp lệ");
    if (!Array.isArray(lich) || lich.length > SO_NGAY_LICH_TOI_DA * 40)
      throw new LoiNhap("Lịch không hợp lệ");
    const that = new Set(
      (await kho.layNhanVien()).filter((x) => !x.la_tai_khoan_thu).map((x) => x.id),
    );
    const da = new Set<string>();
    const sach: CaLichTruc[] = [];
    for (const l of lich) {
      if (!laDoiTuong(l)) throw new LoiNhap("Lịch không hợp lệ");
      const dong: CaLichTruc = {
        ngay: l.ngay,
        vai: trongDs(l.vai, VAI_LICH_TRUC, "Vai"),
        nhan_vien_id: chuoiBatBuoc(l.nhan_vien_id, "nhân viên", 64),
        ghi_chu: chuoi(l.ghi_chu, "Ghi chú", 200),
      };
      if (!ngay.includes(dong.ngay)) throw new LoiNhap("Lịch có ngày ngoài danh sách");
      if (!that.has(dong.nhan_vien_id)) throw new LoiNhap("Lịch chỉ nhận nhân viên thật");
      const khoa = `${dong.ngay}|${dong.vai}|${dong.nhan_vien_id}`;
      if (da.has(khoa)) continue;
      da.add(khoa);
      sach.push(dong);
    }
    await kho.luuLichTruc(ngay, sach, nv.id);
    return xong({ soDong: sach.length });
  });
}

// ===================== W097: Yêu cầu sửa phiếu sau khi khoá =====================

export async function actionYeuCauSuaPhieu(
  token: string | null,
  phieuId: string,
): Promise<KetQuaCa<{ ds: import("@/lib/ca/types").CaYeuCauSua[] }>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    const id = chuoiBatBuoc(phieuId, "mã phiếu", 80);
    const ds = await kho.layYeuCauSuaTheoPhieu(id);
    const loc = nv.vaiTro === "quan_tri" ? ds : ds.filter((y) => y.nguoi_gui === nv.id);
    return xong({ ds: loc });
  });
}

export async function actionGuiYeuCauSua(
  token: string | null,
  phieuId: string,
  noiDung: string,
): Promise<KetQuaCa<{ yeuCau: import("@/lib/ca/types").CaYeuCauSua }>> {
  return chay(token, "nhan_vien", async (nv, kho) => {
    const id = chuoiBatBuoc(phieuId, "mã phiếu", 80);
    const kt = kiemTraNoiDungYeuCau(noiDung);
    if (!kt.ok) throw new LoiNhap(kt.loi);

    const phieu = await kho.layPhieu(id);
    if (!phieu) return { ok: false, ma: "khong_tim_thay", loi: "Không tìm thấy phiếu." };
    if (!duocGuiYeuCauSua(phieu, nv.id)) {
      return {
        ok: false,
        ma: "khong_quyen",
        loi: "Chỉ người lập phiếu mới được gửi yêu cầu sửa sau khi phiếu đã khoá.",
      };
    }

    const yeuCau = await kho.taoYeuCauSua({
      phieu_id: id,
      nguoi_gui: nv.id,
      noi_dung: kt.noiDung,
    });

    // Gửi email báo BOD SAU KHI đã lưu. Lỗi gửi mail KHÔNG làm hỏng việc lưu yêu cầu.
    try {
      const dsNv = await kho.layNhanVien();
      const quanTriIds = dsNv.filter((x) => x.vai_tro === "quan_tri").map((x) => x.id);
      if (quanTriIds.length > 0) {
        const emailMap = await kho.layEmailNhanVien(quanTriIds);
        const [, mm, dd] = phieu.ngay.split("-");
        const ngayNgan = dd && mm ? `${dd}/${mm}` : phieu.ngay;
        const tenNv = dsNv.find((x) => x.id === nv.id)?.ten ?? nv.ten;
        const loaiPhieu = TEN_PHIEU[phieu.loai] ?? phieu.loai;

        await Promise.allSettled(
          quanTriIds.map(async (qtId) => {
            const to = emailMap[qtId];
            if (!to) return;
            const kqMail = await guiEmailYeuCauSua({
              to,
              tenNhanVien: tenNv,
              ngay: ngayNgan,
              loaiPhieu,
              noiDung: kt.noiDung,
            });
            if (!kqMail.ok) {
              console.error("[W097] guiEmailYeuCauSua thất bại", {
                ma: kqMail.error,
                phieuId: id,
              });
            }
          }),
        );
      }
    } catch {
      console.error("[W097] loi gui email bao BOD", { phieuId: id });
    }

    return xong({ yeuCau });
  });
}
