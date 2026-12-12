"use server";

import {
  xacThucNhanVien,
  xacThucQuanTri,
  type NhanVienDaXacThuc,
} from "@/lib/nhan-vien/xac-thuc-server";
import {
  danhDauDaDocKho,
  docDaDocCuaNguoi,
  docSoTayKho,
  docThongBaoKho,
  capNhatNhanhThongBaoKho,
  doiThuTuSoTayKho,
  luuSoTayKho,
  luuThongBaoKho,
} from "@/lib/ca/kho-thong-bao-so-tay";
import { ngayVN } from "@/lib/ca/tinh";
import {
  LOAI_THONG_BAO,
  demChuaDoc,
  laNhanThongBao,
  sapXepThongBao,
  thongBaoDangHien,
  type CaSoTay,
  type CaThongBao,
  type LoaiThongBao,
  type NhanThongBao,
} from "@/lib/ca/thong-bao-so-tay";

export type KetQuaTbSt<T> =
  | { ok: true; data: T }
  | { ok: false; ma: "chua_dang_nhap" | "khong_co_quyen" | "loi_du_lieu" | "loi_he_thong"; loi: string };

async function chayTb<T>(
  token: string | null,
  quyen: "nhan_vien" | "quan_tri",
  fn: (nv: NhanVienDaXacThuc) => Promise<KetQuaTbSt<T>>,
): Promise<KetQuaTbSt<T>> {
  if (!token) {
    return { ok: false, ma: "chua_dang_nhap", loi: "Chưa đăng nhập nhân viên" };
  }
  let nv: NhanVienDaXacThuc;
  try {
    nv =
      quyen === "quan_tri"
        ? await xacThucQuanTri(token)
        : await xacThucNhanVien(token);
  } catch (e) {
    return {
      ok: false,
      ma: quyen === "quan_tri" ? "khong_co_quyen" : "chua_dang_nhap",
      loi: e instanceof Error ? e.message : "Phiên đăng nhập không hợp lệ.",
    };
  }
  try {
    return await fn(nv);
  } catch (e) {
    return {
      ok: false,
      ma: "loi_he_thong",
      loi: e instanceof Error ? e.message : "Lỗi hệ thống.",
    };
  }
}

export interface DuLieuBangThongBao {
  danhSach: CaThongBao[];
  daDocIds: number[];
  chuaDoc: number;
  daDocTheoBai: Record<number, number>;
  tongNhanVien: number;
  ngayHomNay: string;
  /** Mốc giờ máy chủ lúc đọc (ISO), để lọc bài hẹn giờ đồng nhất ở máy khách. */
  bayGio: string;
}

export async function actionDanhSachThongBao(
  token: string | null,
): Promise<KetQuaTbSt<DuLieuBangThongBao>> {
  return chayTb(token, "nhan_vien", async (nv) => {
    const ngayHomNay = ngayVN();
    const [duLieu, daDocIds] = await Promise.all([
      docThongBaoKho(),
      docDaDocCuaNguoi(nv.id),
    ]);
    const bayGio = Date.now();
    const dangHien = thongBaoDangHien(duLieu.danhSach, ngayHomNay, bayGio);
    const chuaDoc = demChuaDoc(dangHien, new Set(daDocIds));
    // Quản trị thấy cả bài hẹn giờ, đã ẩn, hết hạn; nhân viên chỉ thấy bài đang hiện
    const danhSach =
      nv.vaiTro === "quan_tri" ? sapXepThongBao(duLieu.danhSach) : dangHien;
    return {
      ok: true,
      data: {
        danhSach,
        daDocIds,
        chuaDoc,
        daDocTheoBai: nv.vaiTro === "quan_tri" ? duLieu.daDocTheoBai : {},
        tongNhanVien: nv.vaiTro === "quan_tri" ? duLieu.tongNhanVien : 0,
        ngayHomNay,
        bayGio: new Date(bayGio).toISOString(),
      },
    };
  });
}

export async function actionDanhDauDaDoc(
  token: string | null,
  thongBaoId: number,
): Promise<KetQuaTbSt<{ ok: true }>> {
  return chayTb(token, "nhan_vien", async (nv) => {
    if (!Number.isInteger(thongBaoId) || thongBaoId <= 0) {
      return { ok: false, ma: "loi_du_lieu", loi: "Mã thông báo không hợp lệ." };
    }
    await danhDauDaDocKho(thongBaoId, nv.id);
    return { ok: true, data: { ok: true } };
  });
}

