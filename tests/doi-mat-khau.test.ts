import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const signIn = vi.fn();
const updateUser = vi.fn();
vi.mock("@/lib/supabase/client", () => ({
  laySupabase: () => ({ auth: { signInWithPassword: signIn, updateUser } }),
}));

import {
  KHOA_NHAN_VIEN_SESSION,
  doiMatKhauNhanVien,
  kiemMatKhauMoi,
} from "@/lib/nhan-vien/auth";

describe("#198 · kiểm mật khẩu mới", () => {
  it("hợp lệ thì trả null", () => {
    expect(kiemMatKhauMoi("cu123456", "moi12345", "moi12345")).toBeNull();
    expect(kiemMatKhauMoi("cu123456", "mậtkhẩu9", "mậtkhẩu9")).toBeNull();
  });

  it("thiếu mật khẩu hiện tại", () => {
    expect(kiemMatKhauMoi("", "moi12345", "moi12345")).toMatchObject({ o: "cu" });
  });

  it("mới ngắn hơn 8 ký tự", () => {
    expect(kiemMatKhauMoi("cu123456", "abc1234", "abc1234")).toEqual({
      o: "moi",
      loi: "Mật khẩu mới cần ít nhất 8 ký tự.",
    });
  });

  it("mới phải có cả chữ và số", () => {
    const loi = { o: "moi", loi: "Mật khẩu mới cần có cả chữ và số." };
    expect(kiemMatKhauMoi("cu123456", "abcdefgh", "abcdefgh")).toEqual(loi);
    expect(kiemMatKhauMoi("cu123456", "12345678", "12345678")).toEqual(loi);
    expect(kiemMatKhauMoi("cu123456", "!!!!1234", "!!!!1234")).toEqual(loi);
  });

  it("mới trùng cũ", () => {
    expect(kiemMatKhauMoi("abc12345", "abc12345", "abc12345")).toEqual({
      o: "moi",
      loi: "Mật khẩu mới phải khác mật khẩu hiện tại.",
    });
  });

  it("2 ô mới không khớp", () => {
    expect(kiemMatKhauMoi("cu123456", "moi12345", "moi12346")).toEqual({
      o: "nhap_lai",
      loi: "Hai ô mật khẩu mới chưa khớp.",
    });
    expect(kiemMatKhauMoi("cu123456", "moi12345", "")).toMatchObject({ o: "nhap_lai" });
  });
});

describe("#198 · doiMatKhauNhanVien", () => {
  const kho = new Map<string, string>();

  beforeEach(() => {
    kho.clear();
    signIn.mockReset();
    updateUser.mockReset();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => kho.get(k) ?? null,
        setItem: (k: string, v: string) => void kho.set(k, v),
        removeItem: (k: string) => void kho.delete(k),
      },
      dispatchEvent: () => true,
    });
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://vive.supabase.co");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  const dangNhapSan = () =>
    kho.set(
      KHOA_NHAN_VIEN_SESSION,
      JSON.stringify({ email: "nv@vive.vn", ten: "NV", vaiTro: "nhan_vien", dangNhapLuc: "x" }),
    );

  it("chưa đăng nhập: từ chối, không gọi Supabase", async () => {
    expect(await doiMatKhauNhanVien("cu123456", "moi12345")).toMatchObject({ ok: false });
    expect(signIn).not.toHaveBeenCalled();
  });

  it("sai mật khẩu hiện tại: báo lỗi, không đổi", async () => {
    dangNhapSan();
    signIn.mockResolvedValue({ data: { user: null }, error: { message: "Invalid login" } });
    expect(await doiMatKhauNhanVien("sai", "moi12345")).toEqual({
      ok: false,
      loi: "Mật khẩu hiện tại chưa đúng.",
    });
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("đúng mật khẩu cũ: đăng nhập lại bằng email của phiên rồi đổi", async () => {
    dangNhapSan();
    signIn.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    updateUser.mockResolvedValue({ error: null });
    expect(await doiMatKhauNhanVien("cu123456", "moi12345")).toEqual({ ok: true });
    expect(signIn).toHaveBeenCalledWith({ email: "nv@vive.vn", password: "cu123456" });
    expect(updateUser).toHaveBeenCalledWith({ password: "moi12345" });
    // Mật khẩu không nằm lại trong localStorage
    expect([...kho.values()].join("|")).not.toMatch(/cu123456|moi12345/);
  });

  it("Supabase lỗi hoặc ném lỗi: trả lỗi chung, không ném ra ngoài", async () => {
    dangNhapSan();
    signIn.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    updateUser.mockResolvedValue({ error: { message: "weak" } });
    expect(await doiMatKhauNhanVien("cu123456", "moi12345")).toMatchObject({ ok: false });
    signIn.mockRejectedValue(new Error("mạng"));
    expect(await doiMatKhauNhanVien("cu123456", "moi12345")).toEqual({
      ok: false,
      loi: "Chưa đổi được mật khẩu. Thử lại sau.",
    });
  });

  it("chế độ thử: giả lập thành công, không gọi Supabase", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.e2e.test");
    dangNhapSan();
    expect(await doiMatKhauNhanVien("cu123456", "moi12345")).toEqual({ ok: true });
    expect(signIn).not.toHaveBeenCalled();
  });
});
