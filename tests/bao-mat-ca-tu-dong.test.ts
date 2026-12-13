/**
 * Bảo mật 13/12 · app Ca: tự đóng 22:00 tính riêng thế giới thật / thử, nhắc đóng ca chỉ theo
 * phiếu thật (kho tạm).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { datLaiKhoCaTam, datTaiKhoanThuTam, layKhoCa } from "@/lib/ca/kho-ca";
import { dongPhieuQuaHan, guiNhacDongCa } from "@/lib/ca/chay-tu-dong";
import { keHoachTuDong, keHoachTuDongTheoTheGioi, mocVN } from "@/lib/ca/tu-dong-dong";
import { layDanhSachEmailDev, xoaToanBoEmailDev } from "@/lib/email/store";
import type { CaLichTruc, CaPhieu } from "@/lib/ca/types";

const NGAY = "2026-12-12";
const SAU_22H = mocVN(NGAY, "22:05");
const luc = (gio: string) => vi.setSystemTime(mocVN(NGAY, gio));

let dem = 0;
function phieu(sua: Partial<CaPhieu>): CaPhieu {
  dem += 1;
  return {
    id: `p${dem}`,
    ngay: NGAY,
    loai: "ket_ca",
    trang_thai: "nhap",
    nguoi_lap: "a",
    nguoi_nhan: null,
    bat_dau_luc: "2026-12-12T10:00:00Z",
    hoan_tat_luc: null,
    nhan_luc: null,
    checklist: {},
    vat_tu: {},
    ghi_chu: null,
    ly_do_lech: null,
    anh: [],
    thay_cho: null,
    huy_boi: null,
    ly_do_huy: null,
    tao_luc: `2026-12-12T10:${String(dem % 60).padStart(2, "0")}:00Z`,
    ...sua,
  };
}
const lichKet = (id: string): CaLichTruc => ({ ngay: NGAY, vai: "ket_ca", nhan_vien_id: id, ghi_chu: null });

beforeEach(() => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_CA_TAT_TU_DONG", "");
  vi.useFakeTimers({ toFake: ["Date"] });
  luc("20:00");
  datLaiKhoCaTam();
  xoaToanBoEmailDev();
  globalThis.__VIVE_CA_DA_NHAC__ = new Set();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("keHoachTuDongTheoTheGioi (hàm thuần)", () => {
  const THU = new Set(["t"]);

  it("giao ca thật chưa ai nhận: không gán người nhận là tài khoản thử (người lập kết ca thử)", () => {
    const giao = phieu({ loai: "giao_ca", trang_thai: "cho_nhan", nguoi_lap: "a" });
    const ketThu = phieu({ loai: "ket_ca", trang_thai: "xong", nguoi_lap: "t" });
    // Cách cũ (trộn 2 thế giới): phiếu thật bị gán người nhận là tài khoản thử
    expect(keHoachTuDong([giao, ketThu], [], SAU_22H)[0].sua.nguoi_nhan).toBe("t");
    const kq = keHoachTuDongTheoTheGioi([giao, ketThu], [], THU, SAU_22H);
    expect(kq).toHaveLength(1);
    expect(kq[0]).toMatchObject({ id: giao.id, khiTrangThai: "cho_nhan", sua: { trang_thai: "xong", nguoi_nhan: "a" } });
  });

  it("giao ca thử chưa ai nhận: không gán người trực thật theo lịch, không gán người kết ca thật", () => {
    const giaoThu = phieu({ loai: "giao_ca", trang_thai: "cho_nhan", nguoi_lap: "t" });
    const ketThat = phieu({ loai: "ket_ca", trang_thai: "xong", nguoi_lap: "b" });
    expect(keHoachTuDong([giaoThu, ketThat], [lichKet("b")], SAU_22H)[0].sua.nguoi_nhan).toBe("b");
    const kq = keHoachTuDongTheoTheGioi([giaoThu, ketThat], [lichKet("b")], THU, SAU_22H);
    expect(kq).toHaveLength(1);
    expect(kq[0].sua.nguoi_nhan).toBe("t");
  });

  it("thế giới thật vẫn theo lịch trực như trước; cả 2 thế giới đều được đóng; trước 22:00 không đóng gì", () => {
    const giao = phieu({ loai: "giao_ca", trang_thai: "nhap", nguoi_lap: "a" });
    const moThu = phieu({ loai: "mo_ca", trang_thai: "nhap", nguoi_lap: "t" });
    const ketThat = phieu({ loai: "ket_ca", trang_thai: "nhap", nguoi_lap: "b" });
    const kq = keHoachTuDongTheoTheGioi([giao, moThu, ketThat], [lichKet("b"), lichKet("t")], THU, SAU_22H);
    expect(kq.map((v) => v.id).sort()).toEqual([giao.id, moThu.id, ketThat.id].sort());
    expect(kq.find((v) => v.id === giao.id)?.sua.nguoi_nhan).toBe("b");
    expect(keHoachTuDongTheoTheGioi([giao, moThu, ketThat], [], THU, mocVN(NGAY, "21:59"))).toEqual([]);
    // Không có tài khoản thử: giống hệt cách cũ
    expect(keHoachTuDongTheoTheGioi([giao, ketThat], [lichKet("b")], new Set(), SAU_22H)).toEqual(
      keHoachTuDong([giao, ketThat], [lichKet("b")], SAU_22H),
    );
  });
});

describe("dongPhieuQuaHan / guiNhacDongCa trên kho tạm", () => {
  const tao = (loai: CaPhieu["loai"], nguoi: string) =>
    layKhoCa().taoPhieu({ ngay: NGAY, loai, nguoi_lap: nguoi, checklist: {}, vat_tu: {}, ghi_chu: null, thay_cho: null });

  it("22:00: phiếu giao ca thật không bị gán người nhận thử (phiếu thật không biến thành phiếu thử)", async () => {
    datTaiKhoanThuTam(["dev-kho"]);
    const kho = layKhoCa();
    const giao = await tao("giao_ca", "dev-nv");
    await kho.capNhatPhieu(giao.id, { trang_thai: "cho_nhan", hoan_tat_luc: new Date().toISOString() }, "nhap");
    const ketThu = await tao("ket_ca", "dev-kho");
    luc("22:01");
    expect(await dongPhieuQuaHan(kho)).toBe(2);
    expect(await kho.layPhieu(giao.id)).toMatchObject({ trang_thai: "xong", nguoi_nhan: "dev-nv" });
    expect(await kho.layPhieu(ketThu.id)).toMatchObject({ trang_thai: "xong" });
  });

  it("21:15: kết ca của tài khoản thử không làm mất lời nhắc 'Chưa lập phiếu Kết ca' của người trực thật", async () => {
    datTaiKhoanThuTam(["dev-kho"]);
    const kho = layKhoCa();
    await tao("ket_ca", "dev-kho"); // phiếu thử
    await kho.luuLichTruc([NGAY], [lichKet("dev-nv")], "dev");
    luc("21:15");
    expect(await guiNhacDongCa(kho)).toEqual({ gui: 1, loi: 0 });
    const mail = layDanhSachEmailDev();
    expect(mail).toHaveLength(1);
    expect(mail[0].to).toBe("booth@vive.vn");
    expect(mail[0].text).toContain("- Chưa lập phiếu Kết ca");
    // Tài khoản thử không nhận thư nhắc
    expect(mail.some((m) => m.to === "kho@vive.vn")).toBe(false);
  });
});