export async function actionLuuThongBao(
  token: string | null,
  input: {
    id?: number;
    tieu_de: string;
    noi_dung: string;
    loai: LoaiThongBao;
    ghim: boolean;
    hien_tu?: string | null;
    hien_den?: string | null;
    /** Thời gian đăng ISO (có múi giờ). Trống: bài mới đăng ngay, bài cũ giữ nguyên. */
    dang_luc?: string | null;
    /** Nhãn Mới / Quan trọng; null = không nhãn; bỏ qua = giữ nguyên. */
    nhan?: NhanThongBao | null;
    dang_dung: boolean;
  },
): Promise<KetQuaTbSt<CaThongBao>> {
  return chayTb(token, "quan_tri", async (nv) => {
    const tieuDe = input.tieu_de.trim();
    if (!tieuDe) {
      return { ok: false, ma: "loi_du_lieu", loi: "Thiếu tiêu đề thông báo." };
    }
    if (!LOAI_THONG_BAO.includes(input.loai)) {
      return { ok: false, ma: "loi_du_lieu", loi: "Loại thông báo không hợp lệ." };
    }
    const hienTu = input.hien_tu?.trim() || null;
    const hienDen = input.hien_den?.trim() || null;
    if (hienTu && hienDen && hienDen < hienTu) {
      return {
        ok: false,
        ma: "loi_du_lieu",
        loi: "Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.",
      };
    }
    const dangLucRaw = input.dang_luc?.trim() || null;
    let dangLuc: string | null = null;
    if (dangLucRaw) {
      const ms = Date.parse(dangLucRaw);
      if (Number.isNaN(ms)) {
        return { ok: false, ma: "loi_du_lieu", loi: "Thời gian đăng không hợp lệ." };
      }
      dangLuc = new Date(ms).toISOString();
    }
    if (input.nhan != null && !laNhanThongBao(input.nhan)) {
      return { ok: false, ma: "loi_du_lieu", loi: "Nhãn thông báo không hợp lệ." };
    }
    const kq = await luuThongBaoKho({
      nhan: input.nhan,
      id: input.id,
      dang_luc: dangLuc,
      tieu_de: tieuDe,
      noi_dung: input.noi_dung,
      loai: input.loai,
      ghim: Boolean(input.ghim),
      hien_tu: hienTu,
      hien_den: hienDen,
      dang_dung: Boolean(input.dang_dung),
      nguoi_id: nv.id,
    });
    return { ok: true, data: kq };
  });
}

/** Quản trị đổi nhanh ngay trên bảng: ghim / bỏ ghim, ẩn / hiện lại, nhãn. */
export async function actionDoiNhanhThongBao(
  token: string | null,
  id: number,
  patch: { ghim?: boolean; dang_dung?: boolean; nhan?: NhanThongBao | null },
): Promise<KetQuaTbSt<CaThongBao>> {
  return chayTb(token, "quan_tri", async () => {
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, ma: "loi_du_lieu", loi: "Mã thông báo không hợp lệ." };
    }
    const sach: { ghim?: boolean; dang_dung?: boolean; nhan?: NhanThongBao | null } = {};
    if (typeof patch.ghim === "boolean") sach.ghim = patch.ghim;
    if (typeof patch.dang_dung === "boolean") sach.dang_dung = patch.dang_dung;
    if (patch.nhan === null || laNhanThongBao(patch.nhan)) sach.nhan = patch.nhan;
    else if (patch.nhan !== undefined) {
      return { ok: false, ma: "loi_du_lieu", loi: "Nhãn thông báo không hợp lệ." };
    }
    if (Object.keys(sach).length === 0) {
      return { ok: false, ma: "loi_du_lieu", loi: "Không có gì để đổi." };
    }
    return { ok: true, data: await capNhatNhanhThongBaoKho(id, sach) };
  });
}

export async function actionDanhSachSoTay(
  token: string | null,
): Promise<KetQuaTbSt<CaSoTay[]>> {
  return chayTb(token, "nhan_vien", async (nv) => {
    const ds = await docSoTayKho();
    return {
      ok: true,
      data: nv.vaiTro === "quan_tri" ? ds : ds.filter((b) => b.dang_dung),
    };
  });
}

export async function actionLuuSoTay(
  token: string | null,
  input: {
    id?: number;
    nhom: string;
    tieu_de: string;
    noi_dung: string;
    thu_tu?: number;
    dang_dung: boolean;
  },
): Promise<KetQuaTbSt<CaSoTay>> {
  return chayTb(token, "quan_tri", async (nv) => {
    const tieuDe = input.tieu_de.trim();
    const nhom = input.nhom.trim() || "Chung";
    if (!tieuDe) {
      return { ok: false, ma: "loi_du_lieu", loi: "Thiếu tiêu đề mục sổ tay." };
    }
    const kq = await luuSoTayKho({
      id: input.id,
      nhom,
      tieu_de: tieuDe,
      noi_dung: input.noi_dung,
      thu_tu: input.thu_tu,
      dang_dung: Boolean(input.dang_dung),
      nguoi_id: nv.id,
    });
    return { ok: true, data: kq };
  });
}

export async function actionDoiThuTuSoTay(
  token: string | null,
  id: number,
  huong: "len" | "xuong",
): Promise<KetQuaTbSt<{ ok: true }>> {
  return chayTb(token, "quan_tri", async (nv) => {
    await doiThuTuSoTayKho(id, huong, nv.id);
    return { ok: true, data: { ok: true } };
  });
}
