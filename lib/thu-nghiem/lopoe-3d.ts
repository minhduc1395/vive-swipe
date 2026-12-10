import fs from "node:fs";
import path from "node:path";
import yaml from "js-yaml";
import { z } from "zod";

const NutSchema = z.object({ chu: z.string().min(1), chu_en: z.string().optional(), den: z.string().min(1).nullable() });
export const KhoiChu3DSchema = z.object({
  id: z.string().min(1),
  a: z.number().min(0).max(1),
  b: z.number().min(0).max(1),
  vi_tri: z.enum(["phai", "trai", "tren-trai", "cot", "duoi-giua", "trai-duoi", "tren-giua"]),
  tu: z.enum(["phai", "trai", "tren", "duoi"]),
  ten_nho: z.string().optional(),
  ten_nho_en: z.string().optional(),
  tu_khoa: z.string().optional(),
  tu_khoa_en: z.string().optional(),
  nhan_tu: z.number().int().nonnegative().optional(),
  nhan_dau: z.number().int().nonnegative().optional(),
  co: z.enum(["lon", "vua"]).default("vua"),
  lon_nghieng: z.string().optional(),
  lon_nghieng_en: z.string().optional(),
  cau: z.string().optional(),
  cau_en: z.string().optional(),
  cau_lon: z.boolean().optional(),
  chips: z.array(z.string()).default([]),
  chips_en: z.array(z.string()).optional(),
  /** Huy hiệu gốc của nhãn (bằng chứng cho câu cho_duyet). Chỉ gắn vào đúng sản phẩm được trao. */
  huy_hieu: z.object({ anh: z.string().min(1), mo_ta: z.string().min(1), mo_ta_en: z.string().optional() }).optional(),
  nut: z.array(NutSchema).default([]),
  cho_duyet: z.boolean().default(false),
});
const ThanhPhanSchema = z.object({
  loai: z.enum(["thua", "sen", "phan-tu", "rau-ma", "xoan"]),
  ten: z.string().min(1),
  ten_en: z.string().optional(),
  loi: z.string().min(1),
  loi_en: z.string().optional(),
});
const Cap = z.tuple([z.number(), z.number()]);
/**
 * W072: bố cục "bọt nước" cho đoạn 4 hoạt chất ampoule (sau công tắc). Bật khi `bat: true` hoặc URL có `?bot-nuoc=1`.
 * Máy tính: 4 bọt xếp vòng cung quanh tâm `tam` (% khung nhìn), bán kính min(ban_kinh[0]vw, ban_kinh[1]vh), góc theo `goc` (độ);
 * cỡ bọt min(co[0]vw, co[1]vh). Điện thoại: lưới 2×2 từ `tren` (% chiều cao) tới cách đáy `duoi` px, cỡ bọt min(co[0]vw, co[1]vh).
 */
export const BotNuocSchema = z.object({
  bat: z.boolean().default(false),
  anh: z.object({ thua: z.string(), sen: z.string(), "phan-tu": z.string(), "rau-ma": z.string(), xoan: z.string() }).partial(),
  may_tinh: z.object({ tam: Cap, ban_kinh: Cap, goc: z.array(z.number()).length(4), co: Cap }),
  dien_thoai: z.object({ tren: z.number().min(0).max(100), duoi: z.number().min(0), co: Cap }),
});
export type BotNuoc = z.infer<typeof BotNuocSchema>;
/**
 * W073 (#150): chai ampoule là mô hình 3D GLB (máy tính, cảnh three.js), sau công tắc. Bật khi `bat: true` hoặc URL có `?glb=1`.
 * `srm` / `kem`: GLB tuýp sữa rửa mặt / kem dưỡng (GD-003); null thì giữ ảnh phẳng. Đổi file GLB chỉ cần đổi các đường dẫn này.
 */
const DuongDanGlb = z.string().min(1).nullable().default(null);
/** W063: điện thoại dùng chuỗi ảnh dựng sẵn thay three.js (mượt, không nóng máy). Ảnh chỉ có sản phẩm + nền; chữ và nhãn vẫn là DOM. */
/**
 * BOD 06/12: phát chuỗi khung theo đoạn. `moc`: điểm nghỉ theo tiến trình cảnh (tăng dần, đầu 0, cuối 1), `chu`: tiến trình chữ tại điểm nghỉ
 * nếu khác mốc tự nhiên của khung. Mỗi lần vuốt phát 1 đoạn giữa 2 điểm nghỉ, chạy theo thời gian: thời lượng = số khung / toc_do,
 * kẹp trong [t_min, t_max] giây, vẽ `fps` lần mỗi giây. `nguong`: quãng cuộn (px) tính là 1 lần vuốt. Bật: `bat: true` hoặc `?doan=1`; `?doan=0` tắt.
 */
