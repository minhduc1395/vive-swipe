import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as A from "@/app/nhan-vien/ca/actions";
import { datLaiKhoCaTam, datTaiKhoanThuTam } from "@/lib/ca/kho-ca";
import {
  cauPhatSinh,
  daDemTrongNgay,
  demCuaNguoiKhacTrongCa,
  dsDem,
  lanDemTrongNgay,
  maCanDem,
  raKeVuotKho,
  tienDoDem,
  tonCua,
  tonHang,
  type DuLieuTon,
} from "@/lib/ca/ton-hang";
import type { CaDemHang, CaHangLoi, CaXuatNhapKho, CheDoDem, ChieuXuatNhap, LoaiHangLoi } from "@/lib/ca/types";
import { moCaXongTam } from "./ca-tro-giup";

// ===================== Hàm thuần =====================

let id = 0;
const gio = (phut: number) => new Date(Date.UTC(2026, 11, 11, 2, phut)).toISOString();

function dem(sp: string, che_do: CheDoDem, so: number, phut: number, sua: Partial<CaDemHang> = {}): CaDemHang {
  id += 1;
  return {
    id,
    ngay: "2026-12-11",
    phieu_id: null,
    che_do,
    san_pham_id: sp,
    so_luong: so,
    nguoi: "a",
    luc: gio(phut),
    sua_luc: null,
    thay_cho: null,
    ...sua,
  };
}
function xn(sp: string, chieu: ChieuXuatNhap, so: number, phut: number, sua: Partial<CaXuatNhapKho> = {}): CaXuatNhapKho {
  id += 1;
  return {
    id,
    ngay: "2026-12-11",
    chieu,
    san_pham_id: sp,
    so_luong: so,
    ghi_chu: null,
    nguoi: "a",
    luc: gio(phut),
    sua_luc: null,
    thay_cho: null,
    ...sua,
  };
}
function loi(sp: string, loai: LoaiHangLoi, so: number, phut: number, sua: Partial<CaHangLoi> = {}): CaHangLoi {
  id += 1;
  return {
    id,
    ngay: "2026-12-11",
    san_pham_id: sp,
    so_luong: so,
    loai,
    anh_path: null,
    so_hoa_don: null,
    ghi_chu: null,
    nguoi: "a",
    luc: gio(phut),
    sua_luc: null,
    thay_cho: null,
    ...sua,
  };
}
const du = (p: Partial<DuLieuTon>): DuLieuTon => ({ dem: [], xuatNhap: [], loi: [], ...p });

