import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as A from "@/app/nhan-vien/ca/actions";
import { datLaiKhoCaTam, datTaiKhoanThuTam, layKhoCa } from "@/lib/ca/kho-ca";
import { chipCuaPhieu, nguoiDangTrongCa, phieuDaHuy, phieuHienHanh } from "@/lib/ca/hien-thi";
import { CANH_BAO_CHUA_CO_LICH, quyenNhanCa, quyenTheoCa, type NguoiCa } from "@/lib/ca/quyen";
import {
  dongDeTinh,
  laPhieuThu,
  locDongChoNguoiXem,
  locPhieuChoNguoiXem,
  phieuCungTheGioi,
} from "@/lib/ca/tai-khoan-thu";
import {
  congNgay,
  docBangLichDan,
  docNgayDan,
  khopTenNhanVien,
  laNgayHopLe,
  lichTuBangDan,
  ngayTrongTuan,
  oLich,
  thuHaiCuaTuan,
} from "@/lib/ca/lich-truc";
import type { CaLichTruc, CaPhieu, LoaiPhieu, TrangThaiPhieu } from "@/lib/ca/types";
import { moCaXongTam } from "./ca-tro-giup";

const NV_A = "thu:nhan_vien"; // dev-nv
const NV_B = "thu:kho"; // dev-kho
const QT = "thu:quan_tri"; // dev
const NGAY = "2026-12-11";
const BAT_DAU = new Date("2026-12-11T02:00:00.000Z"); // 09:00 giờ VN

function chacChan<T>(kq: A.KetQuaCa<T>): T {
  if (!kq.ok) throw new Error(`Mong ok, nhận ${kq.ma}: ${kq.loi}`);
  return kq.data;
}

let dem = 0;
function phieu(loai: LoaiPhieu, trang_thai: TrangThaiPhieu, sua: Partial<CaPhieu> = {}): CaPhieu {
  dem += 1;
  const luc = `2026-12-11T03:${String(dem).padStart(2, "0")}:00.000Z`;
  return {
    id: `p${dem}`,
    ngay: NGAY,
    loai,
    trang_thai,
    nguoi_lap: "a",
    nguoi_nhan: null,
    bat_dau_luc: luc,
    hoan_tat_luc: trang_thai === "nhap" ? null : luc,
    nhan_luc: sua.nguoi_nhan ? luc : null,
    checklist: {},
    vat_tu: {},
    ghi_chu: null,
    ly_do_lech: null,
    anh: [],
    thay_cho: null,
    huy_boi: null,
    ly_do_huy: null,
    tao_luc: luc,
    ...sua,
  };
}
const lich = (vai: CaLichTruc["vai"], id: string): CaLichTruc => ({
  ngay: NGAY,
  vai,
  nhan_vien_id: id,
  ghi_chu: null,
});
const nguoi = (id: string, sua: Partial<NguoiCa> = {}): NguoiCa => ({
  id,
  laQuanTri: false,
  laThu: false,
  ...sua,
});

