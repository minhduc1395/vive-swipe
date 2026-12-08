import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const signIn = vi.fn();
const updateUser = vi.fn();
const resetPasswordForEmail = vi.fn();
const setSession = vi.fn();
const verifyOtp = vi.fn();
const exchangeCodeForSession = vi.fn();
const nhanVien = vi.fn();
vi.mock("@/lib/supabase/client", () => ({
  laySupabase: () => ({
    auth: {
      signInWithPassword: signIn,
      updateUser,
      resetPasswordForEmail,
      setSession,
      verifyOtp,
      exchangeCodeForSession,
      signOut: vi.fn(async () => ({})),
      signInAnonymously: vi.fn(async () => ({})),
    },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: nhanVien }) }) }),
  }),
}));

import {
  CAU_DA_GUI_LINK,
  KHOA_NHAN_VIEN_SESSION,
  dangNhapNhanVien,
  datLaiMatKhau,
  datMatKhauLanDau,
  guiLinkDatLaiMatKhau,
  kiemMatKhauDatLai,
  nhanPhienDatLai,
} from "@/lib/nhan-vien/auth";

const kho = new Map<string, string>();

function datMoiTruong(url: string) {
  kho.clear();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (k: string) => kho.get(k) ?? null,
      setItem: (k: string, v: string) => void kho.set(k, v),
      removeItem: (k: string) => void kho.delete(k),
    },
    location: { origin: "https://vive.test" },
    dispatchEvent: () => true,
  });
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", url);
}

