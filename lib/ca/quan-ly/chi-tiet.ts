/**
 * Ghép dữ liệu xem chi tiết 1 phiếu (chỉ đọc) cho màn Lịch sử / Ca trễ (#195):
 * checklist, vật tư + ghi chú, tiền, link ảnh Drive, bình luận.
 */
import type { KhoCa } from "@/lib/ca/kho-ca";
import { MAU_ANH_BUCKET, laAnhDrive, linkAnhDrive } from "@/lib/ca/anh";
import { MUC_VAT_TU, chuanHoaVatTu } from "@/lib/ca/hien-thi";
import { tienGonTuKho, tongDoanhThuCa, type TienGon } from "@/lib/ca/tinh";
import { thieuCuaPhieu } from "@/lib/ca/nhap-may";
import { laTuDong } from "@/lib/ca/tu-dong-dong";
import type { CaMucChecklist, CaPhieu, CaTien } from "@/lib/ca/types";
import type { KhoQuanLy } from "./kho";

export interface DongChecklistXem {
  id: string;
  noiDung: string;
  giaTri: string;
  link: string | null;
}

export interface DongVatTuXem {
  ten: string;
  muc: string;
  ghiChu: string | null;
}

export interface ChiTietPhieu {
  phieu: CaPhieu;
  checklist: DongChecklistXem[];
  vatTu: DongVatTuXem[];
  tien: (TienGon & { tongDoanhThu: number }) | null;
  anh: string[];
  binhLuan: Array<{ id: number; nguoi: string; noiDung: string; luc: string }>;
  /** BOD 13/12: phần còn thiếu (chưa nhập tiền, thiếu mục bắt buộc, tự đóng...). */
  thieu: string[];
  /** BOD 13/12: số nháp gửi từ máy sau khi phiếu đã khoá, chưa xác nhận (chưa ghi vào phiếu). */
  nhapMay: NhapMayXem[];
}

export interface NhapMayXem {
  nguoi: string;
  luuTrenMayLuc: string | null;
  guiLuc: string;
  /** Tiền trên máy (chỉ các ô có), kèm tổng doanh thu; null khi tiền giống phiếu. */
  tien: (TienGon & { quy_dau: number | null; tongDoanhThu: number }) | null;
  /** Ô tiền gốc gửi lên (để quản trị bấm dùng số này). */
  tienGoc: Record<string, unknown> | null;
  ghiChu: string | null;
  /** Mục checklist trên máy khác phiếu. */
  checklist: DongChecklistXem[];
  /** Tiền trên máy đã giống tiền phiếu (quản trị đã dùng). */
  daDung: boolean;
}

/**
 * Link mở 1 ảnh: Drive → link Drive; ảnh cũ trong bucket → URL ký hạn 10 phút.
 * Bảo mật 13/12: tham chiếu là dữ liệu nhân viên gửi lên, nên KHÔNG trả nguyên link http(s) tự gõ
 * và chỉ ký URL cho đúng mẫu đường dẫn bucket cũ (`MAU_ANH_BUCKET`); còn lại không có link.
 */
export async function linkAnh(kho: KhoCa, thamChieu: unknown): Promise<string | null> {
  if (laAnhDrive(thamChieu)) return linkAnhDrive(thamChieu);
  if (typeof thamChieu !== "string" || !MAU_ANH_BUCKET.test(thamChieu)) return null;
  try {
    return await kho.urlAnh(thamChieu, 600);
  } catch {
    return null;
  }
}

function giaTriChecklist(v: unknown): string {
  if (v === true) return "Đã làm";
  if (v === false || v === null || v === undefined) return "Chưa";
  if (typeof v === "number") return String(v);
  if (typeof v === "string") return laAnhDrive(v) ? "Ảnh" : v;
  return "";
}

/**
 * 1 dòng checklist để xem. Chỉ mục kiểu "ảnh" mới có link (Drive hoặc ảnh bucket cũ đúng mẫu);
 * mục kiểu khác (tích, số, ghi chú) và mục không còn trong cài đặt luôn hiện dạng chữ.
 */
export async function dongChecklistXem(
  kho: KhoCa,
  muc: Pick<CaMucChecklist, "id" | "noi_dung" | "kieu"> | null,
  khoa: string,
  v: unknown,
): Promise<DongChecklistXem> {
  const link = muc?.kieu === "anh" && typeof v === "string" ? await linkAnh(kho, v).catch(() => null) : null;
  return {
    id: khoa,
    noiDung: muc ? muc.noi_dung : `Mục #${khoa}`,
    giaTri: link ? "Ảnh" : giaTriChecklist(v),
    link,
  };
}