export const DoanSchema = z.object({
  bat: z.boolean().default(false),
  fps: z.number().int().min(12).max(60).default(30),
  toc_do: z.number().positive().default(75),
  t_min: z.number().positive().default(0.9),
  t_max: z.number().positive().default(1.6),
  nguong: z.number().positive().default(28),
  du_cuoi: z.number().min(0).max(2).default(0.6),
  moc: z.array(z.object({ p: z.number().min(0).max(1), chu: z.number().min(0).max(1).optional() })).min(2),
}).refine((d) => d.moc[0].p === 0 && d.moc[d.moc.length - 1].p === 1 && d.moc.every((m, i) => i === 0 || m.p > d.moc[i - 1].p), { message: "moc phải tăng dần, bắt đầu 0 và kết thúc 1" });
const KhungDienThoaiSchema = z.object({
  thu_muc: z.string(), so: z.number().int().min(2), rong: z.number(), cao: z.number(),
  vp_rong: z.number(), vp_cao: z.number(), nhan: z.string(),
  doan: DoanSchema.optional(),
});
export type KhungDienThoai = z.infer<typeof KhungDienThoaiSchema>;
/**
 * BOD 06/12: khối LOPOE trên điện thoại bằng video ngắn (components/cuon-3d/phat-video.ts). Trang cuộn theo trình duyệt,
 * khối dính chia thành điểm nghỉ theo vị trí cuộn; sang điểm nghỉ kế thì phát 1 video dựng sẵn (thu_muc/toi-N, lui-N), đứng ở ảnh moc-N.jpg.
 * ke: bảng kê (điểm nghỉ, tiến trình và vị trí nhãn của từng hình trong video). Dựng lại: scripts/khung-lopoe/README.md.
 */
export const VideoDienThoaiSchema = z.object({
  bat: z.boolean().default(false),
  thu_muc: z.string(),
  ke: z.string(),
  so_moc: z.number().int().min(2),
  rong: z.number(), cao: z.number(), vp_rong: z.number(), vp_cao: z.number(),
  /** phải cuộn quá chừng này bước (> 0,5) mới sang điểm nghỉ kế */
  tre: z.number().gt(0.5).lt(1).default(0.55),
  /** số bước cuộn dư sau điểm nghỉ cuối */
  du_cuoi: z.number().min(0).max(2).default(0.6),
  /** dựng video (scripts/khung-lopoe/video-ke-hoach.py): số khung chuỗi cũ mỗi giây và thời lượng kẹp của 1 đoạn (giây) */
  toc_do: z.number().positive().default(75),
  t_min: z.number().positive().default(0.9),
  t_max: z.number().positive().default(1.6),
});
export type VideoDienThoai = z.infer<typeof VideoDienThoaiSchema>;
/**
 * W073 phần B (#152): `khung_dien_thoai`: chuỗi ảnh khung chụp từ cảnh 3D có GLB, điện thoại dùng khi công tắc bật
 * (cùng số khung, cỡ ảnh, bảng p như chuỗi cũ). Không có thì điện thoại giữ chuỗi cũ.
 */
export const GlbSchema = z.object({
  bat: z.boolean().default(false),
  ampoule: DuongDanGlb,
  srm: DuongDanGlb,
  kem: DuongDanGlb,
  khung_dien_thoai: KhungDienThoaiSchema.optional(),
});
export type CauHinhGlb = z.infer<typeof GlbSchema>;
/**
 * #175: thân chai ampoule là chuỗi `so` ảnh xoay dựng sẵn (Cycles, DES; từ #180 là bản v6 05/12) thay xoay mặt phẳng, máy tính (cảnh three.js).
 * Bật khi `bat: true` hoặc URL có `?xoay=1`; `?xoay=0` tắt (so với bản cũ). Ảnh `<thu_muc>/ampoule-than-AAAA.webp`, AAAA = góc × 10 (0000 = mặt trước).
 */
