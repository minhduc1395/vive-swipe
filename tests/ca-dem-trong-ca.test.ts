import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as A from "@/app/nhan-vien/ca/actions";
import { datLaiKhoCaTam, layKhoCa } from "@/lib/ca/kho-ca";
import { conDemTrongCa } from "@/lib/ca/hien-thi";
import type { CaPhieu } from "@/lib/ca/types";
import { moCaXongTam } from "./ca-tro-giup";

/** BOD 17/12: còn trong ca thì vẫn sửa số đếm trong phiếu Mở ca của mình dù đã quá 15 phút. */
const NV_A = "thu:nhan_vien"; // dev-nv
const NV_B = "thu:kho"; // dev-kho
const BAT_DAU = new Date("2026-12-17T03:00:00.000Z"); // 10:00 giờ VN

const phieuMo = (sua: Partial<CaPhieu> = {}): CaPhieu => ({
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
const TRONG_CA_A = { id: "a", daKetCa: false };
const SAU_1_TIENG = "2026-12-17T04:00:00.000Z"; // 11:00 VN
const SAU_22H = "2026-12-17T15:30:00.000Z"; // 22:30 VN

describe("conDemTrongCa", () => {
  it("phiếu khoá 15 phút nhưng người lập còn trong ca → vẫn đếm", () => {
    expect(conDemTrongCa(phieuMo(), "a", TRONG_CA_A, SAU_1_TIENG)).toBe(true);
  });
  it("đã giao ca cho người khác / đã kết ca / quá 22:00 → khoá", () => {
    expect(conDemTrongCa(phieuMo(), "a", { id: "b", daKetCa: false }, SAU_1_TIENG)).toBe(false);
    expect(conDemTrongCa(phieuMo(), "a", { id: null, daKetCa: true }, SAU_1_TIENG)).toBe(false);
    vi.stubEnv("NEXT_PUBLIC_CA_TAT_TU_DONG", "");
    expect(conDemTrongCa(phieuMo(), "a", TRONG_CA_A, SAU_22H)).toBe(false);
    vi.unstubAllEnvs();
  });
  it("phiếu người khác, phiếu huỷ, giao ca → không", () => {
    expect(conDemTrongCa(phieuMo(), "b", { id: "b", daKetCa: false }, SAU_1_TIENG)).toBe(false);
    expect(conDemTrongCa(phieuMo({ trang_thai: "huy" }), "a", TRONG_CA_A, SAU_1_TIENG)).toBe(false);
    expect(conDemTrongCa(phieuMo({ loai: "giao_ca" }), "a", TRONG_CA_A, SAU_1_TIENG)).toBe(false);
  });
  it("phiếu còn trong 15 phút → đếm được như cũ", () => {
    expect(conDemTrongCa(phieuMo(), "a", { id: null, daKetCa: false }, "2026-12-17T03:10:00.000Z")).toBe(true);
  });
});

describe("Server: đếm vào phiếu Mở ca đã khoá", () => {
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

  const dong = (phieu_id: string, so_luong: number) => ({
    phieu_id,
    che_do: "ke" as const,
    san_pham_id: "LOPOE-CF",
    so_luong,
  });

  it("người lập còn trong ca: quá 15 phút vẫn thêm lần đếm mới, số cũ giữ lại", async () => {
    const mo = await moCaXongTam("dev-nv");
    const d1 = await A.actionThemDong(NV_A, "ca_dem_hang", dong(mo.id, 5));
    expect(d1.ok).toBe(true);
    vi.setSystemTime(new Date(BAT_DAU.getTime() + 60 * 60 * 1000)); // 1 tiếng sau
    const d2 = await A.actionThemDong(NV_A, "ca_dem_hang", dong(mo.id, 6));
    expect(d2).toMatchObject({ ok: true });
    const rows = (await layKhoCa().layDong("ca_dem_hang", d1.ok ? d1.data.id : 0))!;
    expect(rows.so_luong).toBe(5);
  });

  it("người khác không đếm vào phiếu Mở ca đã khoá của người lập", async () => {
    const mo = await moCaXongTam("dev-nv");
    vi.setSystemTime(new Date(BAT_DAU.getTime() + 60 * 60 * 1000));
    expect(await A.actionThemDong(NV_B, "ca_dem_hang", dong(mo.id, 6))).toMatchObject({
      ok: false,
      ma: "khong_quyen",
    });
  });
});
