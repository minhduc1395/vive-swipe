/** #212 · Quản trị sửa mọi phiếu (kể cả đã khoá) + bình luận phiếu (kho tạm). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as A from "@/app/nhan-vien/ca/actions";
import { datLaiKhoCaTam, layKhoCa } from "@/lib/ca/kho-ca";
import {
  binhLuanQuanTriMoiNhat,
  coBinhLuanChuaXem,
  gioNgayVN,
  laQuanTriSua,
  lanQuanTriSua,
  quyenBinhLuan,
  thayDoiCua,
} from "@/lib/ca/quan-tri-sua";
import type { CaNhatKy, CaPhieu, GiaTriChecklist, LoaiPhieu } from "@/lib/ca/types";
import { moCaXongTam } from "./ca-tro-giup";

const NV_A = "thu:nhan_vien"; // dev-nv
const NV_B = "thu:kho"; // dev-kho
const QT = "thu:quan_tri"; // dev
const BAT_DAU = new Date("2026-12-11T13:00:00.000Z"); // 20:00 giờ VN

function troiQua(ms: number) {
  vi.setSystemTime(new Date(Date.now() + ms));
}

function chacChan<T>(kq: A.KetQuaCa<T>): T {
  if (!kq.ok) throw new Error(`Mong ok, nhận ${kq.ma}: ${kq.loi}`);
  return kq.data;
}

async function checklistDu(loai: LoaiPhieu): Promise<Record<string, GiaTriChecklist>> {
  const muc = chacChan(await A.actionMucChecklist(NV_A, loai));
  const kq: Record<string, GiaTriChecklist> = {};
  for (const m of muc) if (m.bat_buoc) kq[String(m.id)] = m.kieu === "ghi_chu" ? "ok" : true;
  return kq;
}

/** A kết ca (đã có tiền), rồi để quá 15 phút cho phiếu khoá. */
async function ketCaDaKhoa(): Promise<CaPhieu> {
  await moCaXongTam();
  const p = chacChan(
    await A.actionTaoPhieu(NV_A, { loai: "ket_ca", checklist: await checklistDu("ket_ca") }),
  );
  chacChan(await A.actionLuuTien(NV_A, p.id, { tien_mat_pos: 1_000_000, tien_mat_thuc: 1_500_000 }));
  const xong = chacChan(await A.actionHoanTatPhieu(NV_A, p.id));
  troiQua(20 * 60_000);
  return xong;
}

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
  vi.restoreAllMocks();
});

