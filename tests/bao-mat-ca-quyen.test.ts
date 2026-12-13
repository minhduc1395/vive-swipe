/**
 * Bảo mật 13/12 · app Ca: phiếu thay (`thay_cho`) theo luật ngày + người đang trong ca, kiểm lại
 * quyền lúc hoàn tất / giao ca, nhân viên chỉ đọc phiếu 7 ngày gần nhất theo id (kho tạm).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as A from "@/app/nhan-vien/ca/actions";
import { datLaiKhoCaTam, datTaiKhoanThuTam, layKhoCa } from "@/lib/ca/kho-ca";
import { quyenThayPhieu, type NguoiCa } from "@/lib/ca/quyen";
import { trongHanXemStaff } from "@/lib/ca/quan-ly/tinh";
import { congNgay } from "@/lib/ca/lich-truc";
import type { CaPhieu, GiaTriChecklist, LoaiPhieu, TrangThaiPhieu } from "@/lib/ca/types";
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

async function checklistDu(loai: LoaiPhieu): Promise<Record<string, GiaTriChecklist>> {
  const muc = chacChan(await A.actionMucChecklist(NV_A, loai));
  const kq: Record<string, GiaTriChecklist> = {};
  for (const m of muc) {
    if (!m.bat_buoc) continue;
    kq[String(m.id)] = m.kieu === "ghi_chu" ? "ok" : m.kieu === "so" ? 1 : true;
  }
  return kq;
}

let dem = 0;
function phieu(loai: LoaiPhieu, trang_thai: TrangThaiPhieu, sua: Partial<CaPhieu> = {}): CaPhieu {
  dem += 1;
  const luc = `2026-12-11T03:${String(dem % 60).padStart(2, "0")}:00.000Z`;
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
const nguoi = (id: string, sua: Partial<NguoiCa> = {}): NguoiCa => ({
  id,
  laQuanTri: false,
  laThu: false,
  ...sua,
});
const bc = (ds: CaPhieu[], sua: { homNay?: string; cungTheGioi?: boolean } = {}) => ({
  phieu: ds,
  homNay: NGAY,
  cungTheGioi: true,
  ...sua,
});

beforeEach(() => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_CA_TAT_TU_DONG", "");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(BAT_DAU);
  datLaiKhoCaTam();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("quyenThayPhieu (hàm thuần)", () => {
  it("chỉ người lập phiếu cũ hoặc quản trị; đúng thế giới; phiếu của hôm nay; đã hoàn tất", () => {
    const mo = phieu("mo_ca", "xong");
    expect(quyenThayPhieu(mo, nguoi("a"), bc([mo])).duoc).toBe(true);
    expect(quyenThayPhieu(mo, nguoi("b"), bc([mo]))).toMatchObject({
      duoc: false,
      lyDo: "Chỉ người lập phiếu cũ được lập phiếu thay",
    });
    expect(quyenThayPhieu(mo, nguoi("qt", { laQuanTri: true }), bc([mo])).duoc).toBe(true);
    expect(quyenThayPhieu(mo, nguoi("a"), bc([mo], { cungTheGioi: false })).duoc).toBe(false);

    // Phiếu ngày khác: không còn lách luật ngày bằng thay_cho (kể cả quản trị)
    const homQua = phieu("ket_ca", "xong", { ngay: "2026-12-10" });
    expect(quyenThayPhieu(homQua, nguoi("a"), bc([]))).toMatchObject({
      duoc: false,
      lyDo: "Chỉ lập phiếu thay cho phiếu của hôm nay",
    });
    expect(quyenThayPhieu(homQua, nguoi("qt", { laQuanTri: true }), bc([])).duoc).toBe(false);

    for (const tt of ["nhap", "huy"] as const) {
      const p = phieu("mo_ca", tt);
      expect(quyenThayPhieu(p, nguoi("a"), bc([p]))).toMatchObject({
        duoc: false,
        lyDo: "Chỉ lập phiếu thay cho phiếu đã hoàn tất",
      });
    }
  });

  it("phiếu đã có phiếu thay còn hiệu lực thì không thay nữa; phiếu thay bị huỷ thì thay lại được", () => {
    const mo = phieu("mo_ca", "xong");
    const thay = phieu("mo_ca", "nhap", { thay_cho: mo.id });
    expect(quyenThayPhieu(mo, nguoi("a"), bc([mo, thay]))).toMatchObject({
      duoc: false,
      lyDo: "Phiếu này đã có phiếu thay",
    });
    expect(quyenThayPhieu(mo, nguoi("a"), bc([mo, { ...thay, trang_thai: "huy" }])).duoc).toBe(true);
    // Phiếu thay nằm ở thế giới khác vẫn được dò qua `phieuHomNay`
    expect(
      quyenThayPhieu(mo, nguoi("qt", { laQuanTri: true }), { ...bc([mo]), phieuHomNay: [mo, thay] }).duoc,
    ).toBe(false);
  });

  it("kết ca: người đã kết ca (đang trong ca trước đó) lập lại được, kể cả đã thay 1 lần", () => {
    const mo = phieu("mo_ca", "xong", { nguoi_lap: "a" });
    const ket1 = phieu("ket_ca", "xong", { nguoi_lap: "a" });
    expect(quyenThayPhieu(ket1, nguoi("a"), bc([mo, ket1])).duoc).toBe(true);
    const ket2 = phieu("ket_ca", "xong", { nguoi_lap: "a", thay_cho: ket1.id });
    expect(quyenThayPhieu(ket2, nguoi("a"), bc([mo, ket1, ket2])).duoc).toBe(true);
  });

  it("kết ca / giao ca: người không còn trong ca thì không lách được bằng phiếu cũ của mình", () => {
    // A mở ca, A kết ca; sau đó B mở ca lần 2 → B đang trong ca khi bỏ phiếu kết ca cũ ra
    const mo = phieu("mo_ca", "xong", { nguoi_lap: "a" });
    const ket = phieu("ket_ca", "xong", { nguoi_lap: "a" });
    const mo2 = phieu("mo_ca", "xong", { nguoi_lap: "b" });
    expect(quyenThayPhieu(ket, nguoi("a"), bc([mo, ket, mo2]))).toMatchObject({
      duoc: false,
      phuTrach: ["b"],
    });
    // Quản trị không bị luật người đang trong ca
    expect(quyenThayPhieu(ket, nguoi("qt", { laQuanTri: true }), bc([mo, ket, mo2])).duoc).toBe(true);
  });

  it("giao ca bị báo sai sót: người giao lập lại được (phiếu mới thế chỗ phiếu cũ); đã kết ca thì thôi", () => {
    const mo = phieu("mo_ca", "xong", { nguoi_lap: "a" });
    const giao = phieu("giao_ca", "bao_lech", { nguoi_lap: "a", nguoi_nhan: "b" });
    expect(quyenThayPhieu(giao, nguoi("a"), bc([mo, giao])).duoc).toBe(true);
    const ket = phieu("ket_ca", "xong", { nguoi_lap: "b" });
    expect(quyenThayPhieu(giao, nguoi("a"), bc([mo, giao, ket]))).toMatchObject({
      duoc: false,
      lyDo: "Đã kết ca, không giao ca nữa",
    });
  });
});

describe("actionTaoPhieu thay_cho (F1)", () => {
  it("phiếu kết ca của ngày cũ không dùng để lập kết ca hôm nay khi không trong ca", async () => {
    const kho = layKhoCa();
    // Hôm qua A có phiếu kết ca đã xong
    const cu = await kho.taoPhieu({
      ngay: congNgay(NGAY, -1),
      loai: "ket_ca",
      nguoi_lap: "dev-nv",
      checklist: {},
      vat_tu: {},
      ghi_chu: null,
      thay_cho: null,
    });
    await kho.capNhatPhieu(cu.id, { trang_thai: "xong", hoan_tat_luc: new Date().toISOString() }, "nhap");
    // Hôm nay B mở ca (B đang trong ca), A không trong ca
    await moCaXongTam("dev-kho");
    expect(await A.actionTaoPhieu(NV_A, { loai: "ket_ca" })).toMatchObject({ ok: false, ma: "khong_quyen" });
    expect(await A.actionTaoPhieu(NV_A, { loai: "ket_ca", thay_cho: cu.id })).toEqual({
      ok: false,
      ma: "khong_quyen",
      loi: "Chỉ lập phiếu thay cho phiếu của hôm nay",
    });
    expect(await A.actionTaoPhieu(QT, { loai: "ket_ca", thay_cho: cu.id })).toMatchObject({
      ok: false,
      ma: "khong_quyen",
    });
    expect((await kho.layPhieuTheoNgay(NGAY)).filter((p) => p.loai === "ket_ca")).toEqual([]);
  });

  it("người kết ca lập lại phiếu kết ca đã khoá của hôm nay: vẫn được, rồi hoàn tất được", async () => {
    await moCaXongTam();
    const ket = chacChan(await A.actionTaoPhieu(NV_A, { loai: "ket_ca", checklist: await checklistDu("ket_ca") }));
    chacChan(await A.actionHoanTatPhieu(NV_A, ket.id));
    vi.setSystemTime(new Date(Date.now() + 16 * 60_000));
    const moi = chacChan(
      await A.actionTaoPhieu(NV_A, { loai: "ket_ca", thay_cho: ket.id, checklist: await checklistDu("ket_ca") }),
    );
    expect(moi.thay_cho).toBe(ket.id);
    // Bấm 2 lần: lần sau bị chặn vì đã có phiếu thay
    expect(await A.actionTaoPhieu(NV_A, { loai: "ket_ca", thay_cho: ket.id })).toMatchObject({
      ok: false,
      ma: "khong_quyen",
      loi: "Phiếu này đã có phiếu thay",
    });
    expect(chacChan(await A.actionHoanTatPhieu(NV_A, moi.id)).trang_thai).toBe("xong");
  });

  it("phiếu nháp / phiếu huỷ / phiếu của tài khoản thử không dùng làm phiếu cũ", async () => {
    const nhap = chacChan(await A.actionTaoPhieu(NV_A, { loai: "mo_ca" }));
    expect(await A.actionTaoPhieu(NV_A, { loai: "mo_ca", thay_cho: nhap.id })).toMatchObject({
      ok: false,
      ma: "khong_quyen",
      loi: "Chỉ lập phiếu thay cho phiếu đã hoàn tất",
    });
    chacChan(await A.actionHuyPhieuNhap(NV_A, nhap.id));
    expect(await A.actionTaoPhieu(NV_A, { loai: "mo_ca", thay_cho: nhap.id })).toMatchObject({
      ok: false,
      ma: "khong_quyen",
    });

    // Phiếu thử: nhân viên thật coi như không tồn tại
    datTaiKhoanThuTam(["dev-kho"]);
    const thu = await moCaXongTam("dev-kho");
    expect(await A.actionTaoPhieu(NV_A, { loai: "mo_ca", thay_cho: thu.id })).toMatchObject({
      ok: false,
      ma: "khong_hop_le",
    });
  });
});

describe("hoàn tất / giao ca kiểm lại người đang trong ca (F2)", () => {
  it("lập nháp kết ca khi đang trong ca, giao ca cho người khác rồi thì không tự kết ca được nữa", async () => {
    await moCaXongTam();
    const ket = chacChan(await A.actionTaoPhieu(NV_A, { loai: "ket_ca", checklist: await checklistDu("ket_ca") }));
    const giao = chacChan(await A.actionTaoPhieu(NV_A, { loai: "giao_ca", checklist: await checklistDu("giao_ca") }));
    chacChan(await A.actionGiaoCa(NV_A, giao.id));
    chacChan(await A.actionNhanCa(NV_B, giao.id)); // B đang trong ca

    const kq = await A.actionHoanTatPhieu(NV_A, ket.id);
    expect(kq).toMatchObject({ ok: false, ma: "khong_quyen" });
    expect(kq.ok === false && kq.loi).toContain("phụ trách");
    expect((await layKhoCa().layPhieu(ket.id))?.trang_thai).toBe("nhap");

    // Người đang trong ca tiếp nhận phiếu nháp rồi hoàn tất được
    chacChan(await A.actionTiepNhanPhieu(NV_B, ket.id));
    expect(chacChan(await A.actionHoanTatPhieu(NV_B, ket.id)).trang_thai).toBe("xong");
  });

  it("nháp giao ca của người không còn trong ca: không giao được; mở ca thì ai cũng hoàn tất được", async () => {
    await moCaXongTam();
    const giao1 = chacChan(await A.actionTaoPhieu(NV_A, { loai: "giao_ca", checklist: await checklistDu("giao_ca") }));
    const giao2 = chacChan(await A.actionTaoPhieu(NV_A, { loai: "giao_ca", checklist: await checklistDu("giao_ca") }));
    chacChan(await A.actionGiaoCa(NV_A, giao1.id));
    chacChan(await A.actionNhanCa(NV_B, giao1.id));
    expect(await A.actionGiaoCa(NV_A, giao2.id)).toMatchObject({ ok: false, ma: "khong_quyen" });

    const mo = chacChan(await A.actionTaoPhieu(NV_A, { loai: "mo_ca", checklist: await checklistDu("mo_ca") }));
    expect(chacChan(await A.actionHoanTatPhieu(NV_A, mo.id)).trang_thai).toBe("xong");
  });
});

describe("nhân viên chỉ đọc phiếu 7 ngày gần nhất theo id (F5)", () => {
  it("trongHanXemStaff: hôm nay và 6 ngày trước", () => {
    expect(trongHanXemStaff(NGAY, NGAY)).toBe(true);
    expect(trongHanXemStaff(congNgay(NGAY, -6), NGAY)).toBe(true);
    expect(trongHanXemStaff(congNgay(NGAY, -7), NGAY)).toBe(false);
    expect(trongHanXemStaff("2025-01-01", NGAY)).toBe(false);
  });

  it("phiếu cũ hơn 7 ngày: nhân viên không đọc được phiếu / tiền / nhật ký / bình luận; quản trị đọc được", async () => {
    const kho = layKhoCa();
    const tao = async (ngay: string) => {
      const p = await kho.taoPhieu({
        ngay,
        loai: "ket_ca",
        nguoi_lap: "dev-nv",
        checklist: {},
        vat_tu: {},
        ghi_chu: null,
        thay_cho: null,
      });
      await kho.luuTien({
        phieu_id: p.id,
        tien_mat_pos: 100_000,
        the_pos: 0,
        chuyen_khoan_pos: 0,
        vi_khac_pos: 0,
        hoan_tien_pos: 0,
        hoan_tien_mat: 0,
        so_hoa_don: null,
        bill_tu: null,
        bill_den: null,
        bill_huy: 0,
        ly_do_bill_huy: null,
        quy_dau: 0,
        menh_gia: {},
        tien_mat_thuc: null,
        ly_do_chenh_lech: null,
        hoa_don_do: null,
        tien_nop: 0,
        quy_ban_giao: null,
      });
      return p;
    };
    const cu = await tao(congNgay(NGAY, -7));
    const moi = await tao(congNgay(NGAY, -6));

    // Phiếu trong hạn: người khác (cùng thế giới) vẫn xem được như trước
    expect(chacChan(await A.actionLayPhieuCa(NV_B, moi.id)).phieu.id).toBe(moi.id);
    expect(chacChan(await A.actionLayTien(NV_B, moi.id))).toMatchObject({ tien_mat_pos: 100_000 });
    chacChan(await A.actionBinhLuanPhieu(NV_B, moi.id));
    chacChan(await A.actionNhatKyQuanTriSua(NV_B, moi.id));

    // Quá hạn: kể cả người lập cũng không đọc theo id (như màn Lịch sử)
    for (const tk of [NV_A, NV_B]) {
      expect(await A.actionLayPhieuCa(tk, cu.id)).toMatchObject({ ok: false, ma: "khong_tim_thay" });
      expect(chacChan(await A.actionLayTien(tk, cu.id))).toBeNull();
      expect(await A.actionBinhLuanPhieu(tk, cu.id)).toMatchObject({ ok: false, ma: "khong_tim_thay" });
      expect(await A.actionNhatKyQuanTriSua(tk, cu.id)).toMatchObject({ ok: false, ma: "khong_tim_thay" });
      expect(await A.actionThemBinhLuan(tk, cu.id, "xem thử")).toMatchObject({ ok: false, ma: "khong_tim_thay" });
    }
    expect(chacChan(await A.actionLayPhieuCa(QT, cu.id)).phieu.id).toBe(cu.id);
    expect(chacChan(await A.actionLayTien(QT, cu.id))).toMatchObject({ tien_mat_pos: 100_000 });
    chacChan(await A.actionBinhLuanPhieu(QT, cu.id));
    chacChan(await A.actionNhatKyQuanTriSua(QT, cu.id));
  });
});