describe("#207 · tonHang (hàm thuần)", () => {
  it("Quầy: đếm → ra kệ → lỗi → đếm lại (phát sinh trước lần đếm mới bị bỏ)", () => {
    const d = du({
      dem: [dem("X", "ke", 5, 0)],
      xuatNhap: [xn("X", "ra_ke", 2, 10)],
      loi: [loi("X", "hong_tai_quay", 1, 20), loi("X", "tester", 1, 21), loi("X", "khach_tra", 3, 22)],
    });
    let t = tonCua(tonHang(d), "X");
    expect(t).toMatchObject({ quay: 5, chuaDem: false, psQuay: { raKe: 2, loi: 2 } });
    expect(cauPhatSinh(t, "quay")).toBe("+2 ra kệ · −2 lỗi");

    const lai = du({ ...d, dem: [...d.dem, dem("X", "ke", 4, 30)] });
    t = tonCua(tonHang(lai), "X");
    expect(t.quay).toBe(4);
    expect(t.demQuay).toMatchObject({ so: 4 });
    expect(cauPhatSinh(t, "quay")).toBe("");

    const sau = du({ ...lai, xuatNhap: [...lai.xuatNhap, xn("X", "ra_ke", 1, 40)] });
    expect(tonCua(tonHang(sau), "X").quay).toBe(5);
  });

  it("Kho: kiểm kê + nhận hàng − ra kệ − trả nhãn − lỗi NSX; Tổng = Quầy + Kho", () => {
    const d = du({
      dem: [dem("Y", "kho", 10, 0), dem("Y", "ke", 3, 1)],
      xuatNhap: [xn("Y", "nhap_kho", 5, 5), xn("Y", "ra_ke", 2, 6), xn("Y", "tra_nhan", 1, 7)],
      loi: [loi("Y", "loi_nsx", 1, 8), loi("Y", "hong_tai_quay", 1, 9)],
    });
    const t = tonCua(tonHang(d), "Y");
    expect(t.kho).toBe(10 + 5 - 2 - 1 - 1);
    expect(t.quay).toBe(3 + 2 - 1);
    expect(t.tong).toBe(t.quay + t.kho);
    expect(cauPhatSinh(t, "kho")).toBe("+5 nhận · −2 ra kệ · −1 trả nhãn · −1 lỗi");
  });

  it("kiểm kê (`kiem_ke`) cũng là lần đếm Kho; lần mới nhất thắng", () => {
    const d = du({
      dem: [dem("Z", "kho", 10, 0), dem("Z", "kiem_ke", 7, 5)],
      xuatNhap: [xn("Z", "nhap_kho", 4, 3), xn("Z", "nhap_kho", 2, 6)],
    });
    expect(tonCua(tonHang(d), "Z").kho).toBe(9);
  });

  it("thay_cho: dòng mới nhất được tính, giữ mốc giờ của lần đếm gốc", () => {
    const goc = dem("X", "ke", 5, 0);
    const raKe = xn("X", "ra_ke", 2, 10);
    const raKeSua = xn("X", "ra_ke", 3, 15, { thay_cho: raKe.id });
    // Đếm nhầm lúc 0', 20' nhập lần mới thành 7: ra kệ (sau 0') vẫn được cộng
    const demSua = dem("X", "ke", 7, 20, { thay_cho: goc.id });
    const t = tonCua(tonHang(du({ dem: [goc, demSua], xuatNhap: [raKe, raKeSua] })), "X");
    expect(t.demQuay).toMatchObject({ so: 7, luc: goc.luc, lucGhi: demSua.luc });
    expect(t.quay).toBe(7 + 3);
  });

  it("bỏ dữ liệu tài khoản thử, trừ khi bật xem", () => {
    const d = du({
      dem: [dem("X", "ke", 5, 0), dem("X", "ke", 50, 5, { nguoi: "thu" })],
      xuatNhap: [xn("X", "ra_ke", 9, 6, { nguoi: "thu" })],
    });
    const idThu = new Set(["thu"]);
    expect(tonCua(tonHang(d, { idThu }), "X").quay).toBe(5);
    expect(tonCua(tonHang(d, { idThu, kemThu: true }), "X").quay).toBe(59);
  });

  it("mã chưa từng đếm: tính từ 0 + phát sinh, gắn Chưa đếm", () => {
    const ton = tonHang(du({ xuatNhap: [xn("M", "ra_ke", 2, 0)] }));
    expect(tonCua(ton, "M")).toMatchObject({ quay: 2, kho: -2, tong: 0, chuaDem: true });
    expect(tonCua(ton, "KHONG-CO")).toMatchObject({ quay: 0, kho: 0, chuaDem: true, capNhat: null });
    expect(raKeVuotKho(2, 0)).toBe(true);
    expect(raKeVuotKho(2, 2)).toBe(false);
  });

  it("danh sách đếm, tiến độ, đã đếm hôm nay", () => {
    const ton = tonHang(
      du({
        dem: [dem("A", "ke", 1, 0, { phieu_id: "p1" }), dem("B", "ke", 0, 1), dem("K", "kho", 3, 2)],
        xuatNhap: [xn("C", "ra_ke", 1, 3)],
      }),
    );
    expect(maCanDem(ton, "quay").sort()).toEqual(["A", "B", "C"]); // C có số ở quầy nhờ ra kệ
    expect(maCanDem(ton, "kho").sort()).toEqual(["C", "K"]);
    expect(dsDem(ton, "quay", ["N", "A"]).sort()).toEqual(["A", "B", "C", "N"]);
    expect(tienDoDem(ton, "quay", { phieuId: "p1" })).toMatchObject({ xong: 1, tong: 3 });
    expect(tienDoDem(ton, "quay", { daXacNhan: new Set(["B", "C"]), them: ["N"] })).toMatchObject({
      xong: 2,
      tong: 4,
    });
    expect(daDemTrongNgay(tonCua(ton, "A"), "2026-12-11")).toBe(true);
    expect(daDemTrongNgay(tonCua(ton, "A"), "2026-12-12")).toBe(false);
    expect(daDemTrongNgay(tonCua(ton, "C"), "2026-12-11")).toBe(false);
  });

  it("Xem đếm quầy: mã đếm trong ngày, theo giờ đếm, lấy lần mới nhất", () => {
    const ton = tonHang(
      du({
        dem: [
          dem("B", "ke", 2, 5, { nguoi: "b" }),
          dem("A", "ke", 1, 3),
          dem("A", "ke", 4, 9),
          dem("K", "kho", 3, 1),
          dem("C", "ke", 7, 0, { ngay: "2026-12-10", luc: new Date(Date.UTC(2026, 11, 10, 2)).toISOString() }),
        ],
      }),
    );
    const ds = lanDemTrongNgay(ton, "quay", "2026-12-11");
    expect(ds.map((d) => [d.id, d.lan.so, d.lan.nguoi])).toEqual([
      ["B", 2, "b"],
      ["A", 4, "a"],
    ]);
    expect(lanDemTrongNgay(ton, "quay", "2026-12-12")).toEqual([]);
    expect(lanDemTrongNgay(ton, "kho", "2026-12-11").map((d) => d.id)).toEqual(["K"]);
  });
});