describe("#212 · quản trị sửa phiếu đã khoá", () => {
  it("staff sửa phiếu đã khoá bị chặn; quản trị sửa được và đóng dấu quản trị", async () => {
    const p = await ketCaDaKhoa();
    expect(await A.actionLuuTien(NV_A, p.id, { tien_mat_thuc: 1 })).toMatchObject({
      ok: false,
      ma: "qua_15_phut",
    });
    expect(await A.actionLuuNhapPhieu(NV_A, p.id, { ghi_chu: "sửa lén" })).toMatchObject({
      ok: false,
      ma: "qua_15_phut",
    });

    const kq = chacChan(
      await A.actionQuanTriSuaPhieu(QT, p.id, { ghi_chu: "QT ghi", tien: { tien_mat_thuc: 1_450_000 } }),
    );
    expect(kq.phieu).toMatchObject({ ghi_chu: "QT ghi", quan_tri_sua_boi: "dev", trang_thai: "xong" });
    expect(kq.phieu.quan_tri_sua_luc).toBe(new Date().toISOString());
    expect(kq.tien).toMatchObject({ tien_mat_thuc: 1_450_000, tien_mat_pos: 1_000_000, quan_tri_sua_boi: "dev" });

    // Sửa của quản trị không mở khoá cho staff
    expect(await A.actionLuuTien(NV_A, p.id, { tien_mat_thuc: 2 })).toMatchObject({
      ok: false,
      ma: "qua_15_phut",
    });
  });

  it("staff (kể cả người lập) không gọi được action quản trị", async () => {
    const p = await ketCaDaKhoa();
    expect(await A.actionQuanTriSuaPhieu(NV_A, p.id, { ghi_chu: "x" })).toMatchObject({
      ok: false,
      ma: "khong_quyen",
    });
    expect(await A.actionQuanTriSuaPhieu(NV_B, p.id, { ghi_chu: "x" })).toMatchObject({
      ok: false,
      ma: "khong_quyen",
    });
    expect(await A.actionQuanTriSuaPhieu("", p.id, { ghi_chu: "x" })).toMatchObject({ ok: false });
  });

  it("staff không tự đặt được cột quản trị (bỏ qua ở server, phiếu khoá vẫn khoá)", async () => {
    await moCaXongTam();
    const p = chacChan(await A.actionTaoPhieu(NV_A, { loai: "ket_ca", checklist: await checklistDu("ket_ca") }));
    const lau = {
      tien_mat_thuc: 9,
      quan_tri_sua_boi: "dev",
      quan_tri_sua_luc: new Date().toISOString(),
    } as unknown as A.TienNhap;
    const t = chacChan(await A.actionLuuTien(NV_A, p.id, lau));
    expect(t.quan_tri_sua_boi ?? null).toBeNull();
    expect(t.quan_tri_sua_luc ?? null).toBeNull();
    const ph = chacChan(
      await A.actionLuuNhapPhieu(NV_A, p.id, {
        ghi_chu: "x",
        quan_tri_sua_boi: "dev",
        quan_tri_sua_luc: new Date().toISOString(),
      } as unknown as A.PhieuNhap),
    );
    expect(ph.quan_tri_sua_boi ?? null).toBeNull();

    // Kho: dấu quản trị giả (người không phải quản trị) không mở khoá
    chacChan(await A.actionHoanTatPhieu(NV_A, p.id));
    troiQua(20 * 60_000);
    const kho = layKhoCa();
    await expect(
      kho.capNhatPhieu(p.id, {
        ghi_chu: "giả",
        quan_tri_sua_boi: "dev-nv",
        quan_tri_sua_luc: new Date().toISOString(),
      }),
    ).rejects.toThrow(/CA_QUA_15_PHUT/);
    // Dấu quản trị cũ (quá 2 phút) cũng không mở khoá
    await expect(
      kho.capNhatPhieu(p.id, {
        ghi_chu: "cũ",
        quan_tri_sua_boi: "dev",
        quan_tri_sua_luc: new Date(Date.now() - 5 * 60_000).toISOString(),
      }),
    ).rejects.toThrow(/CA_QUA_15_PHUT/);
  });

  it("giao ca đã nhận: quản trị đổi sang Có sai sót (bắt lý do); phiếu huỷ không sửa", async () => {
    await moCaXongTam();
    const g = chacChan(await A.actionTaoPhieu(NV_A, { loai: "giao_ca", checklist: await checklistDu("giao_ca") }));
    chacChan(await A.actionGiaoCa(NV_A, g.id));
    chacChan(await A.actionNhanCa(NV_B, g.id));
    troiQua(30 * 60_000);
    expect(await A.actionQuanTriSuaPhieu(QT, g.id, { trang_thai: "bao_lech" })).toMatchObject({
      ok: false,
      ma: "khong_hop_le",
    });
    const kq = chacChan(
      await A.actionQuanTriSuaPhieu(QT, g.id, { trang_thai: "bao_lech", ly_do_lech: "Thiếu 50k" }),
    );
    expect(kq.phieu).toMatchObject({ trang_thai: "bao_lech", ly_do_lech: "Thiếu 50k", nguoi_nhan: "dev-kho" });

    const nhap = chacChan(await A.actionTaoPhieu(QT, { loai: "giao_ca" }));
    chacChan(await A.actionHuyPhieuNhap(QT, nhap.id));
    expect(await A.actionQuanTriSuaPhieu(QT, nhap.id, { ghi_chu: "x" })).toMatchObject({
      ok: false,
      ma: "khong_hop_le",
    });
  });

  it("mở ca: quản trị chỉ sửa quỹ đầu trong phần tiền", async () => {
    const m = await moCaXongTam();
    troiQua(20 * 60_000);
    expect(await A.actionQuanTriSuaPhieu(QT, m.id, { tien: { the_pos: 1 } })).toMatchObject({
      ok: false,
      ma: "khong_hop_le",
    });
    const kq = chacChan(await A.actionQuanTriSuaPhieu(QT, m.id, { tien: { quy_dau: 700_000 } }));
    expect(kq.tien?.quy_dau).toBe(700_000);
  });

  it("nhật ký ghi các lần quản trị sửa (cũ → mới)", async () => {
    const p = await ketCaDaKhoa();
    chacChan(await A.actionQuanTriSuaPhieu(QT, p.id, { tien: { tien_mat_thuc: 1_450_000 } }));
    troiQua(60_000);
    chacChan(await A.actionQuanTriSuaPhieu(QT, p.id, { ghi_chu: "Đã kiểm" }));
    const nk = chacChan(await A.actionNhatKyQuanTriSua(NV_A, p.id));
    const tien = nk.lan.find((l) => l.bang === "ca_tien");
    expect(tien?.thayDoi).toContainEqual(
      expect.objectContaining({ cot: "tien_mat_thuc", cu: 1_500_000, moi: 1_450_000 }),
    );
    const phieu = nk.lan.filter((l) => l.bang === "ca_phieu");
    expect(phieu.at(-1)?.thayDoi).toContainEqual(expect.objectContaining({ cot: "ghi_chu", cu: null, moi: "Đã kiểm" }));
    expect(nk.tenNguoi.dev).toBe("Quản trị VIVE (thử)");
  });

  it("mở phiếu theo id (mọi ngày) qua actionLayPhieuCa", async () => {
    const p = await ketCaDaKhoa();
    troiQua(2 * 24 * 3600_000);
    const kq = chacChan(await A.actionLayPhieuCa(QT, p.id));
    expect(kq.phieu.id).toBe(p.id);
    expect(kq.tien?.tien_mat_thuc).toBe(1_500_000);
  });
});

