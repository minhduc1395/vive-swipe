import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as A from "@/app/nhan-vien/ca/actions";
import { KhoCaTam, datLaiKhoCaTam, layKhoCa } from "@/lib/ca/kho-ca";
import { dongMoiNhat } from "@/lib/ca/tinh";
import type { CaPhieu, GiaTriChecklist, LoaiPhieu } from "@/lib/ca/types";
import { moCaXongTam } from "./ca-tro-giup";

const NV_A = "thu:nhan_vien"; // id dev-nv
const NV_B = "thu:kho"; // id dev-kho
const QT = "thu:quan_tri"; // id dev
const SP = "LOPOE-CF";
const BAT_DAU = new Date("2026-12-11T02:00:00.000Z"); // 09:00 giờ VN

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
  for (const m of muc) {
    if (!m.bat_buoc) continue;
    kq[String(m.id)] = m.kieu === "ghi_chu" ? "ok" : m.kieu === "so" ? 1 : true;
  }
  return kq;
}

async function phieuGiaoCaChoNhan(): Promise<CaPhieu> {
  await moCaXongTam(); // #206: chỉ người đang trong ca giao ca được
  const p = chacChan(
    await A.actionTaoPhieu(NV_A, { loai: "giao_ca", checklist: await checklistDu("giao_ca") }),
  );
  return chacChan(await A.actionGiaoCa(NV_A, p.id));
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

describe("WEB-023 J1 · kho tạm + Server Actions app Ca", () => {
  it("BOD 12/12: tên người nhập cho dòng Đã nhập; id lạ → Nhân viên", async () => {
    expect(await A.actionTenNguoi(null, ["dev-nv"])).toMatchObject({ ok: false, ma: "chua_dang_nhap" });
    expect(chacChan(await A.actionTenNguoi(NV_B, ["dev-nv", "khong-co"]))).toEqual({
      "dev-nv": "Quầy VIVE (thử)",
      "khong-co": "Nhân viên",
    });
    expect(await A.actionTenNguoi(NV_B, "x" as never)).toMatchObject({ ok: false, ma: "khong_hop_le" });
  });

  it("máy test dùng kho tạm", () => {
    expect(layKhoCa().loai).toBe("tam");
  });

  it("giao ca → chờ nhận → người khác nhận ca; người giao tự nhận bị từ chối", async () => {
    const p = await phieuGiaoCaChoNhan();
    expect(p.trang_thai).toBe("cho_nhan");
    expect(p.nguoi_lap).toBe("dev-nv");
    expect(p.hoan_tat_luc).toBeTruthy();

    const tuNhan = await A.actionNhanCa(NV_A, p.id);
    expect(tuNhan).toMatchObject({ ok: false, ma: "khong_quyen" });
    const tuBaoLech = await A.actionBaoLech(NV_A, p.id, "thiếu tiền");
    expect(tuBaoLech).toMatchObject({ ok: false, ma: "khong_quyen" });

    // Nhận ca sau 40 phút vẫn được (phiếu chờ nhận không khóa bước nhận)
    troiQua(40 * 60_000);
    const nhan = chacChan(await A.actionNhanCa(NV_B, p.id));
    expect(nhan).toMatchObject({ trang_thai: "xong", nguoi_nhan: "dev-kho", nguoi_lap: "dev-nv" });
    expect(nhan.nhan_luc).toBeTruthy();

    // Không nhận lần 2
    expect(await A.actionNhanCa(QT, p.id)).toMatchObject({ ok: false, ma: "khong_hop_le" });
  });

  it("báo lệch không lý do bị từ chối; có lý do thì bao_lech", async () => {
    const p = await phieuGiaoCaChoNhan();
    expect(await A.actionBaoLech(NV_B, p.id, "")).toMatchObject({ ok: false, ma: "khong_hop_le" });
    expect(await A.actionBaoLech(NV_B, p.id, "   ")).toMatchObject({
      ok: false,
      ma: "khong_hop_le",
    });
    const lech = chacChan(await A.actionBaoLech(NV_B, p.id, "Két thiếu 50.000đ"));
    expect(lech).toMatchObject({
      trang_thai: "bao_lech",
      nguoi_nhan: "dev-kho",
      ly_do_lech: "Két thiếu 50.000đ",
    });
  });

  it("mở ca chưa đủ mục bắt buộc thì không hoàn tất; đủ thì xong", async () => {
    const p = chacChan(await A.actionTaoPhieu(NV_A, { loai: "mo_ca" }));
    expect(p.trang_thai).toBe("nhap");
    const thieu = await A.actionHoanTatPhieu(NV_A, p.id);
    expect(thieu).toMatchObject({ ok: false, ma: "khong_hop_le" });

    const du = await checklistDu("mo_ca");
    const motMuc = Object.keys(du)[0];
    chacChan(await A.actionLuuNhapPhieu(NV_A, p.id, { checklist: { ...du, [motMuc]: false } }));
    expect(await A.actionHoanTatPhieu(NV_A, p.id)).toMatchObject({ ok: false, ma: "khong_hop_le" });

    chacChan(await A.actionLuuNhapPhieu(NV_A, p.id, { checklist: du, ghi_chu: "Mở ca" }));
    // Người khác không hoàn tất phiếu của mình
    expect(await A.actionHoanTatPhieu(NV_B, p.id)).toMatchObject({ ok: false, ma: "khong_quyen" });
    const xongP = chacChan(await A.actionHoanTatPhieu(NV_A, p.id));
    expect(xongP).toMatchObject({ trang_thai: "xong", ghi_chu: "Mở ca" });

    // Trong 15 phút sau hoàn tất còn sửa; quá 15 phút mà người lập vẫn đang trong ca thì vẫn sửa (BOD 17/12,
    // khoá 15 phút khi đã giao ca: tests/ca-sua-trong-ca.test.ts)
    troiQua(15 * 60_000);
    chacChan(await A.actionLuuNhapPhieu(NV_A, p.id, { ghi_chu: "Sửa kịp" }));
    troiQua(1000);
    expect(chacChan(await A.actionLuuNhapPhieu(NV_A, p.id, { ghi_chu: "Trễ" })).ghi_chu).toBe("Trễ");

    // Lập phiếu mới thay phiếu đã khóa
    const moi = chacChan(await A.actionTaoPhieu(NV_A, { loai: "mo_ca", thay_cho: p.id }));
    expect(moi.thay_cho).toBe(p.id);
    expect(await A.actionTaoPhieu(NV_A, { loai: "ket_ca", thay_cho: p.id })).toMatchObject({
      ok: false,
      ma: "khong_hop_le",
    });
  });

  it("tiền (BOD 09/12): không còn chặn lệch két; lưu tổng tiền mặt + hoá đơn đỏ; phiếu cũ mệnh giá vẫn đọc", async () => {
    await moCaXongTam();
    const p = chacChan(
      await A.actionTaoPhieu(NV_A, { loai: "ket_ca", checklist: await checklistDu("ket_ca") }),
    );
    // Lệch so với sổ, không lý do: vẫn lưu được
    const tien = chacChan(
      await A.actionLuuTien(NV_A, p.id, {
        tien_mat_pos: 2_000_000,
        the_pos: 500_000,
        tien_mat_thuc: 3_400_000,
        hoa_don_do: "2 hoá đơn: 0001, 0002",
      }),
    );
    expect(tien).toMatchObject({
      tien_mat_thuc: 3_400_000,
      hoa_don_do: "2 hoá đơn: 0001, 0002",
      the_pos: 500_000,
    });
    // Gộp với bản đã lưu; hoá đơn đỏ để trống được
    const sua = chacChan(await A.actionLuuTien(NV_A, p.id, { hoa_don_do: "", tien_mat_thuc: 3_000_000 }));
    expect(sua).toMatchObject({ tien_mat_thuc: 3_000_000, hoa_don_do: null, the_pos: 500_000 });
    expect(await A.actionLuuTien(NV_A, p.id, { hoa_don_do: "x".repeat(501) })).toMatchObject({
      ok: false,
      ma: "khong_hop_le",
    });
    // Phiếu cũ gửi mệnh giá: vẫn ra tiền mặt thực
    const cu = chacChan(await A.actionLuuTien(NV_A, p.id, { menh_gia: { "500000": 6 } }));
    expect(cu.tien_mat_thuc).toBe(3_000_000);

    // Người khác không ghi tiền phiếu của mình
    expect(await A.actionLuuTien(NV_B, p.id, { tien_nop: 1 })).toMatchObject({
      ok: false,
      ma: "khong_quyen",
    });
    // Số âm / số lẻ bị từ chối
    expect(await A.actionLuuTien(NV_A, p.id, { the_pos: -1 })).toMatchObject({ ma: "khong_hop_le" });
    expect(await A.actionLuuTien(NV_A, p.id, { the_pos: 1.5 })).toMatchObject({ ma: "khong_hop_le" });

    chacChan(await A.actionHoanTatPhieu(NV_A, p.id));
  });

  it("có sai sót kèm ảnh Drive: tối đa 10, chỉ nhận `drive:<id>`, không trùng", async () => {
    const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(50, 1)]).toString("base64");
    const p = await phieuGiaoCaChoNhan();
    const refs: string[] = [];
    for (let i = 1; i <= 2; i++) {
      const a = chacChan(await A.actionTaiAnhCa(NV_B, jpeg, { loai: "ban-giao", ma: p.id, thuTu: i }));
      expect(a.duongDan).toMatch(/^drive:[A-Za-z0-9_-]+$/);
      expect(a.link).toMatch(/^https:\/\/drive\.google\.com\/file\/d\//);
      refs.push(a.duongDan);
    }
    expect(await A.actionBaoLech(NV_B, p.id, "Thiếu tiền", ["2026-12-11/hang-loi/x.jpg"])).toMatchObject({
      ok: false,
      ma: "khong_hop_le",
    });
    expect(await A.actionBaoLech(NV_B, p.id, "Thiếu tiền", [refs[0], refs[0]])).toMatchObject({
      ok: false,
      ma: "khong_hop_le",
    });
    const nhieu = Array.from({ length: 11 }, (_, i) => `drive:anh-so-${i}-abcdef`);
    expect(await A.actionBaoLech(NV_B, p.id, "Thiếu tiền", nhieu)).toMatchObject({
      ok: false,
      ma: "khong_hop_le",
    });
    // Chưa có gì đổi sau các lần bị từ chối
    expect((await layKhoCa().layPhieu(p.id))?.trang_thai).toBe("cho_nhan");

    const lech = chacChan(await A.actionBaoLech(NV_B, p.id, "Thiếu tiền", refs));
    expect(lech).toMatchObject({ trang_thai: "bao_lech", ly_do_lech: "Thiếu tiền", anh: refs });
    expect((await layKhoCa().layPhieu(p.id))?.anh).toEqual(refs);
  });

  it("dòng đếm: sửa trong 15 phút (đúng mốc 15:00 vẫn được), quá hạn bị từ chối, nhập lần mới có thay_cho", async () => {
    await moCaXongTam(); // #207: chỉ người đang trong ca ghi tồn hàng
    const d = chacChan(
      await A.actionThemDong(NV_A, "ca_dem_hang", {
        phieu_id: null,
        che_do: "ke",
        san_pham_id: SP,
        so_luong: 5,
      }),
    );
    expect(d).toMatchObject({ nguoi: "dev-nv", thay_cho: null, so_luong: 5, ngay: "2026-12-11" });

    troiQua(10 * 60_000);
    const sua = chacChan(await A.actionSuaDong(NV_A, "ca_dem_hang", d.id, { so_luong: 6 }));
    expect(sua).toMatchObject({ so_luong: 6, che_do: "ke", luc: d.luc });
    expect(sua.sua_luc).toBeTruthy();

    // Người khác không sửa dòng của mình
    expect(await A.actionSuaDong(NV_B, "ca_dem_hang", d.id, { so_luong: 1 })).toMatchObject({
      ok: false,
      ma: "khong_quyen",
    });

    troiQua(5 * 60_000); // đúng 15:00
    chacChan(await A.actionSuaDong(NV_A, "ca_dem_hang", d.id, { so_luong: 7 }));

    troiQua(1000);
    expect(await A.actionSuaDong(NV_A, "ca_dem_hang", d.id, { so_luong: 8 })).toEqual({
      ok: false,
      ma: "qua_15_phut",
      loi: "Đã quá 15 phút, hãy nhập lần mới",
    });

    const moi = chacChan(
      await A.actionNhapLanMoi(NV_A, "ca_dem_hang", d.id, {
        phieu_id: null,
        che_do: "ke",
        san_pham_id: SP,
        so_luong: 8,
      }),
    );
    expect(moi.thay_cho).toBe(d.id);
    expect(moi.id).not.toBe(d.id);

    // Dòng cũ đã có bản mới: không nhập lần mới lần nữa từ dòng cũ
    expect(
      await A.actionNhapLanMoi(NV_A, "ca_dem_hang", d.id, {
        phieu_id: null,
        che_do: "ke",
        san_pham_id: SP,
        so_luong: 9,
      }),
    ).toMatchObject({ ok: false, ma: "khong_hop_le" });

    const ds = chacChan(await A.actionDongHomNay(NV_B, "ca_dem_hang"));
    expect(ds).toHaveLength(2); // dòng cũ giữ làm lịch sử
    expect(dongMoiNhat(ds).map((x) => [x.id, x.so_luong])).toEqual([[moi.id, 8]]);
  });

  it("BOD 13/12: giao giữa ca không đếm sản phẩm; mở ca, kết ca và đếm riêng vẫn đếm được", async () => {
    await moCaXongTam();
    const dem = (phieu_id: string | null) =>
      A.actionThemDong(NV_A, "ca_dem_hang", { phieu_id, che_do: "ke", san_pham_id: SP, so_luong: 3 });

    const giao = chacChan(await A.actionTaoPhieu(NV_A, { loai: "giao_ca" }));
    expect(await dem(giao.id)).toEqual({
      ok: false,
      ma: "khong_hop_le",
      loi: "Giao ca không cần đếm sản phẩm. Chỉ đếm lúc mở ca và kết ca.",
    });
    // Nhập lần mới cũng không chuyển được dòng đếm sang phiếu giao ca
    const rieng = chacChan(await dem(null));
    expect(
      await A.actionNhapLanMoi(NV_A, "ca_dem_hang", rieng.id, {
        phieu_id: giao.id,
        che_do: "ke",
        san_pham_id: SP,
        so_luong: 4,
      }),
    ).toMatchObject({ ok: false, ma: "khong_hop_le" });
    expect(chacChan(await A.actionDongHomNay(NV_A, "ca_dem_hang"))).toHaveLength(1);

    // Kết ca vẫn đếm gắn phiếu như cũ
    const ket = chacChan(await A.actionTaoPhieu(NV_A, { loai: "ket_ca" }));
    expect(chacChan(await dem(ket.id))).toMatchObject({ phieu_id: ket.id, so_luong: 3 });
  });

  it("BOD 13/12: mở ca vẫn đếm gắn phiếu (bước 02)", async () => {
    const mo = chacChan(await A.actionTaoPhieu(NV_A, { loai: "mo_ca" }));
    expect(
      chacChan(
        await A.actionThemDong(NV_A, "ca_dem_hang", {
          phieu_id: mo.id,
          che_do: "ke",
          san_pham_id: SP,
          so_luong: 5,
        }),
      ),
    ).toMatchObject({ phieu_id: mo.id, so_luong: 5 });
  });

  it("kho tạm chặn đổi người / giờ / thay_cho như trigger DB", async () => {
    await moCaXongTam();
    const kho = layKhoCa();
    const d = chacChan(
      await A.actionThemDong(NV_A, "ca_xuat_nhap_kho", {
        chieu: "ra_ke",
        san_pham_id: SP,
        so_luong: 2,
        ghi_chu: "Kho chưa kiểm kê", // #207: ra kệ > Kho phải có ghi chú
      }),
    );
    await expect(kho.suaDong("ca_xuat_nhap_kho", d.id, { nguoi: "khac" })).rejects.toThrow(
      /CA_KHONG_DOI_DUOC/,
    );
    await expect(kho.suaDong("ca_xuat_nhap_kho", d.id, { thay_cho: 99 })).rejects.toThrow(
      /CA_KHONG_DOI_DUOC/,
    );
    troiQua(16 * 60_000);
    await expect(kho.suaDong("ca_xuat_nhap_kho", d.id, { so_luong: 3 })).rejects.toThrow(
      /CA_QUA_15_PHUT/,
    );
  });

  it("xuất nhập kho, hàng lỗi: kiểm dữ liệu", async () => {
    await moCaXongTam();
    expect(
      await A.actionThemDong(NV_A, "ca_xuat_nhap_kho", {
        chieu: "ra_ke",
        san_pham_id: SP,
        so_luong: 0,
        ghi_chu: null,
      }),
    ).toMatchObject({ ok: false, ma: "khong_hop_le" });
    expect(
      await A.actionThemDong(NV_A, "ca_hang_loi", {
        san_pham_id: SP,
        so_luong: 1,
        loai: "loi_nsx",
        anh_path: null,
        so_hoa_don: null,
        ghi_chu: null,
      }),
    ).toMatchObject({ ok: false, ma: "khong_hop_le" });
    const loi = chacChan(
      await A.actionThemDong(NV_A, "ca_hang_loi", {
        san_pham_id: SP,
        so_luong: 1,
        loai: "khach_tra",
        anh_path: null,
        so_hoa_don: "HD001",
        ghi_chu: "Khách đổi",
      }),
    );
    expect(loi).toMatchObject({ loai: "khach_tra", nguoi: "dev-nv" });
    // Bảng lạ bị từ chối
    expect(
      await A.actionThemDong(NV_A, "ca_nhat_ky" as never, { san_pham_id: SP } as never),
    ).toMatchObject({ ok: false, ma: "khong_hop_le" });
  });

  it("Hôm nay: phiếu trong ngày, ghi chú đầu ca, đếm đơn giữ hàng chờ", async () => {
    chacChan(await A.actionTaoPhieu(NV_A, { loai: "mo_ca" }));
    chacChan(await A.actionLuuGhiChuDauCa(QT, "KM LOPOE mua 2 tặng 1"));
    const hn = chacChan(await A.actionHomNayCa(NV_B));
    expect(hn.ngay).toBe("2026-12-11");
    expect(hn.phieu).toHaveLength(1);
    expect(hn.ghiChuDauCa).toBe("KM LOPOE mua 2 tặng 1");
    expect(typeof hn.soDonGiuHangCho).toBe("number");
  });

  it("action quản trị từ chối vai trò nhan_vien và kho", async () => {
    expect(await A.actionLuuGhiChuDauCa(NV_A, "x")).toMatchObject({ ok: false, ma: "khong_quyen" });
    expect(await A.actionLuuGhiChuDauCa(NV_B, "x")).toMatchObject({ ok: false, ma: "khong_quyen" });
    expect(await layKhoCa().layNgay("2026-12-11")).toBeNull();
  });

  it("không có phiên nhân viên: mọi action trả lỗi, không đọc/ghi kho", async () => {
    // Tạo sẵn dữ liệu để có id thật
    await moCaXongTam();
    const p = chacChan(await A.actionTaoPhieu(NV_A, { loai: "giao_ca" }));
    const d = chacChan(
      await A.actionThemDong(NV_A, "ca_dem_hang", {
        phieu_id: null,
        che_do: "kho",
        san_pham_id: SP,
        so_luong: 1,
      }),
    );
    const truoc = JSON.stringify(globalThis.__VIVE_CA_DEV__, (_k, v) =>
      v instanceof Map ? [...v.entries()] : v,
    );
    const spies = Object.getOwnPropertyNames(KhoCaTam.prototype)
      .filter((k) => k !== "constructor")
      .map((k) => vi.spyOn(KhoCaTam.prototype as never, k as never));

    const dong = { phieu_id: null, che_do: "kho" as const, san_pham_id: SP, so_luong: 2 };
    for (const token of [null, "", "sai-token"]) {
      const t = token as string | null;
      const ds: Array<A.KetQuaCa<unknown>> = [
        await A.actionHomNayCa(t),
        await A.actionMucChecklist(t, "mo_ca"),
        await A.actionTimSanPhamCa(t, "lopoe"),
        await A.actionTaoPhieu(t, { loai: "mo_ca" }),
        await A.actionLuuNhapPhieu(t, p.id, { ghi_chu: "x" }),
        await A.actionHoanTatPhieu(t, p.id),
        await A.actionGiaoCa(t, p.id),
        await A.actionNhanCa(t, p.id),
        await A.actionBaoLech(t, p.id, "x"),
        await A.actionLuuTien(t, p.id, { the_pos: 1 }),
        await A.actionLayTien(t, p.id),
        await A.actionThemDong(t, "ca_dem_hang", dong),
        await A.actionSuaDong(t, "ca_dem_hang", d.id, { so_luong: 3 }),
        await A.actionNhapLanMoi(t, "ca_dem_hang", d.id, dong),
        await A.actionDongHomNay(t, "ca_dem_hang"),
        await A.actionLuuGhiChuDauCa(t, "x"),
      ];
      for (const kq of ds) {
        expect(kq.ok).toBe(false);
        if (!kq.ok) expect(["chua_dang_nhap", "khong_quyen"]).toContain(kq.ma);
      }
    }
    for (const s of spies) expect(s).not.toHaveBeenCalled();
    expect(
      JSON.stringify(globalThis.__VIVE_CA_DEV__, (_k, v) =>
        v instanceof Map ? [...v.entries()] : v,
      ),
    ).toBe(truoc);
  });

  it("không có Server Action / hàm kho nào xóa dòng", () => {
    const goc = path.resolve(__dirname, "..");
    const actions = fs.readFileSync(path.join(goc, "app/nhan-vien/ca/actions.ts"), "utf8");
    const kho = fs.readFileSync(path.join(goc, "lib/ca/kho-ca.ts"), "utf8");
    for (const src of [actions, kho]) expect(src).not.toMatch(/\.rpc\(/);
    expect(actions).not.toMatch(/\.delete\(/);
    // #206: ngoại lệ duy nhất là bảng cấu hình `ca_lich_truc` (quản trị thay lịch cả ngày; DB có
    // policy xoá cho quản trị và trigger nhật ký). Mọi bảng dữ liệu ca vẫn không xoá dòng.
    const xoa = kho.match(/from\("([a-z_]+)"\)\s*\.delete\(/g) ?? [];
    expect(xoa).toEqual(['from("ca_lich_truc").delete(']);
    // `.delete()` của Supabase không có tham số (khác `Map.delete(khóa)` của kho tạm)
    expect(kho.match(/\.delete\(\)/g)).toHaveLength(1);
    const tenAction = Object.keys(A);
    expect(tenAction.length).toBeGreaterThan(10);
    // `actionHuyPhieuNhap` (#206) chỉ đổi trạng thái phiếu nháp sang `huy`, không xoá dòng
    for (const ten of tenAction.filter((t) => t !== "actionHuyPhieuNhap"))
      expect(ten).not.toMatch(/xoa|delete|remove|huy/i);
    for (const ten of Object.getOwnPropertyNames(KhoCaTam.prototype))
      expect(ten).not.toMatch(/xoa|delete|remove/i);
  });
});
