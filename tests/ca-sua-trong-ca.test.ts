import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as A from "@/app/nhan-vien/ca/actions";
import { datLaiKhoCaTam, layKhoCa } from "@/lib/ca/kho-ca";
import { nguoiLapConTrongCa, phieuConSuaTrongCa } from "@/lib/ca/hien-thi";
import type { CaPhieu, GiaTriChecklist, LoaiPhieu } from "@/lib/ca/types";
import { moCaXongTam } from "./ca-tro-giup";

/** BOD 17/12: người lập phiếu Mở ca còn trong ca thì sửa được cả phiếu (đếm, checklist, tiền) dù quá 15 phút. */
const NV_A = "thu:nhan_vien"; // dev-nv
const NV_B = "thu:kho"; // dev-kho
const BAT_DAU = new Date("2026-12-17T03:00:00.000Z"); // 10:00 giờ VN
const MOT_TIENG = 60 * 60 * 1000;

function chacChan<T>(kq: A.KetQuaCa<T>): T {
  if (!kq.ok) throw new Error(`Mong ok, nhận ${kq.ma}: ${kq.loi}`);
  return kq.data;
}
async function checklistDu(loai: LoaiPhieu): Promise<Record<string, GiaTriChecklist>> {
  const muc = chacChan(await A.actionMucChecklist(NV_A, loai));
  const kq: Record<string, GiaTriChecklist> = {};
  for (const m of muc) {
    if (!m.bat_buoc) continue;
    kq[String(m.id)] = m.kieu === "ghi_chu" ? "ok" : m.kieu === "so" ? 1 : true;
  }
  return kq;
}

const phieu = (sua: Partial<CaPhieu> = {}): CaPhieu => ({
  id: "p1",
  ngay: "2026-12-17",
  loai: "mo_ca",
  trang_thai: "xong",
  nguoi_lap: "a",
  nguoi_nhan: null,
  bat_dau_luc: "2026-12-17T03:00:00.000Z",
  hoan_tat_luc: "2026-12-17T03:00:00.000Z",
  nhan_luc: null,
  checklist: {},
  vat_tu: {},
  ghi_chu: null,
  ly_do_lech: null,
  anh: [],
  thay_cho: null,
  huy_boi: null,
  ly_do_huy: null,
  tao_luc: "2026-12-17T03:00:00.000Z",
  ...sua,
});
const SAU_1_TIENG = "2026-12-17T04:00:00.000Z"; // 11:00 VN
const SAU_22H = "2026-12-17T15:30:00.000Z"; // 22:30 VN
const NGAY_SAU = "2026-12-18T04:00:00.000Z";

describe("phieuConSuaTrongCa (máy)", () => {
  const trongCaA = { id: "a", daKetCa: false };
  it("quá 15 phút, người lập còn trong ca → sửa được", () => {
    expect(phieuConSuaTrongCa(phieu(), "a", trongCaA, SAU_1_TIENG)).toBe(true);
  });
  it("đã giao ca cho người khác / đã kết ca / sang ngày / quá 22:00 → khoá", () => {
    expect(phieuConSuaTrongCa(phieu(), "a", { id: "b", daKetCa: false }, SAU_1_TIENG)).toBe(false);
    expect(phieuConSuaTrongCa(phieu(), "a", { id: null, daKetCa: true }, SAU_1_TIENG)).toBe(false);
    expect(phieuConSuaTrongCa(phieu(), "a", trongCaA, NGAY_SAU)).toBe(false);
    vi.stubEnv("NEXT_PUBLIC_CA_TAT_TU_DONG", "");
    expect(phieuConSuaTrongCa(phieu(), "a", trongCaA, SAU_22H)).toBe(false);
    vi.unstubAllEnvs();
  });
  it("phiếu người khác, phiếu huỷ, giao ca → không", () => {
    expect(phieuConSuaTrongCa(phieu(), "b", { id: "b", daKetCa: false }, SAU_1_TIENG)).toBe(false);
    expect(phieuConSuaTrongCa(phieu({ trang_thai: "huy" }), "a", trongCaA, SAU_1_TIENG)).toBe(false);
    expect(phieuConSuaTrongCa(phieu({ loai: "giao_ca" }), "a", trongCaA, SAU_1_TIENG)).toBe(false);
  });
});

