/** BOD 12/12 · 21:15 nhắc đóng ca qua email, 22:00 tự đóng phiếu nháp, sau đó chỉ quản trị sửa (kho tạm). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as A from "@/app/nhan-vien/ca/actions";
import { actionGuiMailNhacThu } from "@/app/nhan-vien/ca/quan-ly/actions";
import { datLaiKhoCaTam, layKhoCa } from "@/lib/ca/kho-ca";
import { dongPhieuQuaHan, guiNhacDongCa } from "@/lib/ca/chay-tu-dong";
import { canNhac, keHoachTuDong, laTuDong, mocVN, quaGioTuDong, trongKhungNhac } from "@/lib/ca/tu-dong-dong";
import { phieuConSua } from "@/lib/ca/hien-thi";
import { layDanhSachEmailDev, xoaToanBoEmailDev } from "@/lib/email/store";
import { taoEmailNhacDongCa } from "@/lib/email/nhac-dong-ca";
import type { CaLichTruc, CaPhieu, GiaTriChecklist } from "@/lib/ca/types";
import { moCaXongTam } from "./ca-tro-giup";

const NV_A = "thu:nhan_vien"; // dev-nv
const NV_B = "thu:kho"; // dev-kho
const QT = "thu:quan_tri"; // dev
const NGAY = "2026-12-12";

function chacChan<T>(kq: A.KetQuaCa<T>): T {
  if (!kq.ok) throw new Error(`Mong ok, nhận ${kq.ma}: ${kq.loi}`);
  return kq.data;
}
async function checklistDu(loai: "giao_ca"): Promise<Record<string, GiaTriChecklist>> {
  const muc = chacChan(await A.actionMucChecklist(NV_A, loai));
  const kq: Record<string, GiaTriChecklist> = {};
  for (const m of muc) if (m.bat_buoc) kq[String(m.id)] = m.kieu === "ghi_chu" ? "ok" : true;
  return kq;
}
const luc = (gio: string) => vi.setSystemTime(mocVN(NGAY, gio));

function phieu(sua: Partial<CaPhieu>): CaPhieu {
  return {
    id: crypto.randomUUID(),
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
    tao_luc: "2026-12-12T10:00:00Z",
    ...sua,
  } as CaPhieu;
}

beforeEach(() => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_CA_TAT_TU_DONG", "");
  vi.useFakeTimers({ toFake: ["Date"] });
  luc("20:00");
  datLaiKhoCaTam();
  xoaToanBoEmailDev();
  globalThis.__VIVE_CA_DA_NHAC__ = undefined;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("Mốc giờ", () => {
  it("21:15–21:59 là khung nhắc; từ 22:00 tự đóng", () => {
    expect(trongKhungNhac(NGAY, mocVN(NGAY, "21:14"))).toBe(false);
    expect(trongKhungNhac(NGAY, mocVN(NGAY, "21:15"))).toBe(true);
    expect(trongKhungNhac(NGAY, mocVN(NGAY, "22:00"))).toBe(false);
    expect(quaGioTuDong(NGAY, mocVN(NGAY, "21:59"))).toBe(false);
    expect(quaGioTuDong(NGAY, mocVN(NGAY, "22:00"))).toBe(true);
    expect(mocVN(NGAY, "22:00").toISOString()).toBe("2026-12-12T15:00:00.000Z");
  });

  it("cờ e2e tắt tự đóng", () => {
    vi.stubEnv("NEXT_PUBLIC_CA_TAT_TU_DONG", "1");
    expect(quaGioTuDong(NGAY, mocVN(NGAY, "23:00"))).toBe(false);
  });
});

describe("Kế hoạch tự đóng", () => {
  const lich: CaLichTruc[] = [{ ngay: NGAY, vai: "ket_ca", nhan_vien_id: "b", ghi_chu: null }];
  it("nháp → xong; giao ca chưa nhận → người trực kết ca nhận; chưa tới 22:00 thì không đóng", () => {
    const ds = [
      phieu({ loai: "mo_ca", trang_thai: "xong", hoan_tat_luc: "x" }),
      phieu({ loai: "ket_ca" }),
      phieu({ loai: "giao_ca", trang_thai: "cho_nhan", hoan_tat_luc: "x" }),
      phieu({ loai: "giao_ca" }),
      phieu({ loai: "ket_ca", trang_thai: "huy" }),
    ];
    expect(keHoachTuDong(ds, lich, mocVN(NGAY, "21:59"))).toEqual([]);
    const kh = keHoachTuDong(ds, lich, mocVN(NGAY, "22:05"));
    expect(kh.map((v) => v.id)).toEqual([ds[1].id, ds[2].id, ds[3].id]);
    expect(kh[0]).toMatchObject({ khiTrangThai: "nhap", sua: { trang_thai: "xong" } });
    expect(kh[1]).toMatchObject({ khiTrangThai: "cho_nhan", sua: { trang_thai: "xong", nguoi_nhan: "b" } });
    expect(kh[1].sua).not.toHaveProperty("hoan_tat_luc");
    expect(kh[2].sua).toMatchObject({ trang_thai: "xong", nguoi_nhan: "b" });
  });

  it("phiếu tự đóng nhận ra được; nhân viên không sửa sau 22:00", () => {
    const p = phieu({ trang_thai: "xong", hoan_tat_luc: mocVN(NGAY, "22:00").toISOString() });
    expect(laTuDong(p)).toBe(true);
    expect(laTuDong({ ...p, hoan_tat_luc: mocVN(NGAY, "21:50").toISOString() })).toBe(false);
    const nhap = phieu({});
    expect(phieuConSua(nhap, "a", mocVN(NGAY, "21:59"))).toBe(true);
    expect(phieuConSua(nhap, "a", mocVN(NGAY, "22:00"))).toBe(false);
  });
});

describe("Ai cần nhắc", () => {
  const tien0 = { tien_mat_pos: 0, the_pos: 0, chuyen_khoan_pos: 0, vi_khac_pos: 0, hoan_tien_pos: 0 };
  it("phiếu nháp, chưa có kết ca, kết ca tiền 0; bỏ tài khoản thử", () => {
    const lich: CaLichTruc[] = [{ ngay: NGAY, vai: "ket_ca", nhan_vien_id: "b", ghi_chu: null }];
    const chuaKet = canNhac(NGAY, [phieu({ loai: "mo_ca", nguoi_lap: "a" })], [], lich);
    expect([...chuaKet]).toEqual([
      ["a", ["Phiếu Mở ca chưa hoàn tất"]],
      ["b", ["Chưa lập phiếu Kết ca"]],
    ]);
    const ket = phieu({ trang_thai: "xong", hoan_tat_luc: "x", nguoi_lap: "c" });
    expect([...canNhac(NGAY, [ket], [{ phieu_id: ket.id, ...tien0 }], lich)]).toEqual([
      ["c", ["Phiếu Kết ca chưa có tiền (đang là 0đ)"]],
    ]);
    expect(canNhac(NGAY, [ket], [{ phieu_id: ket.id, ...tien0, the_pos: 100 }], lich).size).toBe(0);
    expect(canNhac(NGAY, [ket], [], lich, (id) => id === "c").size).toBe(0);
  });

  it("email ngắn, ghi rõ email tự động không trả lời", () => {
    const e = taoEmailNhacDongCa({ to: "x@y.z", ten: "Ý", ngay: "12/12", viec: ["Phiếu Kết ca chưa hoàn tất"] });
    expect(e.subject).toBe("[VIVE] Nhắc đóng ca 12/12");
    expect(e.text).toContain("Đây là email tự động, vui lòng không trả lời.");
    expect(e.html).toContain("Phiếu Kết ca chưa hoàn tất");
  });
});

describe("Chạy trên kho tạm", () => {
  it("21:20 gửi nhắc 1 lần; 22:00 kết ca nháp tự xong, giữ tiền đã lưu; sau đó chỉ quản trị sửa", async () => {
    await moCaXongTam();
    const ket = chacChan(await A.actionTaoPhieu(NV_A, { loai: "ket_ca" }));
    // Tiền nháp tự lưu lên server (không chỉ ở máy)
    chacChan(await A.actionLuuTien(NV_A, ket.id, { the_pos: 2_500_000, tien_mat_pos: 500_000 }));
    const kho = layKhoCa();

    luc("21:10");
    expect(await guiNhacDongCa(kho)).toEqual({ gui: 0, loi: 0 });
    luc("21:20");
    expect(await guiNhacDongCa(kho)).toEqual({ gui: 1, loi: 0 });
    const mail = layDanhSachEmailDev();
    expect(mail).toHaveLength(1);
    expect(mail[0].to).toBe("booth@vive.vn");
    expect(mail[0].text).toContain("Phiếu Kết ca chưa hoàn tất");
    luc("21:35");
    expect(await guiNhacDongCa(kho)).toEqual({ gui: 0, loi: 0 });

    luc("21:59");
    expect(await dongPhieuQuaHan(kho)).toBe(0);
    luc("22:00");
    chacChan(await A.actionHomNayCa(NV_A)); // mở app cũng tự đóng
    const p = (await kho.layPhieu(ket.id))!;
    expect(p.trang_thai).toBe("xong");
    expect(laTuDong(p)).toBe(true);
    expect(await kho.layTien(ket.id)).toMatchObject({ the_pos: 2_500_000, tien_mat_pos: 500_000 });

    expect(await A.actionLuuTien(NV_A, ket.id, { the_pos: 1 })).toMatchObject({ ok: false, ma: "khong_quyen" });
    expect(await A.actionTaoPhieu(NV_A, { loai: "ket_ca" })).toMatchObject({ ok: false, ma: "khong_quyen" });
    chacChan(await A.actionQuanTriSuaPhieu(QT, ket.id, { tien: { the_pos: 2_600_000 } }));
    expect(await kho.layTien(ket.id)).toMatchObject({ the_pos: 2_600_000 });
  });

  it("giao ca chưa ai nhận: 22:00 mặc định người trực kết ca nhận", async () => {
    await moCaXongTam();
    const g = chacChan(await A.actionTaoPhieu(NV_A, { loai: "giao_ca", checklist: await checklistDu("giao_ca") }));
    const kho = layKhoCa();
    await kho.luuLichTruc([NGAY], [{ ngay: NGAY, vai: "ket_ca", nhan_vien_id: "dev-kho", ghi_chu: null }], "dev");
    chacChan(await A.actionGiaoCa(NV_A, g.id));
    luc("22:01");
    expect(await dongPhieuQuaHan(kho)).toBe(1);
    expect(await kho.layPhieu(g.id)).toMatchObject({ trang_thai: "xong", nguoi_nhan: "dev-kho" });
    expect(await A.actionNhanCa(NV_B, g.id)).toMatchObject({ ok: false });
  });

  it("mỗi người nhận đúng tên mình và chỉ việc của mình", async () => {
    const kho = layKhoCa();
    // A còn nháp Mở ca; B trực kết ca theo lịch nhưng chưa lập Kết ca
    await kho.taoPhieu({ ngay: NGAY, loai: "mo_ca", nguoi_lap: "dev-nv", checklist: {}, vat_tu: {}, ghi_chu: null, thay_cho: null });
    await kho.luuLichTruc([NGAY], [{ ngay: NGAY, vai: "ket_ca", nhan_vien_id: "dev-kho", ghi_chu: null }], "dev");
    luc("21:15");
    expect(await guiNhacDongCa(kho)).toEqual({ gui: 2, loi: 0 });
    const mail = layDanhSachEmailDev();
    const cua = (to: string) => mail.find((m) => m.to === to)!;
    expect(cua("booth@vive.vn").text).toContain("Chào Quầy VIVE (thử),");
    expect(cua("booth@vive.vn").text).toContain("- Phiếu Mở ca chưa hoàn tất");
    expect(cua("booth@vive.vn").text).not.toContain("Chưa lập phiếu Kết ca");
    expect(cua("kho@vive.vn").text).toContain("Chào Kho VIVE (thử),");
    expect(cua("kho@vive.vn").text).toContain("- Chưa lập phiếu Kết ca");
    expect(cua("kho@vive.vn").text).not.toContain("Mở ca chưa hoàn tất");
    expect(mail.some((m) => m.to === "admin@vive.vn")).toBe(false);
  });
});

describe("Quản trị gửi mail nhắc thử cho chính mình", () => {
  it("chỉ gửi tới email người bấm, đúng tên; nhân viên không dùng được", async () => {
    const kq = await actionGuiMailNhacThu(QT);
    expect(kq).toMatchObject({ ok: true, data: { to: "admin@vive.vn", dev: true } });
    const mail = layDanhSachEmailDev();
    expect(mail).toHaveLength(1);
    expect(mail[0].to).toBe("admin@vive.vn");
    expect(mail[0].subject).toBe("[THỬ] [VIVE] Nhắc đóng ca 12/12");
    expect(mail[0].text).toContain("Chào Quản trị VIVE (thử),");
    expect(await actionGuiMailNhacThu(NV_A)).toMatchObject({ ok: false, ma: "khong_quyen" });
    expect(layDanhSachEmailDev()).toHaveLength(1);
  });
});