describe("#206 · người đang trong ca", () => {
  it("chưa mở ca / mở ca còn nháp / phiếu huỷ: Không có", () => {
    expect(nguoiDangTrongCa([])).toEqual({ id: null, daKetCa: false });
    expect(nguoiDangTrongCa([phieu("mo_ca", "nhap")])).toEqual({ id: null, daKetCa: false });
    expect(nguoiDangTrongCa([phieu("mo_ca", "huy")])).toEqual({ id: null, daKetCa: false });
  });

  it("mở ca xong → người lập; giao ca được nhận (xong / báo lệch) → người nhận; chờ nhận chưa đổi", () => {
    const mo = phieu("mo_ca", "xong", { nguoi_lap: "a" });
    expect(nguoiDangTrongCa([mo])).toEqual({ id: "a", daKetCa: false });
    const cho = phieu("giao_ca", "cho_nhan", { nguoi_lap: "a" });
    expect(nguoiDangTrongCa([mo, cho]).id).toBe("a");
    const g1 = phieu("giao_ca", "xong", { nguoi_lap: "a", nguoi_nhan: "b" });
    expect(nguoiDangTrongCa([mo, g1]).id).toBe("b");
    const g2 = phieu("giao_ca", "bao_lech", { nguoi_lap: "b", nguoi_nhan: "c" });
    expect(nguoiDangTrongCa([g2, mo, g1]).id).toBe("c");
  });

  it("kết ca xong → Không có (đã kết ca); kết ca nháp hoặc huỷ thì chưa", () => {
    const mo = phieu("mo_ca", "xong", { nguoi_lap: "a" });
    expect(nguoiDangTrongCa([mo, phieu("ket_ca", "nhap")]).id).toBe("a");
    expect(nguoiDangTrongCa([mo, phieu("ket_ca", "huy")]).id).toBe("a");
    expect(nguoiDangTrongCa([mo, phieu("ket_ca", "xong")])).toEqual({ id: null, daKetCa: true });
  });

  it("phiếu huỷ: chip Đã huỷ, không tính là phiếu hiện hành", () => {
    const huy = phieu("mo_ca", "huy");
    const nhap = phieu("mo_ca", "nhap");
    expect(chipCuaPhieu(huy)).toBe("huy");
    expect(phieuHienHanh([huy, nhap], "mo_ca")).toEqual([nhap]);
    expect(phieuHienHanh([huy], "mo_ca")).toEqual([]);
    expect(phieuDaHuy([huy, nhap], "mo_ca")).toEqual([huy]);
  });
});

