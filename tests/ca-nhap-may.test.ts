/** BOD 13/12 · nháp còn trên máy: tự gửi lên server, phiếu thiếu hiện rõ (kho tạm). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as A from "@/app/nhan-vien/ca/actions";
import { datLaiKhoCaTam, layKhoCa } from "@/lib/ca/kho-ca";
import { mocVN } from "@/lib/ca/tu-dong-dong";
import {
  docNhapMay,
  khoaNhapMay,
  thieuCuaPhieu,
  tienCoSo,
  tienKhacServer,
  TIEN_TO_TIEN_CU,
} from "@/lib/ca/nhap-may";
import type { CaPhieu } from "@/lib/ca/types";

const NV_A = "thu:nhan_vien"; // dev-nv
const NV_B = "thu:kho"; // dev-kho
const QT = "thu:quan_tri"; // dev
const NGAY = "2026-12-12";
const luc = (gio: string) => vi.setSystemTime(mocVN(NGAY, gio));

function chacChan<T>(kq: A.KetQuaCa<T>): T {
  if (!kq.ok) throw new Error(`Mong ok, nhận ${kq.ma}: ${kq.loi}`);
  return kq.data;
}

async function ketCaNhap(nguoi = "dev-nv"): Promise<CaPhieu> {
  return layKhoCa().taoPhieu({
    ngay: NGAY,
    loai: "ket_ca",
    nguoi_lap: nguoi,
    checklist: {},
    vat_tu: {},
    ghi_chu: null,
    thay_cho: null,
  });
}

beforeEach(() => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_CA_TAT_TU_DONG", "");
  vi.useFakeTimers({ toFake: ["Date"] });
  luc("20:00");
  datLaiKhoCaTam();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("nhap-may · đọc nháp và tính phần thiếu", () => {
  it("đọc cả nháp kiểu mới và kiểu cũ (chỉ có tiền)", () => {
    const moi = docNhapMay(
      khoaNhapMay("p1"),
      JSON.stringify({ phieuId: "p1", luc: "2026-12-12T13:00:00Z", daGui: true, tien: { tien_mat_pos: 500, x: 1 } }),
    );
    expect(moi).toMatchObject({ phieuId: "p1", daGui: true, tien: { tien_mat_pos: 500 } });
    expect(moi?.tien).not.toHaveProperty("x");
    expect(docNhapMay(khoaNhapMay("p1"), JSON.stringify({ phieuId: "khac" }))).toBeNull();
    expect(docNhapMay(khoaNhapMay("p1"), "{hỏng")).toBeNull();
    const cu = docNhapMay(`${TIEN_TO_TIEN_CU}p2`, JSON.stringify({ the_pos: 300, tien_mat_thuc: -1 }));
    expect(cu).toEqual({ phieuId: "p2", luc: null, daGui: false, tien: { the_pos: 300 } });
    expect(docNhapMay("khoa_khac", "{}")).toBeNull();
  });

  it("tiền nháp so với server", () => {
    expect(tienCoSo({})).toBe(false);
    expect(tienCoSo({ the_pos: 0, hoa_don_do: " " })).toBe(false);
    expect(tienCoSo({ the_pos: 1 })).toBe(true);
    expect(tienKhacServer({ the_pos: 100 }, null)).toBe(true);
    expect(tienKhacServer({ the_pos: 100 }, { the_pos: 100, tien_mat_pos: 5 })).toBe(false);
    expect(tienKhacServer({ the_pos: 0 }, null)).toBe(false);
  });

  it("phiếu kết ca tự đóng, không có tiền → hiện rõ chưa nhập tiền cuối ca", () => {
    const muc = [
      { id: 1, loai_phieu: "ket_ca" as const, kieu: "tich" as const, bat_buoc: true, dang_dung: true },
      { id: 2, loai_phieu: "ket_ca" as const, kieu: "tich" as const, bat_buoc: true, dang_dung: true },
      { id: 3, loai_phieu: "ket_ca" as const, kieu: "tich" as const, bat_buoc: false, dang_dung: true },
    ];
    const p = { loai: "ket_ca" as const, trang_thai: "xong" as const, checklist: { "1": true } };
    expect(thieuCuaPhieu(p, null, muc, { tuDong: true, coNhapMay: true })).toEqual([
      "Hệ thống tự đóng (chưa bấm hoàn tất)",
      "Chưa nhập tiền cuối ca",
      "Thiếu 1 mục checklist bắt buộc",
      "Có số nháp gửi từ máy, chưa xác nhận",
    ]);
    expect(thieuCuaPhieu({ ...p, trang_thai: "nhap" }, null, muc)).toEqual([]);
    expect(
      thieuCuaPhieu({ ...p, checklist: { "1": true, "2": true } }, { tien_mat_pos: 100, tien_mat_thuc: 100 }, muc),
    ).toEqual([]);
    expect(thieuCuaPhieu({ loai: "mo_ca", trang_thai: "xong", checklist: {} }, null, [])).toEqual([
      "Chưa nhập quỹ đầu ca",
    ]);
  });
});

describe("actionLuuNhap · máy gửi nháp", () => {
  it("phiếu còn nháp trước 22:00 → ghi thẳng vào phiếu (vẫn là nháp)", async () => {
    const p = await ketCaNhap();
    const kq = chacChan(
      await A.actionLuuNhap(NV_A, p.id, {
        luc: new Date().toISOString(),
        tien: { tien_mat_pos: 1_200_000, the_pos: 300_000 },
        checklist: { "13": true },
        ghi_chu: "quên bấm",
      }),
    );
    expect(kq.cach).toBe("phieu");
    const sau = await layKhoCa().layPhieu(p.id);
    expect(sau).toMatchObject({ trang_thai: "nhap", ghi_chu: "quên bấm", checklist: { "13": true } });
    expect(await layKhoCa().layTien(p.id)).toMatchObject({ tien_mat_pos: 1_200_000, the_pos: 300_000 });
  });

  it("phiếu của người khác → bỏ, không ghi gì", async () => {
    const p = await ketCaNhap();
    expect(chacChan(await A.actionLuuNhap(NV_B, p.id, { luc: null, tien: { the_pos: 1 } })).cach).toBe("bo");
    expect(await layKhoCa().layTien(p.id)).toBeNull();
  });

  it("phiếu hệ thống đã tự đóng, chưa có tiền → cất nháp chờ quản trị; gửi lại số đã có → trung", async () => {
    const p = await ketCaNhap();
    luc("22:05");
    const kho = layKhoCa();
    await kho.capNhatPhieu(p.id, { trang_thai: "xong", hoan_tat_luc: new Date().toISOString() }, "nhap");
    luc("23:50");
    const goi = { luc: mocVN(NGAY, "21:40").toISOString(), tien: { tien_mat_pos: 900_000 } };
    expect(chacChan(await A.actionLuuNhap(NV_A, p.id, goi)).cach).toBe("cho_duyet");
    expect(await kho.layTien(p.id)).toBeNull(); // không tự đổi phiếu đã chốt
    const ds = await kho.layNhapMay([p.id]);
    expect(ds).toHaveLength(1);
    expect(ds[0]).toMatchObject({ nguoi: "dev-nv", du_lieu: { tien: { tien_mat_pos: 900_000 } } });

    // Gửi lại lần nữa vẫn 1 dòng (ghi đè)
    expect(chacChan(await A.actionLuuNhap(NV_A, p.id, goi)).cach).toBe("cho_duyet");
    expect(await kho.layNhapMay([p.id])).toHaveLength(1);

    // Quản trị dùng số đó cho phiếu → máy gửi lại thì trung
    chacChan(await A.actionQuanTriSuaPhieu(QT, p.id, { tien: { tien_mat_pos: 900_000 } }));
    expect(await kho.layTien(p.id)).toMatchObject({ tien_mat_pos: 900_000 });
    expect(chacChan(await A.actionLuuNhap(NV_A, p.id, goi)).cach).toBe("trung");
  });

  it("phiếu chính người lập đã bấm hoàn tất trước 22:00 → bỏ nháp đến muộn", async () => {
    const p = await ketCaNhap();
    const kho = layKhoCa();
    await kho.capNhatPhieu(p.id, { trang_thai: "xong", hoan_tat_luc: new Date().toISOString() }, "nhap");
    expect(chacChan(await A.actionLuuNhap(NV_A, p.id, { luc: null, tien: { the_pos: 5 } })).cach).toBe("bo");
    expect(await kho.layNhapMay([p.id])).toHaveLength(0);
  });

  it("dữ liệu sai → không hợp lệ", async () => {
    expect(await A.actionLuuNhap(NV_A, "", { luc: null })).toMatchObject({ ok: false, ma: "khong_hop_le" });
    expect(await A.actionLuuNhap(null, "x", { luc: null })).toMatchObject({ ok: false, ma: "chua_dang_nhap" });
  });
});
