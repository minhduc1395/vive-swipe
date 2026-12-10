import { laySupabase } from "@/lib/supabase/client";

export const KHOA_NHAN_VIEN_SESSION = "vive_nhan_vien_session";

/**
 * Công tắc mật khẩu nhân viên (W084 tách từ #211):
 * - `CHO_DOI_MAT_KHAU`: bật nút "Đổi mật khẩu" khi đã đăng nhập (không cần email).
 * - `CHO_QUEN_MAT_KHAU`: bật "Quên mật khẩu?" gửi email + trang `/nhan-vien/dat-lai-mat-khau` (tắt vì chưa có SMTP).
 * - `BAT_DOI_LAN_DAU`: bắt đổi mật khẩu lần đầu đăng nhập.
 */
export const CHO_DOI_MAT_KHAU: boolean = true;
export const CHO_QUEN_MAT_KHAU: boolean = false;
export const BAT_DOI_LAN_DAU: boolean = false;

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

/** Chế độ thử: đánh dấu tài khoản moi@vive.vn đã đổi mật khẩu lần đầu. */
const KHOA_THU_DA_DOI = "vive_thu_da_doi_mat_khau";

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
 * - moi@vive.vn (mật khẩu >= 4 ký tự) -> nhan_vien, có cờ phải đổi mật khẩu lần đầu (#208)
 *
 * #208: tài khoản có cờ `user_metadata.phai_doi_mat_khau === true` thì trả `phaiDoiMatKhau`
 * và CHƯA lưu phiên ở máy: chưa vào được Giữ hàng / Ca làm việc cho tới khi gọi
 * `datMatKhauLanDau`.
 */
export async function dangNhapNhanVien(
  email: string,
  matKhau: string,
): Promise<{ ok: boolean; loi?: string; phien?: PhienNhanVien; phaiDoiMatKhau?: boolean }> {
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
    if (matKhau.length >= 4 && emailChuanHoa === "moi@vive.vn") {
      const phien: PhienNhanVien = {
        email: emailChuanHoa,
        ten: "Nhân viên mới",
        vaiTro: "nhan_vien",
        dangNhapLuc: new Date().toISOString(),
      };
      if (window.localStorage.getItem(KHOA_THU_DA_DOI) !== "1")
        return { ok: true, phien, phaiDoiMatKhau: true };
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
  if (data.user.user_metadata?.phai_doi_mat_khau === true)
    return { ok: true, phien, phaiDoiMatKhau: true };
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

export interface LoiSupabaseAuth {
  message?: string;
  code?: string;
  status?: number;
}

/** Dịch lỗi Supabase Auth khi đổi/đặt lại mật khẩu sang câu tiếng Việt dễ hiểu, không nuốt lỗi. */
export function dichLoiDoiMatKhauSupabase(err: LoiSupabaseAuth | null | undefined): string {
  const code = (err?.code ?? "").toLowerCase();
  const msg = (err?.message ?? "").toLowerCase();
  const status = err?.status;

  if (
    code.includes("weak_password") ||
    msg.includes("weak") ||
    msg.includes("strength") ||
    msg.includes("should be at least")
  ) {
    return "Mật khẩu quá yếu theo quy định bảo mật. Hãy chọn mật khẩu khó đoán hơn (chữ, số, ký tự khác).";
  }
  if (
    code.includes("reauthentication_needed") ||
    code.includes("session_not_found") ||
    msg.includes("reauth") ||
    msg.includes("refresh_token")
  ) {
    return "Phiên đăng nhập cần xác thực lại. Hãy đăng xuất rồi đăng nhập lại trước khi đổi mật khẩu.";
  }
  if (
    status === 429 ||
    code.includes("over_request_rate_limit") ||
    msg.includes("too many requests") ||
    msg.includes("rate limit")
  ) {
    return "Thử quá nhiều lần. Vui lòng đợi một lát rồi thử lại.";
  }
  if (
    code.includes("same_password") ||
    msg.includes("different from the old password") ||
    msg.includes("same password")
  ) {
    return "Mật khẩu mới phải khác mật khẩu hiện tại.";
  }
  return "Chưa đổi được mật khẩu. Thử lại sau.";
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
    if (loiDoi) return { ok: false, loi: dichLoiDoiMatKhauSupabase(loiDoi) };
    return { ok: true };
  } catch {
    return loiChung;
  }
}

// ===================== Lần đầu đăng nhập + Quên mật khẩu (#208) =====================

/** Luật mật khẩu khi đặt lại (không cần mật khẩu cũ): ≥ 8 ký tự, có chữ và số, 2 ô khớp. */
export function kiemMatKhauDatLai(
  matKhauMoi: string,
  nhapLai: string,
): { o: Exclude<OMatKhau, "cu">; loi: string } | null {
  if (matKhauMoi.length < MAT_KHAU_TOI_THIEU)
    return { o: "moi", loi: `Mật khẩu mới cần ít nhất ${MAT_KHAU_TOI_THIEU} ký tự.` };
  if (!/\p{L}/u.test(matKhauMoi) || !/\d/.test(matKhauMoi))
    return { o: "moi", loi: "Mật khẩu mới cần có cả chữ và số." };
  if (nhapLai !== matKhauMoi) return { o: "nhap_lai", loi: "Hai ô mật khẩu mới chưa khớp." };
  return null;
}

type KetQuaMatKhau = { ok: true } | { ok: false; loi: string };
const LOI_DOI_CHUNG: KetQuaMatKhau = { ok: false, loi: "Chưa đổi được mật khẩu. Thử lại sau." };

/**
 * Lần đầu đăng nhập (tài khoản có cờ): đặt mật khẩu riêng, tắt cờ, rồi mới lưu phiên ở máy.
 * `phien` là phiên `dangNhapNhanVien` vừa trả kèm `phaiDoiMatKhau`.
 */
export async function datMatKhauLanDau(
  phien: PhienNhanVien,
  matKhauMoi: string,
): Promise<KetQuaMatKhau> {
  if (cheDoThu()) {
    window.localStorage.setItem(KHOA_THU_DA_DOI, "1");
    luuPhienNhanVienLocal(phien);
    return { ok: true };
  }
  try {
    const supabase = laySupabase();
    if (!supabase) return LOI_DOI_CHUNG;
    const { error } = await supabase.auth.updateUser({
      password: matKhauMoi,
      data: { phai_doi_mat_khau: false },
    });
    if (error) return { ok: false, loi: dichLoiDoiMatKhauSupabase(error) };
    luuPhienNhanVienLocal(phien);
    return { ok: true };
  } catch {
    return LOI_DOI_CHUNG;
  }
}

export const DUONG_DAT_LAI_MAT_KHAU = "/nhan-vien/dat-lai-mat-khau";
export const CAU_DA_GUI_LINK = "Nếu email có tài khoản, link đặt lại đã được gửi";
export const GIAY_CHO_GUI_LAI = 60;

/**
 * Gửi link đặt lại mật khẩu về email. Không trả kết quả: giao diện luôn báo cùng một câu
 * (`CAU_DA_GUI_LINK`) để không lộ email nào có tài khoản.
 */
export async function guiLinkDatLaiMatKhau(email: string): Promise<void> {
  const e = email.trim().toLowerCase();
  if (!e || cheDoThu()) return;
  try {
    await laySupabase()?.auth.resetPasswordForEmail(e, {
      redirectTo: `${window.location.origin}${DUONG_DAT_LAI_MAT_KHAU}`,
    });
  } catch {
    /* không báo lỗi ra ngoài */
  }
}

/** Dấu trên URL của link thử (dev/e2e): `/nhan-vien/dat-lai-mat-khau#thu-recovery`. */
export const DAU_RECOVERY_THU = "#thu-recovery";

/**
 * Nhận phiên recovery từ link trong email (đọc hash / query của URL hiện tại).
 * Trả true nếu có phiên hợp lệ để đặt mật khẩu mới; link sai / hết hạn trả false.
 */
export async function nhanPhienDatLai(hash: string, search: string): Promise<boolean> {
  const h = new URLSearchParams(hash.replace(/^#/, ""));
  const q = new URLSearchParams(search);
  if (h.get("error") || h.get("error_code") || q.get("error") || q.get("error_code")) return false;
  if (cheDoThu()) return hash === DAU_RECOVERY_THU;
  try {
    const supabase = laySupabase();
    if (!supabase) return false;
    const access = h.get("access_token");
    const refresh = h.get("refresh_token");
    if (access && refresh && h.get("type") === "recovery") {
      const { error } = await supabase.auth.setSession({ access_token: access, refresh_token: refresh });
      return !error;
    }
    const tokenHash = q.get("token_hash");
    if (tokenHash && q.get("type") === "recovery") {
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" });
      return !error;
    }
    const code = q.get("code");
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      return !error;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Đặt mật khẩu mới bằng phiên recovery, tắt cờ lần đầu, lưu phiên nhân viên ở máy.
 * Mật khẩu chỉ gửi Supabase Auth: không log, không lưu.
 */
export async function datLaiMatKhau(matKhauMoi: string): Promise<KetQuaMatKhau> {
  if (cheDoThu()) {
    luuPhienNhanVienLocal({
      email: "booth@vive.vn",
      ten: "Quầy VIVE",
      vaiTro: "nhan_vien",
      dangNhapLuc: new Date().toISOString(),
    });
    return { ok: true };
  }
  try {
    const supabase = laySupabase();
    if (!supabase) return LOI_DOI_CHUNG;
    const { data, error } = await supabase.auth.updateUser({
      password: matKhauMoi,
      data: { phai_doi_mat_khau: false },
    });
    if (error || !data.user) return { ok: false, loi: dichLoiDoiMatKhauSupabase(error) };
    const { data: nv } = await supabase
      .from("nhan_vien")
      .select("ten, vai_tro")
      .eq("id", data.user.id)
      .maybeSingle();
    // Không phải nhân viên: mật khẩu đã đổi, nhưng không mở phiên quầy
    if (nv)
      luuPhienNhanVienLocal({
        email: data.user.email ?? "",
        ten: nv.ten || "Quầy VIVE",
        vaiTro: nv.vai_tro,
        dangNhapLuc: new Date().toISOString(),
      });
    return { ok: true };
  } catch {
    return LOI_DOI_CHUNG;
  }
}