export async function chiTietPhieu(
  kho: KhoCa,
  ql: KhoQuanLy,
  p: CaPhieu,
  kemBinhLuan: boolean,
): Promise<ChiTietPhieu> {
  const [mucTatCa, vatTuTatCa, tien, binhLuan, dsNhapMay] = await Promise.all([
    ql.layChecklistTatCa(),
    ql.layVatTuTatCa(),
    kho.layTien(p.id),
    kemBinhLuan ? ql.layBinhLuan(p.id) : Promise.resolve([]),
    kho.layNhapMay([p.id]).catch(() => []),
  ]);
  const muc = mucTatCa.filter((m) => m.loai_phieu === p.loai).sort((a, b) => a.thu_tu - b.thu_tu);
  const daCo = new Set<string>();
  const checklist: DongChecklistXem[] = [];
  for (const m of muc) {
    const k = String(m.id);
    if (!(k in p.checklist) && !m.dang_dung) continue;
    daCo.add(k);
    checklist.push(await dongChecklistXem(kho, m, k, p.checklist[k]));
  }
  for (const [k, v] of Object.entries(p.checklist)) {
    if (daCo.has(k)) continue;
    checklist.push(await dongChecklistXem(kho, null, k, v));
  }

  const vt = chuanHoaVatTu(p.vat_tu);
  const vatTu: DongVatTuXem[] = [];
  for (const v of [...vatTuTatCa].sort((a, b) => a.thu_tu - b.thu_tu)) {
    const gt = vt[String(v.id)];
    if (!gt) continue;
    const muc =
      v.kieu === "khac"
        ? gt.co
          ? "Có món sắp hết"
          : "Không"
        : MUC_VAT_TU.find((x) => x.so === gt.muc)?.nhan ?? "—";
    vatTu.push({ ten: v.ten, muc, ghiChu: gt.ghi_chu ?? null });
  }

  const anh: string[] = [];
  for (const a of Array.isArray(p.anh) ? p.anh : []) {
    const l = await linkAnh(kho, a);
    if (l) anh.push(l);
  }

  const tenMuc = new Map(mucTatCa.map((m) => [String(m.id), m.noi_dung]));
  const nhapMay: NhapMayXem[] = dsNhapMay.map((n) => {
    const t = n.du_lieu.tien ?? null;
    const g = t ? tienGonTuKho(t as Partial<CaTien>) : null;
    const daDung =
      t !== null &&
      Object.entries(t).every(([k, v]) => ((tien as unknown as Record<string, unknown> | null)?.[k] ?? 0) === (v ?? 0));
    return {
      nguoi: n.nguoi,
      luuTrenMayLuc: n.luu_tren_may_luc,
      guiLuc: n.gui_luc,
      tien: g
        ? { ...g, quy_dau: typeof t?.quy_dau === "number" ? t.quy_dau : null, tongDoanhThu: tongDoanhThuCa(g) }
        : null,
      tienGoc: t,
      ghiChu: n.du_lieu.ghi_chu ?? null,
      checklist: Object.entries(n.du_lieu.checklist ?? {})
        .filter(([k, v]) => p.checklist[k] !== v)
        .map(([k, v]) => ({
          id: k,
          noiDung: tenMuc.get(k) ?? `Mục #${k}`,
          giaTri: giaTriChecklist(v),
          link: null,
        })),
      daDung,
    };
  });
  const thieu = thieuCuaPhieu(p, tien, mucTatCa, {
    tuDong: laTuDong(p),
    coNhapMay: nhapMay.some((n) => !n.daDung && (n.tien || n.ghiChu || n.checklist.length > 0)),
  });

  const gon = tien ? tienGonTuKho(tien) : null;
  return {
    thieu,
    nhapMay,
    phieu: p,
    checklist,
    vatTu,
    tien: gon ? { ...gon, tongDoanhThu: tongDoanhThuCa(gon) } : null,
    anh,
    binhLuan: binhLuan.map((b) => ({ id: b.id, nguoi: b.nguoi, noiDung: b.noi_dung, luc: b.luc })),
  };
}