describe("nguoiLapConTrongCa (server + kho tạm, giống SQL ca_nguoi_lap_trong_ca)", () => {
  const mo = phieu();
  it("chỉ có Mở ca của a → a trong ca", () => {
    expect(nguoiLapConTrongCa(mo, [mo], new Set(), SAU_1_TIENG)).toBe(true);
  });
  it("giao ca đã được b nhận → a hết quyền; kết ca xong → hết", () => {
    const giao = phieu({
      id: "p2",
      loai: "giao_ca",
      nguoi_nhan: "b",
      nhan_luc: "2026-12-17T03:30:00.000Z",
      tao_luc: "2026-12-17T03:20:00.000Z",
    });
    expect(nguoiLapConTrongCa(mo, [mo, giao], new Set(), SAU_1_TIENG)).toBe(false);
    const ket = phieu({ id: "p3", loai: "ket_ca", tao_luc: "2026-12-17T03:40:00.000Z" });
    expect(nguoiLapConTrongCa(mo, [mo, ket], new Set(), SAU_1_TIENG)).toBe(false);
  });
  it("giao ca của thế giới thử không làm mất quyền phiếu thật", () => {
    const giaoThu = phieu({ id: "p2", loai: "giao_ca", nguoi_lap: "t", nguoi_nhan: "b" });
    expect(nguoiLapConTrongCa(mo, [mo, giaoThu], new Set(["t"]), SAU_1_TIENG)).toBe(true);
  });
});