describe("#206 · quyenTheoCa", () => {
  const ten = { a: "An", b: "Bình", c: "Chi" };
  const mo = () => phieu("mo_ca", "xong", { nguoi_lap: "a" });

  it("mở ca có lịch: chỉ người trong lịch hoặc quản trị", () => {
    const bc = { lich: [lich("mo_ca", "a"), lich("mo_ca", "c")], phieu: [], ten };
    expect(quyenTheoCa("mo_ca", nguoi("a"), bc)).toMatchObject({ duoc: true, canhBao: null });
    expect(quyenTheoCa("mo_ca", nguoi("c"), bc).duoc).toBe(true);
    expect(quyenTheoCa("mo_ca", nguoi("b"), bc)).toMatchObject({
      duoc: false,
      lyDo: "Ca này do An, Chi phụ trách",
      phuTrach: ["a", "c"],
    });
    expect(quyenTheoCa("mo_ca", nguoi("q", { laQuanTri: true }), bc).duoc).toBe(true);
  });

  it("mở ca không có lịch: mọi nhân viên thật, kèm cảnh báo vàng", () => {
    const bc = { lich: [lich("ket_ca", "a")], phieu: [], ten };
    expect(quyenTheoCa("mo_ca", nguoi("b"), bc)).toMatchObject({
      duoc: true,
      canhBao: CANH_BAO_CHUA_CO_LICH,
    });
  });

  it("giao ca: chỉ người đang trong ca hoặc quản trị", () => {
    const bc = { lich: [], phieu: [mo()], ten };
    expect(quyenTheoCa("giao_ca", nguoi("a"), bc).duoc).toBe(true);
    expect(quyenTheoCa("giao_ca", nguoi("b"), bc)).toMatchObject({
      duoc: false,
      lyDo: "Ca này do An phụ trách",
    });
    expect(quyenTheoCa("giao_ca", nguoi("q", { laQuanTri: true }), bc).duoc).toBe(true);
    expect(quyenTheoCa("giao_ca", nguoi("a"), { lich: [], phieu: [], ten })).toMatchObject({
      duoc: false,
      lyDo: "Chưa mở ca, chưa giao ca được",
    });
    const daKet = [mo(), phieu("ket_ca", "xong")];
    expect(quyenTheoCa("giao_ca", nguoi("a"), { lich: [], phieu: daKet, ten }).lyDo).toBe(
      "Đã kết ca, không giao ca nữa",
    );
  });

  it("kết ca có lịch: người trong lịch hoặc quản trị (dù không đang trong ca)", () => {
    const bc = { lich: [lich("ket_ca", "b")], phieu: [mo()], ten };
    expect(quyenTheoCa("ket_ca", nguoi("b"), bc).duoc).toBe(true);
    expect(quyenTheoCa("ket_ca", nguoi("a"), bc)).toMatchObject({
      duoc: false,
      lyDo: "Ca này do Bình phụ trách",
    });
    expect(quyenTheoCa("ket_ca", nguoi("q", { laQuanTri: true }), bc).duoc).toBe(true);
  });

  it("kết ca không có lịch: người đang trong ca hoặc quản trị", () => {
    const bc = { lich: [], phieu: [mo()], ten };
    expect(quyenTheoCa("ket_ca", nguoi("a"), bc)).toMatchObject({
      duoc: true,
      canhBao: CANH_BAO_CHUA_CO_LICH,
    });
    expect(quyenTheoCa("ket_ca", nguoi("b"), bc).duoc).toBe(false);
    expect(quyenTheoCa("ket_ca", nguoi("q", { laQuanTri: true }), bc).duoc).toBe(true);
    expect(quyenTheoCa("ket_ca", nguoi("a"), { lich: [], phieu: [], ten }).lyDo).toBe(
      "Chưa mở ca, chưa kết ca được",
    );
  });

  it("tài khoản thử: bỏ qua lịch, theo chuỗi ca của riêng nó, không cảnh báo", () => {
    const thu = nguoi("t", { laThu: true });
    const bc = { lich: [lich("mo_ca", "a"), lich("ket_ca", "a")], phieu: [], ten };
    expect(quyenTheoCa("mo_ca", thu, bc)).toMatchObject({ duoc: true, canhBao: null });
    expect(quyenTheoCa("ket_ca", thu, bc).duoc).toBe(false);
    const daMo = { ...bc, phieu: [phieu("mo_ca", "xong", { nguoi_lap: "t" })] };
    expect(quyenTheoCa("giao_ca", thu, daMo).duoc).toBe(true);
    expect(quyenTheoCa("ket_ca", thu, daMo)).toMatchObject({ duoc: true, canhBao: null });
  });

  it("nhận ca: khác người giao; có lịch kết ca thì phải trong lịch", () => {
    const p = { nguoi_lap: "a" };
    expect(quyenNhanCa(p, nguoi("a"), { lich: [], ten })).toMatchObject({
      duoc: false,
      lyDo: "Người giao ca không tự nhận ca",
    });
    expect(quyenNhanCa(p, nguoi("b"), { lich: [], ten }).duoc).toBe(true);
    const coLich = { lich: [lich("ket_ca", "c")], ten };
    expect(quyenNhanCa(p, nguoi("b"), coLich)).toMatchObject({
      duoc: false,
      lyDo: "Ca này do Chi phụ trách",
    });
    expect(quyenNhanCa(p, nguoi("c"), coLich).duoc).toBe(true);
    expect(quyenNhanCa(p, nguoi("q", { laQuanTri: true }), coLich).duoc).toBe(true);
  });
});