describe("Đếm quầy: chỉ người đã nhập, trong ca của họ, mới sửa (BOD 12/12)", () => {
  const lan = { so: 3, luc: gio(10), lucGhi: gio(10), nguoi: "a", ngay: "2026-12-11", phieuId: null };
  it("khoá lần đếm người khác nhập trong ca hiện tại", () => {
    expect(demCuaNguoiKhacTrongCa(lan, "b", gio(5))).toBe(true);
    expect(demCuaNguoiKhacTrongCa(lan, "a", gio(5))).toBe(false); // chính người nhập
    expect(demCuaNguoiKhacTrongCa(lan, "b", gio(20))).toBe(false); // nhập ở ca trước
    expect(demCuaNguoiKhacTrongCa(lan, "b", gio(5), true)).toBe(false); // quản trị
    expect(demCuaNguoiKhacTrongCa(null, "b", gio(5))).toBe(false);
    expect(demCuaNguoiKhacTrongCa(lan, "b", null)).toBe(false);
  });
});

// ===================== Server Actions =====================

const NV_A = "thu:nhan_vien"; // dev-nv
const NV_B = "thu:kho"; // dev-kho
const QT = "thu:quan_tri"; // dev
const SP1 = "LOPOE-CF";
const SP2 = "LOPOE-AMP";
const BAT_DAU = new Date("2026-12-11T02:00:00.000Z");

function chacChan<T>(kq: A.KetQuaCa<T>): T {
  if (!kq.ok) throw new Error(`Mong ok, nhận ${kq.ma}: ${kq.loi}`);
  return kq.data;
}

async function checklistDu(token: string) {
  const muc = chacChan(await A.actionMucChecklist(token, "giao_ca"));
  return Object.fromEntries(
    muc
      .filter((m) => m.bat_buoc)
      .map((m) => [String(m.id), m.kieu === "ghi_chu" ? "ok" : m.kieu === "so" ? 1 : true]),
  );
}