beforeEach(() => {
  for (const f of [signIn, updateUser, resetPasswordForEmail, setSession, verifyOtp, exchangeCodeForSession, nhanVien])
    f.mockReset();
  nhanVien.mockResolvedValue({ data: { ten: "Như Ý", vai_tro: "nhan_vien" } });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("#208 · luật mật khẩu khi đặt lại (không cần mật khẩu cũ)", () => {
  it("hợp lệ thì null", () => {
    expect(kiemMatKhauDatLai("moi12345", "moi12345")).toBeNull();
    expect(kiemMatKhauDatLai("mậtkhẩu9", "mậtkhẩu9")).toBeNull();
  });
  it("ngắn, thiếu chữ hoặc số, 2 ô không khớp", () => {
    expect(kiemMatKhauDatLai("abc1234", "abc1234")).toEqual({
      o: "moi",
      loi: "Mật khẩu mới cần ít nhất 8 ký tự.",
    });
    expect(kiemMatKhauDatLai("12345678", "12345678")).toMatchObject({ o: "moi" });
    expect(kiemMatKhauDatLai("abcdefgh", "abcdefgh")).toMatchObject({ o: "moi" });
    expect(kiemMatKhauDatLai("moi12345", "moi12346")).toMatchObject({ o: "nhap_lai" });
  });
});

describe("#208 · bắt đổi mật khẩu lần đầu (Supabase thật)", () => {
  beforeEach(() => datMoiTruong("https://vive.supabase.co"));

  it("có cờ: trả phaiDoiMatKhau, chưa lưu phiên; đổi xong tắt cờ rồi mới lưu phiên", async () => {
    signIn.mockResolvedValue({
      data: { user: { id: "u1", user_metadata: { phai_doi_mat_khau: true } } },
      error: null,
    });
    const kq = await dangNhapNhanVien("NhuY@vive.vn", "matkhaubod1");
    expect(kq).toMatchObject({ ok: true, phaiDoiMatKhau: true, phien: { email: "nhuy@vive.vn" } });
    expect(kho.has(KHOA_NHAN_VIEN_SESSION)).toBe(false);

    updateUser.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    expect(await datMatKhauLanDau(kq.phien!, "rieng12345")).toEqual({ ok: true });
    expect(updateUser).toHaveBeenCalledWith({
      password: "rieng12345",
      data: { phai_doi_mat_khau: false },
    });
    expect(kho.has(KHOA_NHAN_VIEN_SESSION)).toBe(true);
    // Mật khẩu không nằm lại ở máy
    expect(JSON.stringify([...kho])).not.toContain("rieng12345");
    expect(JSON.stringify([...kho])).not.toContain("matkhaubod1");
  });

  it("đổi lỗi: không lưu phiên, vẫn chưa vào app", async () => {
    updateUser.mockResolvedValue({ data: { user: null }, error: { message: "x" } });
    const phien = { email: "a@vive.vn", ten: "A", vaiTro: "nhan_vien" as const, dangNhapLuc: "" };
    expect(await datMatKhauLanDau(phien, "rieng12345")).toMatchObject({ ok: false });
    expect(kho.has(KHOA_NHAN_VIEN_SESSION)).toBe(false);
  });

  it("không có cờ (hoặc cờ không phải true): đăng nhập như cũ", async () => {
    for (const meta of [{}, { phai_doi_mat_khau: false }, { phai_doi_mat_khau: "true" }, undefined]) {
      kho.clear();
      signIn.mockResolvedValue({ data: { user: { id: "u1", user_metadata: meta } }, error: null });
      const kq = await dangNhapNhanVien("a@vive.vn", "matkhau123");
      expect(kq.ok).toBe(true);
      expect(kq.phaiDoiMatKhau).toBeUndefined();
      expect(kho.has(KHOA_NHAN_VIEN_SESSION)).toBe(true);
    }
  });
});

describe("#208 · quên mật khẩu (Supabase thật)", () => {
  beforeEach(() => datMoiTruong("https://vive.supabase.co"));

  it("gửi link về đúng trang đặt lại; lỗi cũng không lộ ra ngoài", async () => {
    resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
    await guiLinkDatLaiMatKhau("  NhuY@vive.vn ");
    expect(resetPasswordForEmail).toHaveBeenCalledWith("nhuy@vive.vn", {
      redirectTo: "https://vive.test/nhan-vien/dat-lai-mat-khau",
    });
    resetPasswordForEmail.mockRejectedValue(new Error("User not found"));
    await expect(guiLinkDatLaiMatKhau("khong-co@vive.vn")).resolves.toBeUndefined();
    expect(CAU_DA_GUI_LINK).toBe("Nếu email có tài khoản, link đặt lại đã được gửi");
  });

  it("nhận phiên recovery từ hash, token_hash, code; link lỗi / thiếu thì false", async () => {
    setSession.mockResolvedValue({ error: null });
    expect(await nhanPhienDatLai("#access_token=a&refresh_token=r&type=recovery", "")).toBe(true);
    expect(setSession).toHaveBeenCalledWith({ access_token: "a", refresh_token: "r" });
    verifyOtp.mockResolvedValue({ error: null });
    expect(await nhanPhienDatLai("", "?token_hash=h&type=recovery")).toBe(true);
    exchangeCodeForSession.mockResolvedValue({ error: { message: "hết hạn" } });
    expect(await nhanPhienDatLai("", "?code=c")).toBe(false);
    expect(await nhanPhienDatLai("#error=access_denied&error_code=otp_expired", "")).toBe(false);
    expect(await nhanPhienDatLai("", "")).toBe(false);
    // Token đăng nhập thường (không phải recovery) không được dùng để đặt lại
    expect(await nhanPhienDatLai("#access_token=a&refresh_token=r&type=signup", "")).toBe(false);
  });

  it("đặt lại: đổi mật khẩu + tắt cờ, lưu phiên nhân viên; không phải nhân viên thì không mở phiên", async () => {
    updateUser.mockResolvedValue({ data: { user: { id: "u1", email: "nhuy@vive.vn" } }, error: null });
    expect(await datLaiMatKhau("moi12345")).toEqual({ ok: true });
    expect(updateUser).toHaveBeenCalledWith({ password: "moi12345", data: { phai_doi_mat_khau: false } });
    expect(JSON.parse(kho.get(KHOA_NHAN_VIEN_SESSION)!)).toMatchObject({
      email: "nhuy@vive.vn",
      ten: "Như Ý",
      vaiTro: "nhan_vien",
    });
    expect(JSON.stringify([...kho])).not.toContain("moi12345");

    kho.clear();
    nhanVien.mockResolvedValue({ data: null });
    expect(await datLaiMatKhau("moi12345")).toEqual({ ok: true });
    expect(kho.has(KHOA_NHAN_VIEN_SESSION)).toBe(false);

    updateUser.mockResolvedValue({ data: { user: null }, error: { message: "hết phiên" } });
    expect(await datLaiMatKhau("moi12345")).toMatchObject({ ok: false });
  });
});

describe("#208 · chế độ thử", () => {
  beforeEach(() => datMoiTruong("http://supabase.e2e.test"));

  it("moi@vive.vn có cờ tới khi đổi; link thử hợp lệ; không gọi Supabase", async () => {
    const kq = await dangNhapNhanVien("moi@vive.vn", "1234");
    expect(kq).toMatchObject({ ok: true, phaiDoiMatKhau: true });
    expect(kho.has(KHOA_NHAN_VIEN_SESSION)).toBe(false);
    expect(await datMatKhauLanDau(kq.phien!, "rieng12345")).toEqual({ ok: true });
    expect(kho.has(KHOA_NHAN_VIEN_SESSION)).toBe(true);
    expect((await dangNhapNhanVien("moi@vive.vn", "1234")).phaiDoiMatKhau).toBeUndefined();

    expect(await nhanPhienDatLai("#thu-recovery", "")).toBe(true);
    expect(await nhanPhienDatLai("", "")).toBe(false);
    await guiLinkDatLaiMatKhau("a@vive.vn");
    for (const f of [signIn, updateUser, resetPasswordForEmail, setSession]) expect(f).not.toHaveBeenCalled();
  });
});