describe("#206 · lọc tài khoản thử", () => {
  const idThu = new Set(["t"]);
  const that = phieu("mo_ca", "xong", { nguoi_lap: "a" });
  const thu = phieu("mo_ca", "xong", { nguoi_lap: "t" });
  const thuNhan = phieu("giao_ca", "xong", { nguoi_lap: "a", nguoi_nhan: "t" });
  const ds = [that, thu, thuNhan];

  it("phiếu thử: tài khoản thử lập hoặc nhận", () => {
    expect(ds.map((p) => laPhieuThu(p, idThu))).toEqual([false, true, true]);
  });

  it("nhân viên thật không thấy; tài khoản thử và quản trị thấy hết", () => {
    expect(locPhieuChoNguoiXem(ds, nguoi("b"), idThu)).toEqual([that]);
    expect(locPhieuChoNguoiXem(ds, nguoi("t", { laThu: true }), idThu)).toEqual(ds);
    expect(locPhieuChoNguoiXem(ds, nguoi("q", { laQuanTri: true }), idThu)).toEqual(ds);
  });

  it("thế giới: tài khoản thử tính phiếu thử, còn lại (kể cả quản trị) tính phiếu thật", () => {
    expect(phieuCungTheGioi(ds, false, idThu)).toEqual([that]);
    expect(phieuCungTheGioi(ds, true, idThu)).toEqual([thu, thuNhan]);
  });

  it("dòng nhập / bình luận: lọc theo cột nguoi; số tổng mặc định bỏ dòng thử", () => {
    const dong = [{ nguoi: "a" }, { nguoi: "t" }];
    expect(locDongChoNguoiXem(dong, nguoi("b"), idThu)).toEqual([{ nguoi: "a" }]);
    expect(locDongChoNguoiXem(dong, nguoi("q", { laQuanTri: true }), idThu)).toEqual(dong);
    expect(dongDeTinh(dong, idThu)).toEqual([{ nguoi: "a" }]);
    expect(dongDeTinh(dong, idThu, true)).toEqual(dong);
  });
});

describe("#206 · lịch trực: ngày và bảng dán", () => {
  const nv = [
    { id: "1", ten: "Nguyễn Như Ý" },
    { id: "2", ten: "Trần Lan" },
    { id: "3", ten: "Lê Lan Anh" },
  ];

  it("tuần T2 → CN", () => {
    expect(thuHaiCuaTuan("2026-12-11")).toBe("2026-12-07"); // thứ Sáu
    expect(thuHaiCuaTuan("2026-12-13")).toBe("2026-12-07"); // Chủ nhật
    expect(thuHaiCuaTuan("2026-12-14")).toBe("2026-12-14");
    expect(ngayTrongTuan("2026-12-28")).toHaveLength(7);
    expect(ngayTrongTuan("2026-12-28")[6]).toBe("2027-01-03");
    expect(congNgay("2026-12-07", -7)).toBe("2026-11-30");
    expect(laNgayHopLe("2026-02-30")).toBe(false);
    expect(laNgayHopLe("2026-12-11")).toBe(true);
  });

  it("đọc ô ngày nhiều kiểu", () => {
    expect(docNgayDan("14/12", 2026)).toBe("2026-12-14");
    expect(docNgayDan("T2 14/12/2026", 2025)).toBe("2026-12-14");
    expect(docNgayDan("2026-12-14", 2025)).toBe("2026-12-14");
    expect(docNgayDan("1/1/27", 2026)).toBe("2027-01-01");
    expect(docNgayDan("31/02", 2026)).toBeNull();
    expect(docNgayDan("Ngày", 2026)).toBeNull();
  });

  it("khớp tên không dấu; tên trùng nhiều người thì không khớp", () => {
    expect(khopTenNhanVien("nhu y", nv)?.id).toBe("1");
    expect(khopTenNhanVien("NGUYỄN NHƯ Ý", nv)?.id).toBe("1");
    expect(khopTenNhanVien("Lan Anh", nv)?.id).toBe("3");
    expect(khopTenNhanVien("Lan", nv)).toBeNull(); // Trần Lan và Lê Lan Anh
    expect(khopTenNhanVien("Hoa", nv)).toBeNull();
  });

  it("bảng dán: bỏ tiêu đề, tên lạ đánh dấu và không lưu, ngày lặp lấy dòng sau", () => {
    const vanBan = [
      "Ngày\tMở ca\tKết ca",
      "14/12\tNhư Ý\tTrần Lan, Hoa",
      "15/12\tLan Anh; nhu y\t",
      "dòng hỏng\tx\ty",
      "14/12\tTrần Lan\tNhư Ý",
    ].join("\n");
    const kq = docBangLichDan(vanBan, nv, 2026);
    expect(kq.dong.map((d) => d.ngay)).toEqual(["2026-12-14", "2026-12-15"]);
    expect(kq.boQua).toHaveLength(1);
    expect(kq.soTenLa).toBe(0);
    expect(lichTuBangDan(kq.dong)).toEqual([
      { ngay: "2026-12-14", vai: "mo_ca", nhan_vien_id: "2", ghi_chu: null },
      { ngay: "2026-12-14", vai: "ket_ca", nhan_vien_id: "1", ghi_chu: null },
      { ngay: "2026-12-15", vai: "mo_ca", nhan_vien_id: "3", ghi_chu: null },
      { ngay: "2026-12-15", vai: "mo_ca", nhan_vien_id: "1", ghi_chu: null },
    ]);
    const la = docBangLichDan("16/12 | Hoa, Như Ý | Như Ý, nhu y", nv, 2026);
    expect(la.soTenLa).toBe(1);
    expect(lichTuBangDan(la.dong).map((l) => `${l.vai}:${l.nhan_vien_id}`)).toEqual([
      "mo_ca:1",
      "ket_ca:1",
    ]);
  });

  it("ô lịch: id và ghi chú của ngày + vai", () => {
    const ds: CaLichTruc[] = [
      { ngay: NGAY, vai: "mo_ca", nhan_vien_id: "1", ghi_chu: "đến sớm" },
      { ngay: NGAY, vai: "mo_ca", nhan_vien_id: "2", ghi_chu: "đến sớm" },
      { ngay: NGAY, vai: "ket_ca", nhan_vien_id: "3", ghi_chu: null },
    ];
    expect(oLich(ds, NGAY, "mo_ca")).toEqual({ ids: ["1", "2"], ghiChu: "đến sớm" });
    expect(oLich(ds, "2026-12-12", "mo_ca")).toEqual({ ids: [], ghiChu: "" });
  });
});

