/**
 * Bảo mật 13/12 · Thông báo + Sổ tay: kiểm dữ liệu vào ở server, không trả nguyên văn lỗi về máy
 * khách, kho tạm chỉ ghi khi được phép.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as TB from "@/app/nhan-vien/ca/actions-thong-bao";
import { docSoTayKho, luuSoTayKho, luuThongBaoKho } from "@/lib/ca/kho-thong-bao-so-tay";
import {
  NHOM_SO_TAY_TOI_DA,
  NOI_DUNG_SO_TAY_TOI_DA,
  NOI_DUNG_THONG_BAO_TOI_DA,
  TIEU_DE_TB_ST_TOI_DA,
  kiemSoTayNhap,
  kiemThongBaoNhap,
  laIdTbSt,
} from "@/lib/ca/thong-bao-so-tay";

const NV = "thu:nhan_vien";
const QT = "thu:quan_tri";

const TB_DUNG = {
  tieu_de: "  Khuyến mãi 12/12  ",
  noi_dung: "## Nội dung\n- **Giảm 10%**",
  loai: "khuyen_mai" as const,
  ghim: true,
  hien_tu: "2026-12-12",
  hien_den: "2026-12-14",
  dang_dung: true,
};
const ST_DUNG = { nhom: " Quầy ", tieu_de: " Mở ca ", noi_dung: "Bước 1…", dang_dung: true };

function chacChan<T>(kq: TB.KetQuaTbSt<T>): T {
  if (!kq.ok) throw new Error(`Mong ok, nhận ${kq.ma}: ${kq.loi}`);
  return kq.data;
}

beforeEach(() => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  delete (globalThis as { __viveKhoTbSt?: unknown }).__viveKhoTbSt;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("kiemThongBaoNhap / kiemSoTayNhap (hàm thuần)", () => {
  it("dữ liệu giao diện gửi đi qua, đã cắt khoảng trắng tiêu đề; ngày rỗng → null", () => {
    expect(kiemThongBaoNhap(TB_DUNG)).toEqual({
      ok: true,
      giaTri: { ...TB_DUNG, tieu_de: "Khuyến mãi 12/12" },
    });
    expect(kiemThongBaoNhap({ ...TB_DUNG, id: 7, hien_tu: "", hien_den: null })).toMatchObject({
      ok: true,
      giaTri: { id: 7, hien_tu: null, hien_den: null },
    });
    const boNgay: Record<string, unknown> = { ...TB_DUNG };
    delete boNgay.hien_tu;
    delete boNgay.hien_den;
    expect(kiemThongBaoNhap(boNgay)).toMatchObject({ ok: true, giaTri: { hien_tu: null, hien_den: null } });
    // Thông báo Markdown dài vẫn được (đúng mức trần)
    expect(
      kiemThongBaoNhap({
        ...TB_DUNG,
        tieu_de: "t".repeat(TIEU_DE_TB_ST_TOI_DA),
        noi_dung: "n".repeat(NOI_DUNG_THONG_BAO_TOI_DA),
      }).ok,
    ).toBe(true);
    expect(kiemThongBaoNhap({ ...TB_DUNG, noi_dung: "" }).ok).toBe(true);
  });

  it("thông báo: sai kiểu, quá dài, loại lạ, ngày sai, mã sai đều bị từ chối bằng câu tiếng Việt", () => {
    const sai: Array<[unknown, string]> = [
      [null, "Dữ liệu thông báo không hợp lệ."],
      ["abc", "Dữ liệu thông báo không hợp lệ."],
      [[TB_DUNG], "Dữ liệu thông báo không hợp lệ."],
      [{ ...TB_DUNG, tieu_de: 5 }, "Dữ liệu thông báo không hợp lệ."],
      [{ ...TB_DUNG, noi_dung: { a: 1 } }, "Dữ liệu thông báo không hợp lệ."],
      [{ ...TB_DUNG, tieu_de: "   " }, "Thiếu tiêu đề thông báo."],
      [{ ...TB_DUNG, tieu_de: "t".repeat(TIEU_DE_TB_ST_TOI_DA + 1) }, "Tiêu đề quá dài (tối đa 300 ký tự)."],
      [{ ...TB_DUNG, noi_dung: "n".repeat(NOI_DUNG_THONG_BAO_TOI_DA + 1) }, "Nội dung quá dài (tối đa 20000 ký tự)."],
      [{ ...TB_DUNG, loai: "khac" }, "Loại thông báo không hợp lệ."],
      [{ ...TB_DUNG, loai: ["chung"] }, "Loại thông báo không hợp lệ."],
      [{ ...TB_DUNG, ghim: "true" }, "Dữ liệu thông báo không hợp lệ."],
      [{ ...TB_DUNG, dang_dung: 1 }, "Dữ liệu thông báo không hợp lệ."],
      [{ ...TB_DUNG, hien_tu: "12/12/2026" }, "Ngày hiển thị không hợp lệ."],
      [{ ...TB_DUNG, hien_den: "2026-02-30" }, "Ngày hiển thị không hợp lệ."],
      [{ ...TB_DUNG, hien_tu: 20261212 }, "Ngày hiển thị không hợp lệ."],
      [{ ...TB_DUNG, hien_tu: "2026-12-15" }, "Ngày kết thúc phải sau hoặc bằng ngày bắt đầu."],
      [{ ...TB_DUNG, id: 0 }, "Mã thông báo không hợp lệ."],
      [{ ...TB_DUNG, id: "7" }, "Mã thông báo không hợp lệ."],
      [{ ...TB_DUNG, id: 1.5 }, "Mã thông báo không hợp lệ."],
    ];
    for (const [vao, cau] of sai) expect(kiemThongBaoNhap(vao)).toEqual({ ok: false, loi: cau });
  });

  it("sổ tay: nhóm trống → Chung; kiểm kiểu, độ dài, thứ tự, mã", () => {
    expect(kiemSoTayNhap(ST_DUNG)).toEqual({
      ok: true,
      giaTri: { nhom: "Quầy", tieu_de: "Mở ca", noi_dung: "Bước 1…", dang_dung: true },
    });
    expect(kiemSoTayNhap({ ...ST_DUNG, nhom: "  ", id: 3, thu_tu: 0 })).toMatchObject({
      ok: true,
      giaTri: { id: 3, nhom: "Chung", thu_tu: 0 },
    });
    expect(kiemSoTayNhap({ ...ST_DUNG, noi_dung: "n".repeat(NOI_DUNG_SO_TAY_TOI_DA) }).ok).toBe(true);
    const sai: unknown[] = [
      null,
      { ...ST_DUNG, nhom: 1 },
      { ...ST_DUNG, tieu_de: "" },
      { ...ST_DUNG, tieu_de: "t".repeat(TIEU_DE_TB_ST_TOI_DA + 1) },
      { ...ST_DUNG, nhom: "n".repeat(NHOM_SO_TAY_TOI_DA + 1) },
      { ...ST_DUNG, noi_dung: "n".repeat(NOI_DUNG_SO_TAY_TOI_DA + 1) },
      { ...ST_DUNG, noi_dung: null },
      { ...ST_DUNG, thu_tu: 1.5 },
      { ...ST_DUNG, thu_tu: "2" },
      { ...ST_DUNG, thu_tu: 10_000_000 },
      { ...ST_DUNG, dang_dung: "co" },
      { ...ST_DUNG, id: -1 },
    ];
    for (const vao of sai) {
      const kq = kiemSoTayNhap(vao);
      expect(kq.ok).toBe(false);
      if (!kq.ok) expect(kq.loi).toMatch(/(không hợp lệ|quá dài|Thiếu tiêu đề)/);
    }
  });

  it("laIdTbSt: số nguyên dương an toàn", () => {
    expect(laIdTbSt(1)).toBe(true);
    for (const x of [0, -1, 1.5, "1", null, undefined, Number.NaN, 2 ** 60]) expect(laIdTbSt(x)).toBe(false);
  });
});

describe("Server Action thông báo / sổ tay", () => {
  it("quản trị lưu thông báo và sổ tay hợp lệ như trước; đổi thứ tự được", async () => {
    const tb = chacChan(await TB.actionLuuThongBao(QT, TB_DUNG));
    expect(tb).toMatchObject({ tieu_de: "Khuyến mãi 12/12", loai: "khuyen_mai", ghim: true, hien_tu: "2026-12-12" });
    const sua = chacChan(await TB.actionLuuThongBao(QT, { ...TB_DUNG, id: tb.id, dang_dung: false }));
    expect(sua).toMatchObject({ id: tb.id, dang_dung: false });

    const st = chacChan(await TB.actionLuuSoTay(QT, ST_DUNG));
    expect(st).toMatchObject({ nhom: "Quầy", tieu_de: "Mở ca" });
    chacChan(await TB.actionDoiThuTuSoTay(QT, st.id, "len"));
    chacChan(await TB.actionLuuSoTay(QT, { ...st, dang_dung: false }));
    expect(chacChan(await TB.actionDanhSachSoTay(NV)).some((b) => b.id === st.id)).toBe(false);
  });

  it("dữ liệu sai dạng trả `loi_du_lieu` bằng câu tiếng Việt, không lộ lỗi JavaScript", async () => {
    const kq1 = await TB.actionLuuThongBao(QT, null as never);
    expect(kq1).toEqual({ ok: false, ma: "loi_du_lieu", loi: "Dữ liệu thông báo không hợp lệ." });
    const kq2 = await TB.actionLuuThongBao(QT, { ...TB_DUNG, tieu_de: 123 } as never);
    expect(kq2).toMatchObject({ ok: false, ma: "loi_du_lieu" });
    expect(await TB.actionLuuSoTay(QT, { ...ST_DUNG, nhom: undefined } as never)).toMatchObject({
      ok: false,
      ma: "loi_du_lieu",
    });
    expect(await TB.actionDoiThuTuSoTay(QT, "1" as never, "len")).toMatchObject({ ok: false, ma: "loi_du_lieu" });
    expect(await TB.actionDoiThuTuSoTay(QT, 1, "ngang" as never)).toMatchObject({ ok: false, ma: "loi_du_lieu" });
    expect(await TB.actionDanhDauDaDoc(NV, "1" as never)).toMatchObject({ ok: false, ma: "loi_du_lieu" });
    // Không có gì được ghi vào kho
    expect((await docSoTayKho()).some((b) => b.tieu_de === ST_DUNG.tieu_de.trim())).toBe(false);
  });

  it("lỗi bên trong (kho / DB) chỉ ghi log ở server; máy khách nhận câu chung", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    // Sửa thông báo không tồn tại: kho ném lỗi có nội dung riêng
    const kq = await TB.actionLuuThongBao(QT, { ...TB_DUNG, id: 987_654 });
    expect(kq).toEqual({ ok: false, ma: "loi_he_thong", loi: "Không đọc/lưu được, thử lại sau" });
    expect(log).toHaveBeenCalledTimes(1);
    expect(String(log.mock.calls[0][1])).toContain("Không tìm thấy thông báo");
  });

  it("lỗi xác thực trả câu cố định", async () => {
    expect(await TB.actionDanhSachThongBao(null)).toMatchObject({ ok: false, ma: "chua_dang_nhap" });
    expect(await TB.actionDanhSachThongBao("token-la")).toEqual({
      ok: false,
      ma: "chua_dang_nhap",
      loi: "Phiên đăng nhập không hợp lệ",
    });
    expect(await TB.actionLuuThongBao(NV, TB_DUNG)).toEqual({
      ok: false,
      ma: "khong_co_quyen",
      loi: "Chỉ quản trị được làm việc này",
    });
    expect(await TB.actionLuuSoTay(NV, ST_DUNG)).toMatchObject({ ok: false, ma: "khong_co_quyen" });
    expect(await TB.actionDoiThuTuSoTay(NV, 1, "len")).toMatchObject({ ok: false, ma: "khong_co_quyen" });
  });
});

describe("kho tạm thông báo / sổ tay chỉ ghi khi được phép (F10)", () => {
  it("production không có khoá service role: ghi thì báo lỗi, không lặng lẽ ghi vào bộ nhớ", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VIVE_CHO_PHEP_KHO_TAM", "");
    const tb = { ...TB_DUNG, tieu_de: "x", nguoi_id: "u1" };
    await expect(luuThongBaoKho(tb)).rejects.toThrow("Chưa cấu hình SUPABASE_SERVICE_ROLE_KEY");
    await expect(luuSoTayKho({ ...ST_DUNG, nguoi_id: "u1" })).rejects.toThrow(
      "Chưa cấu hình SUPABASE_SERVICE_ROLE_KEY",
    );
    expect((globalThis as { __viveKhoTbSt?: Map<string, unknown> }).__viveKhoTbSt).toBeUndefined();
    expect(await docSoTayKho()).toEqual([]);

    // Được phép rõ ràng (máy e2e chạy bản build): ghi được
    vi.stubEnv("VIVE_CHO_PHEP_KHO_TAM", "1");
    expect((await luuThongBaoKho(tb)).tieu_de).toBe("x");
  });
});