describe("Server: phiếu Mở ca quá 15 phút, người lập còn trong ca", () => {
  beforeEach(() => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(BAT_DAU);
    datLaiKhoCaTam();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  const dem = (phieu_id: string, so_luong: number) => ({
    phieu_id,
    che_do: "ke" as const,
    san_pham_id: "LOPOE-CF",
    so_luong,
  });

  it("sửa checklist, ghi chú, tiền, số đếm được; bản đếm cũ giữ lại", async () => {
    const mo = await moCaXongTam("dev-nv");
    const d1 = chacChan(await A.actionThemDong(NV_A, "ca_dem_hang", dem(mo.id, 5)));
    vi.setSystemTime(new Date(BAT_DAU.getTime() + MOT_TIENG));

    const sua = chacChan(await A.actionLuuNhapPhieu(NV_A, mo.id, { ghi_chu: "Bổ sung sau 1 tiếng" }));
    expect(sua.ghi_chu).toBe("Bổ sung sau 1 tiếng");
    expect(sua.trang_thai).toBe("xong");
    chacChan(await A.actionLuuNhapPhieu(NV_A, mo.id, { checklist: await checklistDu("mo_ca") }));
    expect(chacChan(await A.actionLuuTien(NV_A, mo.id, { quy_dau: 700000 })).quy_dau).toBe(700000);
    chacChan(await A.actionThemDong(NV_A, "ca_dem_hang", dem(mo.id, 6)));
    expect((await layKhoCa().layDong("ca_dem_hang", d1.id))?.so_luong).toBe(5);
  });

  it("người khác không đếm vào phiếu của người lập", async () => {
    const mo = await moCaXongTam("dev-nv");
    vi.setSystemTime(new Date(BAT_DAU.getTime() + MOT_TIENG));
    expect(await A.actionThemDong(NV_B, "ca_dem_hang", dem(mo.id, 6))).toMatchObject({
      ok: false,
      ma: "khong_quyen",
    });
  });

  it("đã giao ca cho người khác (quá 15 phút) → khoá cả phiếu và số đếm", async () => {
    const mo = await moCaXongTam("dev-nv");
    const giao = chacChan(await A.actionTaoPhieu(NV_A, { loai: "giao_ca", checklist: await checklistDu("giao_ca") }));
    chacChan(await A.actionGiaoCa(NV_A, giao.id));
    chacChan(await A.actionNhanCa(NV_B, giao.id));
    vi.setSystemTime(new Date(BAT_DAU.getTime() + MOT_TIENG));
    expect(await A.actionLuuNhapPhieu(NV_A, mo.id, { ghi_chu: "x" })).toMatchObject({ ok: false, ma: "qua_15_phut" });
    expect(await A.actionLuuTien(NV_A, mo.id, { quy_dau: 1 })).toMatchObject({ ok: false, ma: "qua_15_phut" });
    expect(await A.actionThemDong(NV_A, "ca_dem_hang", dem(mo.id, 6))).toMatchObject({
      ok: false,
      ma: "khong_quyen",
    });
  });
});

describe("Server: Tồn hàng (nhập kho, đếm kệ) sau khi xác nhận quá 15 phút", () => {
  beforeEach(() => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(BAT_DAU);
    datLaiKhoCaTam();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  const nhapKho = (so_luong: number) => ({
    chieu: "nhap_kho" as const,
    san_pham_id: "LOPOE-CF",
    so_luong,
    ghi_chu: null,
  });
  const demKe = (so_luong: number) => ({ phieu_id: null, che_do: "ke" as const, san_pham_id: "LOPOE-CF", so_luong });

  it("còn trong ca: sửa tại chỗ hết hạn nhưng Nhập lần mới vẫn được (nhập kho và đếm kệ)", async () => {
    await moCaXongTam("dev-nv");
    const nk = chacChan(await A.actionThemDong(NV_A, "ca_xuat_nhap_kho", nhapKho(10)));
    const dk = chacChan(await A.actionThemDong(NV_A, "ca_dem_hang", demKe(4)));
    vi.setSystemTime(new Date(BAT_DAU.getTime() + MOT_TIENG));

    expect(await A.actionSuaDong(NV_A, "ca_xuat_nhap_kho", nk.id, { so_luong: 12 })).toMatchObject({
      ok: false,
      ma: "qua_15_phut",
    });
    const nk2 = chacChan(await A.actionNhapLanMoi(NV_A, "ca_xuat_nhap_kho", nk.id, nhapKho(12)));
    expect(nk2.thay_cho).toBe(nk.id);
    const dk2 = chacChan(await A.actionNhapLanMoi(NV_A, "ca_dem_hang", dk.id, demKe(5)));
    expect(dk2.thay_cho).toBe(dk.id);
    // Nhập lần mới xong vẫn sửa tại chỗ được trong 15 phút
    expect(chacChan(await A.actionSuaDong(NV_A, "ca_xuat_nhap_kho", nk2.id, { so_luong: 11 })).so_luong).toBe(11);
  });

  it("đã giao ca cho người khác → người cũ hết quyền, người nhận ca được ghi", async () => {
    await moCaXongTam("dev-nv");
    const nk = chacChan(await A.actionThemDong(NV_A, "ca_xuat_nhap_kho", nhapKho(10)));
    const giao = chacChan(await A.actionTaoPhieu(NV_A, { loai: "giao_ca", checklist: await checklistDu("giao_ca") }));
    chacChan(await A.actionGiaoCa(NV_A, giao.id));
    chacChan(await A.actionNhanCa(NV_B, giao.id));
    vi.setSystemTime(new Date(BAT_DAU.getTime() + MOT_TIENG));
    expect(await A.actionNhapLanMoi(NV_A, "ca_xuat_nhap_kho", nk.id, nhapKho(12))).toMatchObject({
      ok: false,
      ma: "khong_quyen",
    });
    chacChan(await A.actionThemDong(NV_B, "ca_xuat_nhap_kho", nhapKho(2)));
  });
});