describe("#206 · Server Actions: quyền, tiếp nhận, huỷ, tài khoản thử, lịch", () => {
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

  const datLich = async (vai: CaLichTruc["vai"], id: string) =>
    chacChan(await A.actionLuuLichTruc(QT, [NGAY], [lich(vai, id)]));

  it("lịch trực: chỉ quản trị đọc / lưu; chỉ nhận nhân viên thật; thay cả ngày", async () => {
    expect(await A.actionLichTuan(NV_A)).toMatchObject({ ok: false, ma: "khong_quyen" });
    expect(await A.actionLuuLichTruc(NV_A, [NGAY], [lich("mo_ca", "dev-nv")])).toMatchObject({
      ok: false,
      ma: "khong_quyen",
    });
    expect(await A.actionLuuLichTruc(QT, [NGAY], [lich("mo_ca", "khong-co")])).toMatchObject({
      ok: false,
      ma: "khong_hop_le",
    });
    expect(
      await A.actionLuuLichTruc(QT, [NGAY], [{ ...lich("mo_ca", "dev-nv"), ngay: "2026-12-12" }]),
    ).toMatchObject({ ok: false, ma: "khong_hop_le" });
    expect(await A.actionLuuLichTruc(QT, ["2026-13-01"], [])).toMatchObject({ ok: false });

    chacChan(
      await A.actionLuuLichTruc(QT, [NGAY], [
        lich("mo_ca", "dev-nv"),
        lich("mo_ca", "dev-nv"), // trùng: gộp
        { ...lich("ket_ca", "dev-kho"), ghi_chu: " về muộn " },
      ]),
    );
    const tuan = chacChan(await A.actionLichTuan(QT, NGAY));
    expect(tuan.thuHai).toBe("2026-12-07");
    expect(tuan.lich).toHaveLength(2);
    expect(tuan.nhanVien.map((x) => x.id)).toEqual(expect.arrayContaining(["dev-nv", "dev-kho"]));

    // Lưu lại ngày đó với lịch khác: lịch cũ của ngày bị thay
    await datLich("mo_ca", "dev-kho");
    expect(chacChan(await A.actionLichTuan(QT, NGAY)).lich).toEqual([
      expect.objectContaining({ vai: "mo_ca", nhan_vien_id: "dev-kho" }),
    ]);

    // Tài khoản thử không được xếp vào lịch và không có trong danh sách chọn
    datTaiKhoanThuTam(["dev-kho"]);
    expect(await A.actionLuuLichTruc(QT, [NGAY], [lich("mo_ca", "dev-kho")])).toMatchObject({
      ok: false,
      ma: "khong_hop_le",
    });
    expect(chacChan(await A.actionLichTuan(QT, NGAY)).nhanVien.map((x) => x.id)).not.toContain(
      "dev-kho",
    );
  });

  it("mở ca theo lịch: người ngoài lịch bị từ chối ở server; Hôm nay báo đúng quyền", async () => {
    await datLich("mo_ca", "dev-kho");
    expect(await A.actionTaoPhieu(NV_A, { loai: "mo_ca" })).toMatchObject({
      ok: false,
      ma: "khong_quyen",
      loi: "Ca này do Kho VIVE (thử) phụ trách",
    });
    const hnA = chacChan(await A.actionHomNayCa(NV_A));
    expect(hnA.quyen.mo_ca.duoc).toBe(false);
    expect(hnA.lichTruc).toEqual({ mo_ca: ["dev-kho"], ket_ca: [] });
    expect(hnA.tenNguoi["dev-kho"]).toBe("Kho VIVE (thử)");
    expect(hnA.dangTrongCa).toEqual({ id: null, daKetCa: false });

    expect(chacChan(await A.actionTaoPhieu(NV_B, { loai: "mo_ca" })).nguoi_lap).toBe("dev-kho");
  });

  it("không có lịch: ai cũng mở ca được, kèm cảnh báo; giao ca / kết ca theo người đang trong ca", async () => {
    const hn = chacChan(await A.actionHomNayCa(NV_A));
    expect(hn.quyen.mo_ca).toMatchObject({ duoc: true, canhBao: CANH_BAO_CHUA_CO_LICH });
    expect(await A.actionTaoPhieu(NV_A, { loai: "giao_ca" })).toMatchObject({
      ok: false,
      ma: "khong_quyen",
      loi: "Chưa mở ca, chưa giao ca được",
    });
    await moCaXongTam("dev-nv");
    expect(chacChan(await A.actionHomNayCa(NV_B)).dangTrongCa.id).toBe("dev-nv");
    expect(await A.actionTaoPhieu(NV_B, { loai: "giao_ca" })).toMatchObject({
      ok: false,
      ma: "khong_quyen",
    });
    expect(await A.actionTaoPhieu(NV_B, { loai: "ket_ca" })).toMatchObject({
      ok: false,
      ma: "khong_quyen",
    });
    chacChan(await A.actionTaoPhieu(NV_A, { loai: "giao_ca" }));
    chacChan(await A.actionTaoPhieu(QT, { loai: "ket_ca" })); // quản trị luôn được
  });

  it("nhận ca: có lịch kết ca thì người ngoài lịch bị từ chối", async () => {
    await moCaXongTam("dev-nv");
    const muc = chacChan(await A.actionMucChecklist(NV_A, "giao_ca"));
    const checklist = Object.fromEntries(
      muc
        .filter((m) => m.bat_buoc)
        .map((m) => [String(m.id), m.kieu === "ghi_chu" ? "ok" : m.kieu === "so" ? 1 : true]),
    );
    const p = chacChan(await A.actionTaoPhieu(NV_A, { loai: "giao_ca", checklist }));
    chacChan(await A.actionGiaoCa(NV_A, p.id));
    await datLich("ket_ca", "dev-nv");
    expect(await A.actionNhanCa(NV_B, p.id)).toMatchObject({ ok: false, ma: "khong_quyen" });
    expect(await A.actionBaoLech(NV_B, p.id, "thiếu tiền")).toMatchObject({
      ok: false,
      ma: "khong_quyen",
    });
    await datLich("ket_ca", "dev-kho");
    expect(chacChan(await A.actionNhanCa(NV_B, p.id)).nguoi_nhan).toBe("dev-kho");
    expect(chacChan(await A.actionHomNayCa(NV_A)).dangTrongCa.id).toBe("dev-kho");
  });

  it("bấm nhầm: người có quyền tiếp nhận phiếu nháp; người cũ không sửa được nữa", async () => {
    const p = chacChan(await A.actionTaoPhieu(NV_A, { loai: "mo_ca" }));
    expect(await A.actionTiepNhanPhieu(NV_A, p.id)).toMatchObject({ ok: false, ma: "khong_hop_le" });
    const moi = chacChan(await A.actionTiepNhanPhieu(NV_B, p.id));
    expect(moi).toMatchObject({ id: p.id, nguoi_lap: "dev-kho", trang_thai: "nhap" });
    expect(await A.actionLuuNhapPhieu(NV_A, p.id, { ghi_chu: "x" })).toMatchObject({ ok: false });
    chacChan(await A.actionLuuNhapPhieu(NV_B, p.id, { ghi_chu: "của B" }));
    expect(await A.actionTiepNhanPhieu(NV_B, "khong-co")).toMatchObject({
      ok: false,
      ma: "khong_tim_thay",
    });
  });

  it("tiếp nhận: không có quyền theo lịch thì bị từ chối; phiếu đã xong không tiếp nhận được", async () => {
    const p = chacChan(await A.actionTaoPhieu(NV_A, { loai: "mo_ca" }));
    await datLich("mo_ca", "dev-nv");
    expect(await A.actionTiepNhanPhieu(NV_B, p.id)).toMatchObject({
      ok: false,
      ma: "khong_quyen",
      loi: "Ca này do Quầy VIVE (thử) phụ trách",
    });
    const xong = await moCaXongTam("dev-nv");
    expect(await A.actionTiepNhanPhieu(QT, xong.id)).toMatchObject({
      ok: false,
      ma: "khong_hop_le",
    });
  });

  it("huỷ phiếu nháp: người lập hoặc quản trị; phiếu huỷ không tính, bắt đầu lại được", async () => {
    const p = chacChan(await A.actionTaoPhieu(NV_A, { loai: "mo_ca" }));
    expect(await A.actionHuyPhieuNhap(NV_B, p.id)).toMatchObject({ ok: false, ma: "khong_quyen" });
    const huy = chacChan(await A.actionHuyPhieuNhap(NV_A, p.id, " bấm nhầm "));
    expect(huy).toMatchObject({ trang_thai: "huy", huy_boi: "dev-nv", ly_do_huy: "bấm nhầm" });
    expect(huy.hoan_tat_luc).toBeTruthy();
    // Phiếu huỷ không sửa, không huỷ lại, không tiếp nhận được
    expect(await A.actionHuyPhieuNhap(NV_A, p.id)).toMatchObject({ ok: false, ma: "khong_hop_le" });
    expect(await A.actionTiepNhanPhieu(NV_B, p.id)).toMatchObject({ ok: false });
    expect(await A.actionLuuNhapPhieu(NV_A, p.id, { ghi_chu: "x" })).toMatchObject({ ok: false });
    // Người khác bắt đầu phiếu mới
    const moi = chacChan(await A.actionTaoPhieu(NV_B, { loai: "mo_ca" }));
    const hn = chacChan(await A.actionHomNayCa(NV_B));
    expect(phieuHienHanh(hn.phieu, "mo_ca").map((x) => x.id)).toEqual([moi.id]);
    expect(phieuDaHuy(hn.phieu, "mo_ca").map((x) => x.id)).toEqual([p.id]);
    expect(hn.tenNguoi["dev-nv"]).toBeTruthy();
    // Quản trị huỷ phiếu nháp của người khác
    expect(chacChan(await A.actionHuyPhieuNhap(QT, moi.id)).huy_boi).toBe("dev");
  });

  it("tài khoản thử mở ca: nhân viên thật không thấy và vẫn tự mở được; quản trị thấy cả hai", async () => {
    datTaiKhoanThuTam(["dev-kho"]);
    const thu = chacChan(await A.actionTaoPhieu(NV_B, { loai: "mo_ca" }));
    const kho = layKhoCa();
    await kho.capNhatPhieu(thu.id, { trang_thai: "xong", hoan_tat_luc: new Date().toISOString() }, "nhap");

    const hnA = chacChan(await A.actionHomNayCa(NV_A));
    expect(hnA.phieu).toEqual([]);
    expect(hnA.idThu).toEqual([]);
    expect(hnA.toi.laThu).toBe(false);
    expect(hnA.dangTrongCa.id).toBeNull();
    expect(hnA.quyen.mo_ca.duoc).toBe(true);
    expect(hnA.tenNguoi["dev-kho"]).toBeUndefined();
    // Gọi thẳng vào phiếu thử: như không tồn tại
    expect(await A.actionTiepNhanPhieu(NV_A, thu.id)).toMatchObject({ ok: false, ma: "khong_tim_thay" });
    expect(await A.actionLayTien(NV_A, thu.id)).toEqual({ ok: true, data: null });

    const that = chacChan(await A.actionTaoPhieu(NV_A, { loai: "mo_ca" }));

    const hnThu = chacChan(await A.actionHomNayCa(NV_B));
    expect(hnThu.toi.laThu).toBe(true);
    expect(hnThu.idThu).toEqual(["dev-kho"]);
    expect(hnThu.phieu.map((p) => p.id).sort()).toEqual([thu.id, that.id].sort());
    expect(hnThu.dangTrongCa.id).toBe("dev-kho"); // chuỗi ca riêng của tài khoản thử
    expect(hnThu.quyen.giao_ca.duoc).toBe(true);
    // Tài khoản thử chỉ đọc dữ liệu thật
    expect(await A.actionTiepNhanPhieu(NV_B, that.id)).toMatchObject({ ok: false, ma: "khong_quyen" });

    const hnQT = chacChan(await A.actionHomNayCa(QT));
    expect(hnQT.phieu).toHaveLength(2);
    expect(hnQT.idThu).toEqual(["dev-kho"]);
    expect(hnQT.dangTrongCa.id).toBeNull(); // quản trị tính theo dữ liệu thật: phiếu thật còn nháp
  });

  it("tài khoản thử nhập hàng: dòng chỉ quản trị và tài khoản thử thấy", async () => {
    datTaiKhoanThuTam(["dev-kho"]);
    const dong = { phieu_id: null, che_do: "kho" as const, san_pham_id: "LOPOE-CF", so_luong: 3 };
    chacChan(await A.actionThemDong(NV_B, "ca_dem_hang", dong));
    chacChan(await A.actionThemDong(NV_A, "ca_dem_hang", { ...dong, so_luong: 5 }));
    const cua = async (token: string) =>
      chacChan(await A.actionDongHomNay(token, "ca_dem_hang")).map((d) => d.nguoi).sort();
    expect(await cua(NV_A)).toEqual(["dev-nv"]);
    expect(await cua(NV_B)).toEqual(["dev-kho", "dev-nv"]);
    expect(await cua(QT)).toEqual(["dev-kho", "dev-nv"]);
  });
});