describe("#212 · bình luận phiếu", () => {
  it("quản trị viết; người lập trả lời; người khác chỉ xem; nhật ký ghi", async () => {
    const p = await ketCaDaKhoa();
    // Chưa có bình luận quản trị: người lập chưa viết được
    expect(await A.actionThemBinhLuan(NV_A, p.id, "Em giải trình")).toMatchObject({
      ok: false,
      ma: "khong_quyen",
    });
    const bl1 = chacChan(await A.actionThemBinhLuan(QT, p.id, "  Sao thiếu 50k?  "));
    expect(bl1.binhLuan).toHaveLength(1);
    expect(bl1.binhLuan[0]).toMatchObject({ nguoi: "dev", noi_dung: "Sao thiếu 50k?" });
    expect(bl1.nguoi.dev).toEqual({ ten: "Quản trị VIVE (thử)", quanTri: true });

    // Người khác: xem được, không viết được
    const xem = chacChan(await A.actionBinhLuanPhieu(NV_B, p.id));
    expect(xem.duocViet).toBe(false);
    expect(xem.binhLuan).toHaveLength(1);
    expect(await A.actionThemBinhLuan(NV_B, p.id, "chen ngang")).toMatchObject({ ok: false, ma: "khong_quyen" });

    // Người lập: trả lời được (cả khi phiếu đã khoá)
    troiQua(60_000);
    const bl2 = chacChan(await A.actionThemBinhLuan(NV_A, p.id, "Em trả tiền thối nhầm"));
    expect(bl2.binhLuan.map((b) => b.nguoi)).toEqual(["dev", "dev-nv"]);
    expect(bl2.duocViet).toBe(true);

    // Rỗng / quá dài bị chặn
    expect(await A.actionThemBinhLuan(QT, p.id, "   ")).toMatchObject({ ok: false, ma: "khong_hop_le" });
    expect(await A.actionThemBinhLuan(QT, p.id, "x".repeat(1001))).toMatchObject({ ok: false, ma: "khong_hop_le" });

    // Nhật ký kho ghi 2 bình luận
    const g = globalThis.__VIVE_CA_DEV__;
    expect(g?.nhatKy.filter((n) => n.bang === "ca_binh_luan")).toHaveLength(2);
  });

  it("Hôm nay trả giờ bình luận quản trị mới nhất cho người lập (chấm đỏ)", async () => {
    vi.setSystemTime(new Date("2026-12-11T05:00:00.000Z")); // 12:00 VN, cùng ngày
    await moCaXongTam();
    const p = chacChan(await A.actionTaoPhieu(NV_A, { loai: "giao_ca", checklist: await checklistDu("giao_ca") }));
    chacChan(await A.actionGiaoCa(NV_A, p.id));
    chacChan(await A.actionThemBinhLuan(QT, p.id, "Kiểm lại POS"));
    const hnA = chacChan(await A.actionHomNayCa(NV_A));
    expect(hnA.binhLuanQuanTri[p.id]).toBeTruthy();
    const hnB = chacChan(await A.actionHomNayCa(NV_B));
    expect(hnB.binhLuanQuanTri[p.id]).toBeUndefined();
  });
});

