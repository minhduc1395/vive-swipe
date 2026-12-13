/**
 * Kiểm giá trị checklist nhân viên gửi lên theo kiểu mục (bảo mật 13/12). Hàm thuần, không đọc DB.
 *
 * - Mục "tích": true / false. Mục "số": số hữu hạn. Mục "ghi chú": chữ (tối đa 2000 ký tự).
 * - Mục "ảnh": true (phiếu cũ, J1 chưa tải ảnh) hoặc tham chiếu `drive:<id>` do `actionTaiAnhCa` trả;
 *   không nhận link / đường dẫn tự gõ.
 * - Giá trị đã lưu sẵn trong phiếu (dữ liệu cũ) được giữ nguyên, để tự lưu nháp không bị chặn.
 * - Khoá không thuộc danh sách mục đang dùng (mục đã ẩn): giữ luật cũ (kiểu cơ bản, chữ ≤ 2000);
 *   màn xem chỉ tạo link cho mục kiểu "ảnh" đúng mẫu nên chữ ở đây chỉ hiện dạng chữ.
 */
import { laAnhDrive } from "./anh";
import type { CaMucChecklist, GiaTriChecklist, KieuMucChecklist } from "./types";

export const SO_MUC_CHECKLIST_TOI_DA = 200;
export const GHI_CHU_CHECKLIST_TOI_DA = 2000;
/** Chặn trên cho mục kiểu "số" (đủ cho mọi số đếm / số tiền ở quầy). */
export const SO_CHECKLIST_TOI_DA = 1_000_000_000_000;

const MAU_KHOA = /^\d{1,12}$/;

function laSoHopLe(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= SO_CHECKLIST_TOI_DA;
}

/** Giá trị `v` có đúng kiểu của mục không (null = chưa làm, luôn được). */
export function giaTriHopKieu(kieu: KieuMucChecklist, v: unknown): v is GiaTriChecklist {
  if (v === null) return true;
  switch (kieu) {
    case "tich":
      return typeof v === "boolean";
    case "so":
      return laSoHopLe(v);
    case "anh":
      return typeof v === "boolean" || laAnhDrive(v);
    case "ghi_chu":
      return typeof v === "string" && v.length <= GHI_CHU_CHECKLIST_TOI_DA;
    default:
      return false;
  }
}

export type KetQuaDocChecklist =
  | { ok: true; giaTri: Record<string, GiaTriChecklist> }
  | { ok: false; loi: string };

const KHONG_HOP_LE: KetQuaDocChecklist = { ok: false, loi: "Checklist không hợp lệ" };
const QUA_DAI: KetQuaDocChecklist = { ok: false, loi: "Ghi chú checklist quá dài" };

/**
 * Đọc checklist từ client. `muc`: các mục đang dùng của loại phiếu; `cu`: checklist đã lưu của
 * phiếu (giá trị không đổi thì giữ nguyên, kể cả dữ liệu cũ khác kiểu).
 */
export function docChecklistTheoMuc(
  x: unknown,
  muc: readonly Pick<CaMucChecklist, "id" | "kieu">[],
  cu: Readonly<Record<string, GiaTriChecklist>> = {},
): KetQuaDocChecklist {
  if (typeof x !== "object" || x === null || Array.isArray(x)) return KHONG_HOP_LE;
  const vao = x as Record<string, unknown>;
  const khoa = Object.keys(vao);
  if (khoa.length > SO_MUC_CHECKLIST_TOI_DA) return { ok: false, loi: "Checklist quá dài" };
  const kieuTheoId = new Map(muc.map((m) => [String(m.id), m.kieu]));
  const giaTri: Record<string, GiaTriChecklist> = {};
  for (const k of khoa) {
    if (!MAU_KHOA.test(k)) return KHONG_HOP_LE;
    const v = vao[k];
    // Giá trị đã lưu sẵn: giữ nguyên (không cho thêm gì mới qua đường này)
    if (Object.prototype.hasOwnProperty.call(cu, k) && cu[k] === v) {
      giaTri[k] = v as GiaTriChecklist;
      continue;
    }
    const kieu = kieuTheoId.get(k);
    if (kieu !== undefined) {
      if (!giaTriHopKieu(kieu, v)) {
        return kieu === "ghi_chu" && typeof v === "string" ? QUA_DAI : KHONG_HOP_LE;
      }
      giaTri[k] = v;
      continue;
    }
    // Mục không còn trong danh sách đang dùng: luật cũ
    if (v === null || typeof v === "boolean" || laSoHopLe(v)) giaTri[k] = v;
    else if (typeof v === "string") {
      if (v.length > GHI_CHU_CHECKLIST_TOI_DA) return QUA_DAI;
      giaTri[k] = v;
    } else return KHONG_HOP_LE;
  }
  return { ok: true, giaTri };
}
