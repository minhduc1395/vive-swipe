import { laySupabase } from "@/lib/supabase/client";

export const KHOA_NHAN_VIEN_SESSION = "vive_nhan_vien_session";

export type VaiTroNhanVien = "nhan_vien" | "kho" | "quan_tri";

export interface PhienNhanVien {
  email: string;
  ten: string;
  vaiTro: VaiTroNhanVien;
  dangNhapLuc: string;
}

export function layPhienNhanVienLocal(): PhienNhanVien | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KHOA_NHAN_VIEN_SESSION);
    if (!raw) return null;
    return JSON.parse(raw) as PhienNhanVien;
  } catch {
    return null;
  }
}

export function luuPhienNhanVienLocal(phien: PhienNhanVien): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KHOA_NHAN_VIEN_SESSION, JSON.stringify(phien));
  window.dispatchEvent(new Event("vive_staff_auth_changed"));
}

export function dangXuatNhanVienLocal(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(KHOA_NHAN_VIEN_SESSION);
  const supabase = laySupabase();
  if (supabase) {
    supabase.auth.signOut().catch(() => {});
  }
  window.dispatchEvent(new Event("vive_staff_auth_changed"));
}

/** Máy dev/e2e chưa có Supabase thật thì cho đăng nhập bằng tài khoản thử. */
export function cheDoThu(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  return !url || url.includes("e2e.test") || url.includes("localhost.invalid");
}

/** Token phiên Supabase gửi kèm mỗi Server Action để server kiểm quyền. */
export async function layTokenNhanVien(): Promise<string | null> {
  if (cheDoThu()) {
    const phien = layPhienNhanVienLocal();
    return phien ? `thu:${phien.vaiTro}` : null;
  }
  const supabase = laySupabase();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

/**
 * Đăng nhập nhân viên/quản trị bằng Supabase Auth (email + mật khẩu có dòng trong bảng nhan_vien).
 * Chế độ thử (dev/e2e):
 * - booth@vive.vn (mật khẩu >= 4 ký tự) -> vai trò nhan_vien
 * - kho@vive.vn (mật khẩu >= 4 ký tự) -> vai trò kho
 * - admin@vive.vn (mật khẩu >= 4 ký tự) -> vai trò quan_tri
 */
export async function dangNhapNhanVien(
  email: string,
  matKhau: string,
): Promise<{ ok: boolean; loi?: string; phien?: PhienNhanVien }> {
  const emailChuanHoa = email.trim().toLowerCase();
  const sai = {
    ok: false,
    loi: "Email hoặc mật khẩu không chính xác. Vui lòng liên hệ quản lý booth.",
  };

  if (cheDoThu()) {
    if (matKhau.length >= 4 && emailChuanHoa === "booth@vive.vn") {
      const phien: PhienNhanVien = {
        email: emailChuanHoa,
        ten: "Quầy VIVE",
        vaiTro: "nhan_vien",
        dangNhapLuc: new Date().toISOString(),
      };
      luuPhienNhanVienLocal(phien);
      return { ok: true, phien };
    }
    if (matKhau.length >= 4 && emailChuanHoa === "kho@vive.vn") {
      const phien: PhienNhanVien = {
        email: emailChuanHoa,
        ten: "Kho VIVE",
        vaiTro: "kho",
        dangNhapLuc: new Date().toISOString(),
      };
      luuPhienNhanVienLocal(phien);
      return { ok: true, phien };
    }
    if (matKhau.length >= 4 && emailChuanHoa === "admin@vive.vn") {
      const phien: PhienNhanVien = {
        email: emailChuanHoa,
        ten: "Quản trị VIVE",
        vaiTro: "quan_tri",
        dangNhapLuc: new Date().toISOString(),
      };
      luuPhienNhanVienLocal(phien);
      return { ok: true, phien };
    }
    return sai;
  }

  const supabase = laySupabase();
  if (!supabase) return sai;
  const { data, error } = await supabase.auth.signInWithPassword({
    email: emailChuanHoa,
    password: matKhau,
  });
  if (error || !data.user) return sai;
  const { data: nv } = await supabase
    .from("nhan_vien")
    .select("ten, vai_tro")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!nv) {
    await supabase.auth.signOut();
    // Đăng nhập lại khách ẩn danh để web khách vẫn chạy
    await supabase.auth.signInAnonymously().catch(() => {});
    return { ok: false, loi: "Tài khoản này chưa được cấp quyền nhân viên." };
  }
  const phien: PhienNhanVien = {
    email: emailChuanHoa,
    ten: nv.ten || "Quầy VIVE",
    vaiTro: nv.vai_tro,
    dangNhapLuc: new Date().toISOString(),
  };
  luuPhienNhanVienLocal(phien);
  return { ok: true, phien };
}

// ===================== Đổi mật khẩu (#198) =====================

export const MAT_KHAU_TOI_THIEU = 8;

export type OMatKhau = "cu" | "moi" | "nhap_lai";

/**
 * Kiểm mật khẩu mới ở giao diện trước khi gọi Supabase: ≥ 8 ký tự, có cả chữ và số,
 * khác mật khẩu hiện tại, 2 ô mới khớp. Trả ô sai đầu tiên + câu lỗi; hợp lệ thì null.
 */
export function kiemMatKhauMoi(
  matKhauCu: string,
  matKhauMoi: string,
  nhapLai: string,
): { o: OMatKhau; loi: string } | null {
  if (!matKhauCu) return { o: "cu", loi: "Nhập mật khẩu hiện tại." };
  if (matKhauMoi.length < MAT_KHAU_TOI_THIEU)
    return { o: "moi", loi: `Mật khẩu mới cần ít nhất ${MAT_KHAU_TOI_THIEU} ký tự.` };
  if (!/\p{L}/u.test(matKhauMoi) || !/\d/.test(matKhauMoi))
    return { o: "moi", loi: "Mật khẩu mới cần có cả chữ và số." };
  if (matKhauMoi === matKhauCu)
    return { o: "moi", loi: "Mật khẩu mới phải khác mật khẩu hiện tại." };
  if (nhapLai !== matKhauMoi) return { o: "nhap_lai", loi: "Hai ô mật khẩu mới chưa khớp." };
  return null;
}

/**
 * Nhân viên tự đổi mật khẩu. Kiểm mật khẩu cũ bằng cách đăng nhập lại, rồi mới đổi.
 * Mật khẩu chỉ gửi cho Supabase Auth: không log, không lưu, không đưa vào URL.
 * Chế độ thử (dev/e2e): giả lập thành công.
 */
export async function doiMatKhauNhanVien(
  matKhauCu: string,
  matKhauMoi: string,
): Promise<{ ok: true } | { ok: false; loi: string }> {
  const phien = layPhienNhanVienLocal();
  if (!phien) return { ok: false, loi: "Phiên đăng nhập đã hết. Hãy đăng nhập lại." };
  if (cheDoThu()) return { ok: true };
  const loiChung = { ok: false as const, loi: "Chưa đổi được mật khẩu. Thử lại sau." };
  try {
    const supabase = laySupabase();
    if (!supabase) return loiChung;
    const { data, error } = await supabase.auth.signInWithPassword({
      email: phien.email,
      password: matKhauCu,
    });
    if (error || !data.user) return { ok: false, loi: "Mật khẩu hiện tại chưa đúng." };
    const { error: loiDoi } = await supabase.auth.updateUser({ password: matKhauMoi });
    if (loiDoi) return loiChung;
    return { ok: true };
  } catch {
    return loiChung;
  }
}
