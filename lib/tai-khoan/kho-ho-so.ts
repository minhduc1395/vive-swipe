import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { choPhepKhoTam, layAdmin } from "@/lib/supabase/admin";
import {
  hoSoDu,
  kiemTraDuLieuHoSo,
  type DuLieuHoSoInput,
  type HoSoKhachTaiKhoan,
  type MaLoiHoSo,
} from "./ho-so";

declare global {
  var __VIVE_KHACH_HO_SO_DEV__: Map<string, HoSoKhachTaiKhoan> | undefined;
}

function layKhoTam(): Map<string, HoSoKhachTaiKhoan> {
  if (!globalThis.__VIVE_KHACH_HO_SO_DEV__) {
    globalThis.__VIVE_KHACH_HO_SO_DEV__ = new Map();
  }
  return globalThis.__VIVE_KHACH_HO_SO_DEV__;
}

export function datHoSoTam(uid: string, hoSo: HoSoKhachTaiKhoan): void {
  layKhoTam().set(uid, { ...hoSo });
}

export function layHoSoTam(uid: string): HoSoKhachTaiKhoan | null {
  return layKhoTam().get(uid) ?? null;
}

export function xoaKhoTamKhach(): void {
  layKhoTam().clear();
}

export function hoSoKhachDuTam(uid: string): boolean {
  return hoSoDu(layHoSoTam(uid));
}

function giaiMaUidKhoTam(accessToken: string | null | undefined): string | null {
  if (typeof accessToken !== "string") return null;
  const tok = accessToken.trim();
  if (!tok || tok === "mock-access-token-e2e") return null;
  if (tok === "mock-email-token") return "mock-user-e2e-id";
  if (tok.startsWith("mock-user:")) {
    const uid = tok.slice("mock-user:".length).trim();
    return uid || null;
  }
  return tok;
}

function taoClientNguoiDung(accessToken: string): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

async function xacThucNguoiDungThat(accessToken: string | null | undefined): Promise<{
  uid: string;
  client: SupabaseClient;
} | null> {
  if (!accessToken || !accessToken.trim()) return null;
  const client = taoClientNguoiDung(accessToken.trim());
  if (!client) return null;

  const { data, error } = await client.auth.getUser(accessToken.trim());
  const user = data?.user;
  if (error || !user?.id || user.is_anonymous) return null;
  return { uid: user.id, client };
}

export type KetQuaLayHoSo =
  | { ok: true; hoSo: HoSoKhachTaiKhoan | null }
  | { ok: false; loi: "chuaDangNhap" | "chung" };

export async function layHoSoKhachServer(
  accessToken: string | null | undefined
): Promise<KetQuaLayHoSo> {
  const admin = layAdmin();
  if (!admin) {
    if (!choPhepKhoTam()) return { ok: false, loi: "chung" };
    const uid = giaiMaUidKhoTam(accessToken);
    if (!uid) return { ok: false, loi: "chuaDangNhap" };
    return { ok: true, hoSo: layHoSoTam(uid) };
  }

  const xacThuc = await xacThucNguoiDungThat(accessToken);
  if (!xacThuc) return { ok: false, loi: "chuaDangNhap" };

  const { data, error } = await xacThuc.client
    .from("khach")
    .select("ten, ngay_sinh, sdt, dong_y_chinh_sach_luc")
    .eq("id", xacThuc.uid)
    .maybeSingle();

  if (error) {
    console.warn("[tai-khoan] Không đọc được hồ sơ khách:", error.message);
    return { ok: false, loi: "chung" };
  }

  if (!data) return { ok: true, hoSo: null };
  return {
    ok: true,
    hoSo: {
      ten: data.ten ?? null,
      ngay_sinh: data.ngay_sinh ?? null,
      sdt: data.sdt ?? null,
      dong_y_chinh_sach_luc: data.dong_y_chinh_sach_luc ?? null,
    },
  };
}

export type KetQuaLuuHoSo =
  | { ok: true; hoSo: HoSoKhachTaiKhoan }
  | { ok: false; loi: MaLoiHoSo };

export async function luuHoSoKhachServer(
  accessToken: string | null | undefined,
  input: DuLieuHoSoInput
): Promise<KetQuaLuuHoSo> {
  const kiemTra = kiemTraDuLieuHoSo(input);
  if (!kiemTra.ok) {
    return { ok: false, loi: kiemTra.loi };
  }

  const dongYLuc = new Date().toISOString();
  const hoSoMoi: HoSoKhachTaiKhoan = {
    ten: kiemTra.duLieu.ten,
    ngay_sinh: kiemTra.duLieu.ngay_sinh,
    sdt: kiemTra.duLieu.sdt,
    dong_y_chinh_sach_luc: dongYLuc,
  };

  const admin = layAdmin();
  if (!admin) {
    if (!choPhepKhoTam()) return { ok: false, loi: "chung" };
    const uid = giaiMaUidKhoTam(accessToken);
    if (!uid) return { ok: false, loi: "chuaDangNhap" };

    const kho = layKhoTam();
    for (const [uidKhac, hoSoKhac] of kho.entries()) {
      if (uidKhac !== uid && hoSoKhac.sdt === hoSoMoi.sdt) {
        return { ok: false, loi: "sdtTrung" };
      }
    }

    kho.set(uid, hoSoMoi);
    return { ok: true, hoSo: hoSoMoi };
  }

  const xacThuc = await xacThucNguoiDungThat(accessToken);
  if (!xacThuc) return { ok: false, loi: "chuaDangNhap" };

  // Quyền cột trên public.khach không cho vai trò authenticated ghi ten/sdt/ngay_sinh/
  // dong_y_chinh_sach_luc (chặn khách tự sửa qua API). Server đã xác thực uid và kiểm dữ liệu
  // ở trên, nên ghi bằng service role, chỉ đúng dòng của uid đó.
  const { error } = await admin.from("khach").upsert(
    {
      id: xacThuc.uid,
      ten: hoSoMoi.ten,
      ngay_sinh: hoSoMoi.ngay_sinh,
      sdt: hoSoMoi.sdt,
      dong_y_chinh_sach_luc: hoSoMoi.dong_y_chinh_sach_luc,
    },
    { onConflict: "id" }
  );

  if (error) {
    if (error.code === "23505" || /khach_sdt_duy_nhat/i.test(error.message ?? "")) {
      return { ok: false, loi: "sdtTrung" };
    }
    console.warn("[tai-khoan] Không lưu được hồ sơ khách:", error.code ?? "err");
    return { ok: false, loi: "chung" };
  }

  return { ok: true, hoSo: hoSoMoi };
}

export async function kiemTraKhachDuHoSoServer(
  accessToken: string | null | undefined
): Promise<{ ok: true; khachId: string } | { ok: false }> {
  const admin = layAdmin();
  if (!admin) {
    if (!choPhepKhoTam()) return { ok: false };
    const uid = giaiMaUidKhoTam(accessToken);
    if (!uid) return { ok: false };
    return hoSoKhachDuTam(uid) ? { ok: true, khachId: uid } : { ok: false };
  }

  const xacThuc = await xacThucNguoiDungThat(accessToken);
  if (!xacThuc) return { ok: false };

  const { data, error } = await xacThuc.client.rpc("ho_so_khach_du");
  if (error || data !== true) return { ok: false };
  return { ok: true, khachId: xacThuc.uid };
}