describe("#212 · hàm thuần", () => {
  const laQT = (id: string) => id === "qt";

  it("laQuanTriSua giống trigger: quản trị, mốc mới, trong 2 phút", () => {
    const bay = Date.parse("2026-12-11T10:00:00Z");
    const moi = new Date(bay - 30_000).toISOString();
    expect(laQuanTriSua("qt", moi, null, laQT, bay)).toBe(true);
    expect(laQuanTriSua("nv", moi, null, laQT, bay)).toBe(false);
    expect(laQuanTriSua("qt", moi, moi, laQT, bay)).toBe(false);
    expect(laQuanTriSua("qt", new Date(bay - 3 * 60_000).toISOString(), null, laQT, bay)).toBe(false);
    expect(laQuanTriSua(null, moi, null, laQT, bay)).toBe(false);
  });

  it("quyenBinhLuan", () => {
    const p = { nguoi_lap: "a", nguoi_nhan: "b" };
    expect(quyenBinhLuan(p, { id: "qt", laQuanTri: true }, false).duoc).toBe(true);
    expect(quyenBinhLuan(p, { id: "a", laQuanTri: false }, false).duoc).toBe(false);
    expect(quyenBinhLuan(p, { id: "a", laQuanTri: false }, true).duoc).toBe(true);
    expect(quyenBinhLuan(p, { id: "b", laQuanTri: false }, true).duoc).toBe(true);
    expect(quyenBinhLuan(p, { id: "c", laQuanTri: false }, true).duoc).toBe(false);
  });

  it("chấm đỏ: bình luận quản trị mới hơn mốc đã xem (so theo giờ, không so chuỗi)", () => {
    const ds = [
      { nguoi: "qt", luc: "2026-12-11T10:00:00.000Z" },
      { nguoi: "a", luc: "2026-12-11T11:00:00.000Z" },
      { nguoi: "qt", luc: "2026-12-11T10:30:00.123456+00:00" },
    ];
    const moc = binhLuanQuanTriMoiNhat(ds, laQT);
    expect(moc).toBe("2026-12-11T10:30:00.123456+00:00");
    expect(coBinhLuanChuaXem(moc, null)).toBe(true);
    expect(coBinhLuanChuaXem(moc, "2026-12-11T10:00:00.000Z")).toBe(true);
    expect(coBinhLuanChuaXem(moc, moc)).toBe(false);
    expect(coBinhLuanChuaXem(null, null)).toBe(false);
  });

  it("thayDoiCua / lanQuanTriSua bỏ cột hệ thống, chỉ lấy lần quản trị sửa", () => {
    const nk: CaNhatKy[] = [
      {
        id: 1,
        bang: "ca_phieu",
        ban_ghi_id: "p",
        hanh_dong: "UPDATE",
        nguoi: "a",
        luc: "2026-12-11T10:00:00Z",
        cu: { ghi_chu: null, quan_tri_sua_luc: null },
        moi: { ghi_chu: "staff", quan_tri_sua_luc: null },
      },
      {
        id: 2,
        bang: "ca_tien",
        ban_ghi_id: "p",
        hanh_dong: "UPDATE",
        nguoi: "a",
        luc: "2026-12-11T11:00:00Z",
        cu: { tien_mat_thuc: 5, cap_nhat_luc: "x", quan_tri_sua_luc: null },
        moi: { tien_mat_thuc: 4, cap_nhat_luc: "y", quan_tri_sua_boi: "qt", quan_tri_sua_luc: "2026-12-11T11:00:00Z" },
      },
    ];
    expect(thayDoiCua(nk[1])).toEqual([{ cot: "tien_mat_thuc", ten: "Tổng tiền mặt hiện có", cu: 5, moi: 4 }]);
    const lan = lanQuanTriSua(nk);
    expect(lan).toHaveLength(1);
    expect(lan[0]).toMatchObject({ bang: "ca_tien", boi: "qt" });
  });

  it("gioNgayVN: hh:mm dd/MM giờ Việt Nam", () => {
    expect(gioNgayVN("2026-12-10T17:05:00Z")).toBe("00:05 11/12");
  });
});