describe("#207 · Server Actions Tồn hàng", () => {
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
  const sau = (phut: number) => vi.setSystemTime(new Date(Date.now() + phut * 60_000));
  const ton = async (token: string) => {
    const d = chacChan(await A.actionTonHang(token));
    return { ...d, sp: (sp: string) => d.ton.find((t) => t.san_pham_id === sp) };
  };

  it("mọi staff xem được; chỉ người đang trong ca sửa (server từ chối người khác, quản trị luôn được)", async () => {
    expect(await A.actionTonHang(null)).toMatchObject({ ok: false, ma: "chua_dang_nhap" });
    const dong = { phieu_id: null, che_do: "ke" as const, san_pham_id: SP1, so_luong: 3 };
    // Chưa ai trong ca: nhân viên không ghi được, quản trị được
    expect((await ton(NV_A)).quyen).toMatchObject({ duoc: false, lyDo: "Chỉ người đang trong ca được sửa" });
    expect(await A.actionThemDong(NV_A, "ca_dem_hang", dong)).toMatchObject({ ok: false, ma: "khong_quyen" });
    chacChan(await A.actionThemDong(QT, "ca_dem_hang", dong));

    await moCaXongTam("dev-nv");
    expect((await ton(NV_A)).quyen.duoc).toBe(true);
    const b = await ton(NV_B);
    expect(b.quyen.duoc).toBe(false);
    expect(b.dangTrongCa.id).toBe("dev-nv");
    expect(b.tenNguoi["dev-nv"]).toBe("Quầy VIVE (thử)");
    expect(b.sp(SP1)).toMatchObject({ quay: 3, kho: 0, tong: 3 });
    for (const [bang, vao] of [
      ["ca_dem_hang", dong],
      ["ca_xuat_nhap_kho", { chieu: "nhap_kho", san_pham_id: SP1, so_luong: 1, ghi_chu: null }],
      ["ca_hang_loi", { san_pham_id: SP1, so_luong: 1, loai: "khach_tra", anh_path: null, so_hoa_don: null, ghi_chu: null }],
    ] as const)
      expect(await A.actionThemDong(NV_B, bang, vao as never)).toMatchObject({ ok: false, ma: "khong_quyen" });

    const d = chacChan(await A.actionThemDong(NV_A, "ca_dem_hang", dong));
    // Người ghi dòng rời ca: không sửa / nhập lần mới được nữa
    datLaiKhoCaTam();
    expect(await A.actionThemDong(NV_A, "ca_dem_hang", dong)).toMatchObject({ ok: false, ma: "khong_quyen" });
    expect(d.nguoi).toBe("dev-nv");
  });

  it("BOD 12/12: không đếm đè mã người khác đã đếm trong ca; quản trị vẫn sửa", async () => {
    const dem = (sp: string, so: number, che_do: "ke" | "kho" = "ke") =>
      ({ phieu_id: null, che_do, san_pham_id: sp, so_luong: so }) as const;
    // Quản trị đếm SP2 trước khi mở ca (ca trước): người trong ca vẫn đếm lại được
    chacChan(await A.actionThemDong(QT, "ca_dem_hang", dem(SP2, 1)));
    sau(1);
    const mo = await moCaXongTam("dev-nv");
    expect((await ton(NV_A)).batDauCa).toBe(mo.hoan_tat_luc);
    sau(1);
    chacChan(await A.actionThemDong(QT, "ca_dem_hang", dem(SP1, 5)));
    sau(1);
    expect(await A.actionThemDong(NV_A, "ca_dem_hang", dem(SP1, 4))).toMatchObject({
      ok: false,
      ma: "khong_quyen",
      loi: expect.stringMatching(/người khác đã đếm/),
    });
    chacChan(await A.actionThemDong(NV_A, "ca_dem_hang", dem(SP2, 2)));
    chacChan(await A.actionThemDong(NV_A, "ca_dem_hang", dem(SP1, 7, "kho"))); // Kiểm kê kho giữ như cũ
    sau(1);
    chacChan(await A.actionThemDong(NV_A, "ca_dem_hang", dem(SP2, 3))); // sửa lần đếm của chính mình
    sau(1);
    chacChan(await A.actionThemDong(QT, "ca_dem_hang", dem(SP2, 6))); // quản trị luôn sửa được
    const t = await ton(NV_A);
    expect(t.sp(SP1)).toMatchObject({ quay: 5, kho: 7 });
    expect(t.sp(SP2)?.quay).toBe(6);
  });

  it("đếm ở bước 02 phiếu Mở ca nháp (chưa ai trong ca): chỉ người lập phiếu", async () => {
    const p = chacChan(await A.actionTaoPhieu(NV_A, { loai: "mo_ca" }));
    const dong = { phieu_id: p.id, che_do: "ke" as const, san_pham_id: SP1, so_luong: 2 };
    chacChan(await A.actionThemDong(NV_A, "ca_dem_hang", dong));
    expect(await A.actionThemDong(NV_B, "ca_dem_hang", dong)).toMatchObject({ ok: false, ma: "khong_quyen" });
    expect(
      await A.actionThemDong(NV_A, "ca_dem_hang", { ...dong, phieu_id: null }),
    ).toMatchObject({ ok: false, ma: "khong_quyen" });
  });

  it("Lấy ra kệ > Kho: bắt ghi chú; Lấy ra kệ 2 → Quầy +2, Kho −2", async () => {
    await moCaXongTam("dev-nv");
    chacChan(await A.actionThemDong(NV_A, "ca_dem_hang", { phieu_id: null, che_do: "ke", san_pham_id: SP1, so_luong: 1 }));
    chacChan(await A.actionThemDong(NV_A, "ca_dem_hang", { phieu_id: null, che_do: "kho", san_pham_id: SP1, so_luong: 5 }));
    sau(1);
    expect(
      await A.actionThemDong(NV_A, "ca_xuat_nhap_kho", { chieu: "ra_ke", san_pham_id: SP1, so_luong: 6, ghi_chu: null }),
    ).toMatchObject({ ok: false, ma: "khong_hop_le", loi: expect.stringMatching(/ghi chú/) });
    chacChan(
      await A.actionThemDong(NV_A, "ca_xuat_nhap_kho", { chieu: "ra_ke", san_pham_id: SP1, so_luong: 2, ghi_chu: null }),
    );
    expect((await ton(NV_B)).sp(SP1)).toMatchObject({ quay: 3, kho: 3, tong: 6 });
    // Vượt Kho nhưng có ghi chú: lưu được, Kho âm hiện đúng
    chacChan(
      await A.actionThemDong(NV_A, "ca_xuat_nhap_kho", { chieu: "ra_ke", san_pham_id: SP1, so_luong: 4, ghi_chu: "Kho đếm thiếu" }),
    );
    expect((await ton(NV_A)).sp(SP1)).toMatchObject({ quay: 7, kho: -1 });
  });

  it("ca giữa: A mở ca đếm 2 mã → ra kệ → giao ca cho B → B thấy số đã cộng, đếm lại 1 dòng; A chỉ xem", async () => {
    const mo = chacChan(await A.actionTaoPhieu(NV_A, { loai: "mo_ca" }));
    chacChan(await A.actionThemDong(NV_A, "ca_dem_hang", { phieu_id: mo.id, che_do: "ke", san_pham_id: SP1, so_luong: 4 }));
    chacChan(await A.actionThemDong(NV_A, "ca_dem_hang", { phieu_id: mo.id, che_do: "ke", san_pham_id: SP2, so_luong: 2 }));
    // Hoàn tất mở ca (kho tạm: đặt thẳng trạng thái)
    const { layKhoCa } = await import("@/lib/ca/kho-ca");
    await layKhoCa().capNhatPhieu(mo.id, { trang_thai: "xong", hoan_tat_luc: new Date().toISOString() }, "nhap");
    sau(5);
    chacChan(
      await A.actionThemDong(NV_A, "ca_xuat_nhap_kho", { chieu: "ra_ke", san_pham_id: SP1, so_luong: 1, ghi_chu: "Kho chưa kiểm kê" }),
    );
    const g = chacChan(await A.actionTaoPhieu(NV_A, { loai: "giao_ca", checklist: await checklistDu(NV_A) }));
    chacChan(await A.actionGiaoCa(NV_A, g.id));
    chacChan(await A.actionNhanCa(NV_B, g.id));

    const b = await ton(NV_B);
    expect(b.quyen.duoc).toBe(true);
    expect(b.sp(SP1)).toMatchObject({ quay: 5, psQuay: { raKe: 1, loi: 0 } });
    expect(b.sp(SP1)?.demQuay).toMatchObject({ so: 4, nguoi: "dev-nv", phieuId: mo.id });
    expect(b.sp(SP2)?.quay).toBe(2);

    // BOD 13/12: phiếu giao ca không đếm sản phẩm. B (đang trong ca) đếm lại 1 dòng ở Đếm quầy riêng
    sau(5);
    const g2 = chacChan(await A.actionTaoPhieu(NV_B, { loai: "giao_ca" }));
    expect(
      await A.actionThemDong(NV_B, "ca_dem_hang", { phieu_id: g2.id, che_do: "ke", san_pham_id: SP1, so_luong: 4 }),
    ).toMatchObject({ ok: false, ma: "khong_hop_le", loi: expect.stringMatching(/Giao ca không cần đếm/) });
    expect((await ton(NV_A)).sp(SP1)?.demQuay).toMatchObject({ nguoi: "dev-nv", phieuId: mo.id });
    chacChan(await A.actionThemDong(NV_B, "ca_dem_hang", { phieu_id: null, che_do: "ke", san_pham_id: SP1, so_luong: 4 }));
    const sauDem = await ton(NV_A);
    expect(sauDem.sp(SP1)).toMatchObject({ quay: 4, psQuay: { raKe: 0, loi: 0 } });
    expect(sauDem.sp(SP1)?.demQuay).toMatchObject({ nguoi: "dev-kho", phieuId: null });
    // A không còn trong ca: xem được, không sửa được
    expect(sauDem.quyen.duoc).toBe(false);
    expect(
      await A.actionThemDong(NV_A, "ca_dem_hang", { phieu_id: null, che_do: "ke", san_pham_id: SP2, so_luong: 1 }),
    ).toMatchObject({ ok: false, ma: "khong_quyen" });
  });

  it("dữ liệu tài khoản thử: nhân viên thật không tính; quản trị bật xem thì tính", async () => {
    datTaiKhoanThuTam(["dev-kho"]);
    await moCaXongTam("dev-kho");
    chacChan(await A.actionThemDong(NV_B, "ca_dem_hang", { phieu_id: null, che_do: "ke", san_pham_id: SP1, so_luong: 9 }));
    chacChan(await A.actionThemDong(QT, "ca_dem_hang", { phieu_id: null, che_do: "ke", san_pham_id: SP2, so_luong: 1 }));
    const a = await ton(NV_A);
    expect(a.sp(SP1)).toBeUndefined();
    expect(a.coDuLieuThu).toBe(false);
    const thu = await ton(NV_B);
    expect(thu.sp(SP1)?.quay).toBe(9); // tài khoản thử tính trong thế giới thử
    expect(thu.quyen.duoc).toBe(true);
    const qt = await ton(QT);
    expect(qt.sp(SP1)).toBeUndefined();
    expect(qt.coDuLieuThu).toBe(true);
    const kem = chacChan(await A.actionTonHang(QT, true));
    expect(kem.kemThu).toBe(true);
    expect(kem.ton.find((t) => t.san_pham_id === SP1)?.quay).toBe(9);
    // Nhân viên không bật được
    expect(chacChan(await A.actionTonHang(NV_A, true)).kemThu).toBe(false);
  });
});
