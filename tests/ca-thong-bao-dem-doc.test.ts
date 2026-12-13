import { beforeEach, describe, expect, it, vi } from "vitest";

const nhanVien = vi.hoisted(() => ({
  ds: [] as Array<{ id: string; la_tai_khoan_thu: boolean }>,
  cot: "" as string,
  loi: null as null | { message: string },
  boLoc: false,
}));

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

vi.mock("@/lib/supabase/admin", () => {
  const daDoc = [
    { thong_bao_id: 1, nhan_vien_id: "a", luc: "x" },
    { thong_bao_id: 1, nhan_vien_id: "b", luc: "x" },
    { thong_bao_id: 1, nhan_vien_id: "thu", luc: "x" },
  ];
  const chuoi = (data: unknown, laNhanVien = false) => {
    const q: Record<string, unknown> = {};
    q.select = (cot: string) => {
      if (laNhanVien) nhanVien.cot = cot;
      return q;
    };
    q.order = () => q;
    q.eq = () => {
      if (laNhanVien) nhanVien.boLoc = true;
      return q;
    };
    q.then = (ok: (v: unknown) => unknown) =>
      Promise.resolve(
        laNhanVien
          ? { data: nhanVien.loi ? null : nhanVien.ds, error: nhanVien.loi }
          : { data, error: null },
      ).then(ok);
    return q;
  };
  return {
    choPhepKhoTam: () => true,
    layAdmin: () => ({
      from: (bang: string) =>
        bang === "nhan_vien"
          ? chuoi(null, true)
          : bang === "ca_thong_bao_da_doc"
            ? chuoi(daDoc)
            : chuoi([]),
    }),
  };
});

import { docThongBaoKho } from "@/lib/ca/kho-thong-bao-so-tay";

describe("docThongBaoKho: đếm đã đọc", () => {
  beforeEach(() => {
    nhanVien.ds = [
      { id: "a", la_tai_khoan_thu: false },
      { id: "b", la_tai_khoan_thu: false },
      { id: "thu", la_tai_khoan_thu: true },
    ];
    nhanVien.loi = null;
    nhanVien.boLoc = false;
    nhanVien.cot = "";
  });

  it("3 nhân viên (1 tài khoản thử) → tongNhanVien = 2, bỏ lượt đọc của tài khoản thử", async () => {
    const r = await docThongBaoKho();
    expect(r.tongNhanVien).toBe(2);
    expect(r.daDocTheoBai[1]).toBe(2);
  });

  it("chỉ chọn cột có thật của nhan_vien, không lọc dang_hoat_dong", async () => {
    await docThongBaoKho();
    expect(nhanVien.cot).toBe("id,ten,la_tai_khoan_thu");
    expect(nhanVien.boLoc).toBe(false);
  });

  it("truy vấn lỗi thì ghi console.error", async () => {
    nhanVien.loi = { message: "column nhan_vien.email does not exist" };
    const sp = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await docThongBaoKho();
    expect(sp).toHaveBeenCalled();
    expect(r.tongNhanVien).toBe(0);
    sp.mockRestore();
  });
});
