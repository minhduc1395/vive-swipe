import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type LoiDb = null | { code: string; message: string };
const adminUpsert = vi.fn(async (dong: Record<string, unknown>): Promise<{ error: LoiDb }> => {
  void dong;
  return { error: null };
});
const adminFrom = vi.fn((bang: string) => {
  void bang;
  return { upsert: adminUpsert };
});
const userFrom = vi.fn((bang: string) => {
  void bang;
  return { upsert: async () => ({ error: { code: "42501", message: "permission denied for table khach" } }) };
});
const getUser = vi.fn(async () => ({ data: { user: { id: "uid-that", is_anonymous: false } }, error: null }));

vi.mock("@/lib/supabase/admin", () => ({
  layAdmin: () => ({ from: adminFrom }),
  choPhepKhoTam: () => false,
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { getUser }, from: userFrom }),
}));

import { luuHoSoKhachServer } from "@/lib/tai-khoan/kho-ho-so";

const DU_LIEU = { ten: "Test", ngaySinh: "1995-05-13", sdt: "0777727116", dongYChinhSach: true };

describe("luuHoSoKhachServer trên Supabase thật (19/12: khách không có quyền ghi cột hồ sơ)", () => {
  const envCu = { ...process.env };
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://vd.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_vd";
    adminUpsert.mockClear();
    adminFrom.mockClear();
    userFrom.mockClear();
  });
  afterEach(() => {
    process.env = { ...envCu };
  });

  it("ghi bằng service role, đúng uid đã xác thực, không ghi bằng client của khách", async () => {
    const kq = await luuHoSoKhachServer("token-that", DU_LIEU);
    expect(kq.ok).toBe(true);
    expect(userFrom).not.toHaveBeenCalled();
    expect(adminFrom).toHaveBeenCalledWith("khach");
    const dong = adminUpsert.mock.calls[0][0];
    expect(dong).toMatchObject({ id: "uid-that", ten: "Test", ngay_sinh: "1995-05-13", sdt: "0777727116" });
  });

  it("số điện thoại trùng (23505) báo sdtTrung", async () => {
    adminUpsert.mockResolvedValueOnce({ error: { code: "23505", message: "khach_sdt_duy_nhat" } });
    const kq = await luuHoSoKhachServer("token-that", DU_LIEU);
    expect(kq).toEqual({ ok: false, loi: "sdtTrung" });
  });

  it("token ẩn danh bị từ chối, không ghi gì", async () => {
    getUser.mockResolvedValueOnce({ data: { user: { id: "uid-an", is_anonymous: true } }, error: null });
    const kq = await luuHoSoKhachServer("token-an", DU_LIEU);
    expect(kq).toEqual({ ok: false, loi: "chuaDangNhap" });
    expect(adminUpsert).not.toHaveBeenCalled();
  });
});
