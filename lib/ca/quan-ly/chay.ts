/**
 * Khung chạy Server Action của màn Quản lý + Lịch sử (#195): xác thực trước, rồi mới mở kho.
 * Cùng quy ước `app/nhan-vien/ca/actions.ts`: trả `{ ok, data }` hoặc `{ ok: false, ma, loi }`,
 * token rỗng luôn bị từ chối.
 */
import { cookies } from "next/headers";
import {
  xacThucNhanVien,
  xacThucQuanTri,
  type NhanVienDaXacThuc,
} from "@/lib/nhan-vien/xac-thuc-server";
import { layKhoCa, type KhoCa } from "@/lib/ca/kho-ca";
import type { KetQuaCa, MaLoiCa } from "@/app/nhan-vien/ca/actions";
import { layKhoQuanLy, type KhoQuanLy } from "./kho";

export class LoiNhapQuanLy extends Error {}

export function loiCa(ma: MaLoiCa, cau: string): { ok: false; ma: MaLoiCa; loi: string } {
  return { ok: false, ma, loi: cau };
}

export function xongCa<T>(data: T): KetQuaCa<T> {
  return { ok: true, data };
}

/** Cookie kho tạm của máy dev/e2e (giống `docDev` trong actions.ts). */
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

export async function chayQuanLy<T>(
  token: string | null | undefined,
  quyen: "nhan_vien" | "quan_tri",
  viec: (nv: NhanVienDaXacThuc, kho: KhoCa, ql: KhoQuanLy) => Promise<KetQuaCa<T>>,
): Promise<KetQuaCa<T>> {
  if (!token) return loiCa("chua_dang_nhap", "Chưa đăng nhập nhân viên");
  let nv: NhanVienDaXacThuc;
  try {
    nv = quyen === "quan_tri" ? await xacThucQuanTri(token) : await xacThucNhanVien(token);
  } catch {
    return quyen === "quan_tri"
      ? loiCa("khong_quyen", "Chỉ quản trị được làm việc này")
      : loiCa("chua_dang_nhap", "Phiên đăng nhập không hợp lệ");
  }
  try {
    const dev = await docDev();
    return await viec(nv, layKhoCa(dev), layKhoQuanLy(dev));
  } catch (e) {
    if (e instanceof LoiNhapQuanLy) return loiCa("khong_hop_le", e.message);
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes("23505") || msg.toLowerCase().includes("duplicate"))
      return loiCa("khong_hop_le", "Tên này đã có");
    console.error("[Ca quản lý] Lỗi kho:", msg);
    return loiCa("loi_kho", "Không đọc/lưu được, thử lại sau");
  }
}

// ===================== Kiểm dữ liệu vào =====================

export function chuoiQL(x: unknown, ten: string, toiDa = 500): string | null {
  if (x === null || x === undefined) return null;
  if (typeof x !== "string") throw new LoiNhapQuanLy(`${ten} không hợp lệ`);
  const t = x.trim();
  if (t.length > toiDa) throw new LoiNhapQuanLy(`${ten} quá dài`);
  return t || null;
}

export function chuoiBatBuocQL(x: unknown, ten: string, toiDa = 500): string {
  const t = chuoiQL(x, ten, toiDa);
  if (!t) throw new LoiNhapQuanLy(`Thiếu ${ten}`);
  return t;
}

export function soNguyenQL(x: unknown, ten: string, min = 0, max = 1_000_000): number {
  if (typeof x !== "number" || !Number.isInteger(x) || x < min || x > max)
    throw new LoiNhapQuanLy(`${ten} phải là số nguyên từ ${min}`);
  return x;
}

export function trongDsQL<T extends string>(x: unknown, ds: readonly T[], ten: string): T {
  if (typeof x !== "string" || !ds.includes(x as T)) throw new LoiNhapQuanLy(`${ten} không hợp lệ`);
  return x as T;
}

export function boolQL(x: unknown, ten: string): boolean {
  if (typeof x !== "boolean") throw new LoiNhapQuanLy(`${ten} không hợp lệ`);
  return x;
}