export const XoayAnhSchema = z.object({
  bat: z.boolean().default(false),
  thu_muc: z.string().min(1),
  so: z.number().int().min(2),
  /** #180 (bộ ảnh v6): thân mở nắp (không ống) dùng khi nắp đang nhấc; nắp và cổ chai cùng bộ với chuỗi ảnh. Thiếu thì dùng ảnh trong tai_san. */
  than_mo: z.string().min(1).optional(),
  nap: z.string().min(1).optional(),
  co: z.string().min(1).optional(),
  /**
   * Bộ ảnh rút nắp v6b (DES 05/12 01:23, CHỜ BOD duyệt): `so` ảnh thân theo độ nhấc `<thu_muc>/ampoule-than-nhac-JJ.webp` (JJ = 01..so)
   * + ảnh nắp ống thủy tinh trong. Bật khi `bat: true` hoặc URL có `?nhac=1`; `?nhac=0` tắt. Chỉ cảnh three.js (máy tính).
   */
  nhac: z.object({ bat: z.boolean().default(false), thu_muc: z.string().min(1), so: z.number().int().min(1), nap: z.string().min(1) }).optional(),
});
export type CauHinhXoayAnh = z.infer<typeof XoayAnhSchema>;
/**
 * W083: chuỗi dày 141 ảnh thân đóng nắp trong khoảng thực dùng −35°..+35° (bước 0,5°),
 * dùng chung với bộ 48 ảnh `xoay_anh` để trộn 2 khung kề nhau cho chuyển động xoay liền mạch.
 */
export const XoayMuotSchema = z.object({
  bat: z.boolean().default(false),
  thu_muc: z.string().min(1),
  goc_tu: z.number(),
  goc_den: z.number(),
  buoc: z.number().positive(),
}).refine((x) => x.goc_den > x.goc_tu, { message: "goc_den phải lớn hơn goc_tu" });
export type CauHinhXoayMuot = z.infer<typeof XoayMuotSchema>;
export const CauHinhLopoe3DSchema = z.object({
  hien_cho_duyet: z.boolean().default(false),
  tai_san: z.object({ ampoule_than: z.string(), ampoule_nap: z.string(), ampoule_co: z.string(), giot: z.string(), sua_rua_mat: z.string(), kem_duong: z.string() }),
  mo_dau: z.object({ nho: z.string(), nho_en: z.string().optional(), tieu_de: z.string(), tieu_de_en: z.string().optional(), cau: z.string(), cau_en: z.string().optional(), nut: z.array(NutSchema).default([]) }),
  khoi: z.array(KhoiChu3DSchema).min(1),
  thanh_phan: z.object({ sua_rua_mat: z.array(ThanhPhanSchema).length(4), ampoule: z.array(ThanhPhanSchema).length(4) }),
  /** DES-004: ảnh thành phần thật (BOD duyệt QD-DES-001) thay biểu tượng 3D trừu tượng; loại không có ảnh giữ 3D. */
  anh_thanh_phan: z.object({ thua: z.string(), sen: z.string(), "phan-tu": z.string(), "rau-ma": z.string() }).partial().default({}),
  so_1: z.string().default("No.1"),
  so_1_en: z.string().optional(),
  bot_nuoc: BotNuocSchema.optional(),
  glb: GlbSchema.optional(),
  xoay_anh: XoayAnhSchema.optional(),
  xoay_muot: XoayMuotSchema.optional(),
  khung_dien_thoai: KhungDienThoaiSchema.optional(),
  video_dien_thoai: VideoDienThoaiSchema.optional(),
  /** BOD 06/12: hiệu ứng nhấc nắp + nhỏ giọt của chai ampoule. Tắt (mặc định): chai đóng nắp chỉ xoay. `?nho-giot=1` xem lại kịch bản cũ trên máy tính. */
  nho_giot: z.object({ bat: z.boolean().default(false) }).optional(),
});
export type KhoiChu3D = z.infer<typeof KhoiChu3DSchema>;
export type CauHinhLopoe3D = z.infer<typeof CauHinhLopoe3DSchema>;

export function parseCauHinhLopoe3D(text: string): CauHinhLopoe3D {
  return CauHinhLopoe3DSchema.parse(yaml.load(text));
}

/** Khối được hiện: câu cần bằng chứng chỉ hiện khi có huy hiệu (bằng chứng) hoặc đang ở chế độ duyệt. */
export function locKhoiDuocHien(cfg: CauHinhLopoe3D, cheDoDuyet = false): CauHinhLopoe3D {
  const hien = cheDoDuyet || cfg.hien_cho_duyet;
  return { ...cfg, khoi: cfg.khoi.filter((k) => !k.cho_duyet || hien || Boolean(k.huy_hieu)) };
}

/** Đọc data/thu-nghiem/lopoe-3d.yaml (để ngoài data/chien-dich cho bộ đọc chiến dịch không đọc nhầm) (chạy lúc build, trang tĩnh). */
export function docCauHinhLopoe3D(cheDoDuyet = false): CauHinhLopoe3D {
  const cfg = parseCauHinhLopoe3D(fs.readFileSync(path.join(process.cwd(), "data", "thu-nghiem", "lopoe-3d.yaml"), "utf8"));
  return locKhoiDuocHien(cfg, cheDoDuyet);
}
