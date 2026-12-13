import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAN_PHAM } from "@/lib/data";
import * as A from "@/app/nhan-vien/ca/actions";
import { datLaiKhoCaTam } from "@/lib/ca/kho-ca";
import { moCaXongTam } from "./ca-tro-giup";
import { khoaMenhGiaLa } from "@/lib/ca/tinh";
import {
  SO_GOI_Y_NHAP,
  danhSachDaNhap,
  docSoLuong,
  dongConSua,
  dongCuaMan,
  donViDem,
  lanNhapCuoi,
  nhacDonVi,
  soSanPhamDaDem,
  tenNoiNhap,
  timSanPhamNhap,
  type DongNhapToiThieu,
} from "@/lib/ca/nhap-hang";

const NV_A = "thu:nhan_vien"; // dev-nv
const NV_B = "thu:kho"; // dev-kho
const QT = "thu:quan_tri"; // dev
const SP = "LOPOE-CF";
const BAT_DAU = new Date("2026-12-11T02:00:00.000Z");

function chacChan<T>(kq: A.KetQuaCa<T>): T {
  if (!kq.ok) throw new Error(`Mong ok, nhận ${kq.ma}: ${kq.loi}`);
  return kq.data;
}

const spTheoTen = (doan: string) => {
  const sp = SAN_PHAM.find((s) => s.ten_hien_thi.includes(doan));
  if (!sp) throw new Error(`Không có sản phẩm ${doan}`);
  return sp;
};

describe("WEB-023 J3 · tìm sản phẩm khi nhập", () => {
  it("dưới 2 ký tự: rỗng", () => {
    expect(timSanPhamNhap(SAN_PHAM, "")).toEqual([]);
    expect(timSanPhamNhap(SAN_PHAM, " d ")).toEqual([]);
  });

  it('gõ "dermal" ra mọi sản phẩm Dermal, sắp theo tên, có ảnh + barcode', () => {
    const dermal = SAN_PHAM.filter((s) => s.thuong_hieu === "Dermal");
    const kq = timSanPhamNhap(SAN_PHAM, "dermal");
    expect(kq.map((s) => s.id).sort()).toEqual(dermal.map((s) => s.id).sort());
    const ten = kq.map((s) => s.ten_hien_thi);
    expect(ten).toEqual([...ten].sort((a, b) => a.localeCompare(b, "vi", { sensitivity: "base" })));
    for (const s of kq) {
      expect(s.anh).toBeTruthy();
      expect(s.barcode).toBeTruthy();
    }
    expect(timSanPhamNhap(SAN_PHAM, "DERMAL").length).toBe(dermal.length);
  });

  it("gõ đúng tên nhãn có hơn 12 sản phẩm: hiện hết (cuộn được)", () => {
    const sf = SAN_PHAM.filter((s) => s.thuong_hieu === "SKINFOOD");
    expect(sf.length).toBeGreaterThan(SO_GOI_Y_NHAP);
    expect(timSanPhamNhap(SAN_PHAM, "skinfood").length).toBe(sf.length);
  });

  it('"lopoe amp" ra đúng ampoule; "dermal avo" ra Avocado', () => {
    const amp = timSanPhamNhap(SAN_PHAM, "lopoe amp");
    expect(amp).toHaveLength(1);
    expect(amp[0].ten_hien_thi).toContain("Ampoule");
    const ava = timSanPhamNhap(SAN_PHAM, "dermal avo");
    expect(ava.map((s) => s.ten_hien_thi)).toEqual([expect.stringContaining("Avocado")]);
  });

  it("có dấu / không dấu như nhau; tìm phần tên; tối đa 12", () => {
    const khong = timSanPhamNhap(SAN_PHAM, "sua rua mat lopoe").map((s) => s.id);
    expect(khong).toContain(SP);
    expect(timSanPhamNhap(SAN_PHAM, "SỮA RỬA MẶT lopoe").map((s) => s.id)).toEqual(khong);
    expect(timSanPhamNhap(SAN_PHAM, "mặt nạ").length).toBe(SO_GOI_Y_NHAP);
  });

  it("tìm theo barcode đầy đủ hoặc một phần", () => {
    const sp = spTheoTen("Avocado");
    expect(timSanPhamNhap(SAN_PHAM, sp.barcode!).map((s) => s.id)).toEqual([sp.id]);
    expect(timSanPhamNhap(SAN_PHAM, sp.barcode!.slice(-6)).map((s) => s.id)).toContain(sp.id);
  });

  it("nhãn bắt đầu bằng từ gõ lên trước", () => {
    const kq = timSanPhamNhap(SAN_PHAM, "derma");
    const dauTien = kq.findIndex((s) => !s.thuong_hieu.toLowerCase().startsWith("derma"));
    expect(kq[0].thuong_hieu.toLowerCase().startsWith("derma")).toBe(true);
    if (dauTien >= 0)
      expect(kq.slice(dauTien).every((s) => !s.thuong_hieu.toLowerCase().startsWith("derma"))).toBe(true);
  });
});

describe("WEB-023 J3 · đơn vị đếm", () => {
  it("mặt nạ giấy đếm theo cái, mặt nạ hũ theo hũ, còn lại sp", () => {
    expect(donViDem(spTheoTen("Avocado"))).toBe("cái"); // Dermal 1 miếng
    expect(donViDem(spTheoTen("Cica Calming Melting"))).toBe("cái"); // Uniura hộp 4 miếng
    expect(donViDem(spTheoTen("Hyaluronic Capsule Mask"))).toBe("cái"); // Rep!el 25ml/4ea
    expect(donViDem(spTheoTen("PDRN Pink Collagen Gel Mask"))).toBe("cái"); // Medicube, quy cách trống
    expect(donViDem(spTheoTen("Apricot Food Mask"))).toBe("hũ"); // SKINFOOD 120g
    expect(donViDem(spTheoTen("Yuja C Vita Daily Mask"))).toBe("hũ"); // 270g
    expect(donViDem(spTheoTen("Better Balance Ampoule"))).toBe("sp"); // serum
    expect(donViDem({ danh_muc: "mat-na", quy_cach: "100 ml" })).toBe("hũ");
    expect(donViDem({ danh_muc: "tinh-chat", quy_cach: "1 miếng" })).toBe("sp");
  });

  it("nhắc đếm từng miếng chỉ khi đơn vị là cái", () => {
    expect(nhacDonVi("cái")).toBe("Đếm từng miếng, hộp 4 miếng = 4 cái");
    expect(nhacDonVi("hũ")).toBeNull();
    expect(nhacDonVi("sp")).toBeNull();
  });
});

describe("WEB-023 J3 · ô số và danh sách Đã nhập", () => {
  it("ô số: trống không hợp lệ, 0 hợp lệ khi đếm, từ 1 với bảng khác", () => {
    expect(docSoLuong("", "ca_dem_hang")).toBeNull();
    expect(docSoLuong("  ", "ca_dem_hang")).toBeNull();
    expect(docSoLuong("0", "ca_dem_hang")).toBe(0);
    expect(docSoLuong("12", "ca_dem_hang")).toBe(12);
    expect(docSoLuong("0", "ca_xuat_nhap_kho")).toBeNull();
    expect(docSoLuong("0", "ca_hang_loi")).toBeNull();
    expect(docSoLuong("3", "ca_hang_loi")).toBe(3);
    expect(docSoLuong("1.5", "ca_dem_hang")).toBeNull();
    expect(docSoLuong("-1", "ca_dem_hang")).toBeNull();
  });

  const d = (id: number, sp: string, luc: string, thay: number | null = null, x: Partial<DongNhapToiThieu> = {}) =>
    ({ id, san_pham_id: sp, so_luong: id, nguoi: "dev-nv", luc, thay_cho: thay, che_do: "ke", phieu_id: "P1", ...x }) as DongNhapToiThieu;

  it("mới nhất lên đầu, dòng bị thay biết dòng thay nó; đếm sản phẩm theo dòng mới nhất", () => {
    const ds = [
      d(1, "A", "2026-12-11T02:00:00Z"),
      d(2, "B", "2026-12-11T02:01:00Z"),
      d(3, "A", "2026-12-11T02:30:00Z", 1),
    ];
    const kq = danhSachDaNhap(ds);
    expect(kq.map((x) => x.dong.id)).toEqual([3, 2, 1]);
    expect(kq[2].thayBoi?.id).toBe(3);
    expect(kq[0].thayBoi).toBeNull();
    expect(soSanPhamDaDem(ds)).toBe(2);
    expect(lanNhapCuoi(ds).get("A")?.id).toBe(3);
  });

  it("lọc dòng theo màn: chế độ đếm, phiếu, chiều", () => {
    const ds = [
      d(1, "A", "2026-12-11T02:00:00Z"),
      d(2, "A", "2026-12-11T02:00:00Z", null, { phieu_id: "P2" }),
      d(3, "A", "2026-12-11T02:00:00Z", null, { che_do: "kho" }),
    ];
    expect(dongCuaMan(ds, { bang: "ca_dem_hang", noi: "ke" }, "P1").map((x) => x.id)).toEqual([1]);
    expect(dongCuaMan(ds, { bang: "ca_dem_hang", noi: "ke" }).map((x) => x.id)).toEqual([1, 2]);
    expect(dongCuaMan(ds, { bang: "ca_dem_hang", noi: "kho" }).map((x) => x.id)).toEqual([3]);
    const xn = [{ ...d(4, "A", "2026-12-11T02:00:00Z"), chieu: "ra_ke" as const }];
    expect(dongCuaMan(xn, { bang: "ca_xuat_nhap_kho", noi: "nhap_kho" })).toEqual([]);
  });

  it("còn sửa: của mình, chưa bị thay, trong 15 phút", () => {
    const x = d(1, "A", "2026-12-11T02:00:00Z");
    expect(dongConSua(x, "dev-nv", false, "2026-12-11T02:15:00Z")).toBe(true);
    expect(dongConSua(x, "dev-nv", false, "2026-12-11T02:15:01Z")).toBe(false);
    expect(dongConSua(x, "dev-kho", false, "2026-12-11T02:01:00Z")).toBe(false);
    expect(dongConSua(x, "dev-nv", true, "2026-12-11T02:01:00Z")).toBe(false);
  });

  it("tên nơi nhập ở hộp xác nhận", () => {
    expect(tenNoiNhap({ bang: "ca_dem_hang", noi: "ke" })).toBe("Đếm hàng · Quầy");
    expect(tenNoiNhap({ bang: "ca_xuat_nhap_kho", noi: "ra_ke" })).toBe("Lấy ra kệ");
    expect(tenNoiNhap({ bang: "ca_xuat_nhap_kho", noi: "nhap_kho" })).toBe("Nhận hàng");
    expect(tenNoiNhap({ bang: "ca_hang_loi", noi: "loi_nsx" })).toBe("Hàng lỗi · Lỗi NSX");
  });
});

describe("WEB-023 J3 · sửa lỗi QA J1 + action nhập hàng", () => {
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

  it("khoaMenhGiaLa: chỉ nhận mệnh giá đếm ở két và khac", () => {
    expect(khoaMenhGiaLa({ "500000": 1, "10000": 2, khac: 3000 })).toEqual([]);
    expect(khoaMenhGiaLa({ "5000": 1, "500000": 1 })).toEqual(["5000"]);
    expect(khoaMenhGiaLa({ abc: 1 })).toEqual(["abc"]);
  });

  it("actionLuuTien: mệnh giá khóa lạ bị báo lỗi, không bỏ qua im lặng", async () => {
    await moCaXongTam();
    const p = chacChan(await A.actionTaoPhieu(NV_A, { loai: "giao_ca" }));
    for (const menh_gia of [{ "5000": 2 }, { "1234": 1 }, { "500000": 1, la: 1 }]) {
      const kq = await A.actionLuuTien(NV_A, p.id, { menh_gia, ly_do_chenh_lech: "thử" });
      expect(kq.ok).toBe(false);
      if (!kq.ok) expect(kq.ma).toBe("khong_hop_le");
    }
    const dung = chacChan(
      await A.actionLuuTien(NV_A, p.id, { menh_gia: { "500000": 1, khac: 2000 }, ly_do_chenh_lech: "thử" }),
    );
    expect(dung.tien_mat_thuc).toBe(502000);
  });

  it("actionNhapLanMoi: người khác bị từ chối, chính chủ và quản trị được", async () => {
    await moCaXongTam(); // #207: chỉ người đang trong ca ghi tồn hàng
    const cu = chacChan(
      await A.actionThemDong(NV_A, "ca_dem_hang", { phieu_id: null, che_do: "ke", san_pham_id: SP, so_luong: 3 }),
    );
    vi.setSystemTime(new Date(BAT_DAU.getTime() + 16 * 60 * 1000));
    const vao = { phieu_id: null, che_do: "ke" as const, san_pham_id: SP, so_luong: 4 };
    const khac = await A.actionNhapLanMoi(NV_B, "ca_dem_hang", cu.id, vao);
    expect(khac).toMatchObject({ ok: false, ma: "khong_quyen" });
    const qt = chacChan(await A.actionNhapLanMoi(QT, "ca_dem_hang", cu.id, vao));
    expect(qt.thay_cho).toBe(cu.id);

    const cu2 = chacChan(
      await A.actionThemDong(NV_A, "ca_xuat_nhap_kho", { chieu: "ra_ke", san_pham_id: SP, so_luong: 1, ghi_chu: "chưa kiểm kê" }),
    );
    const moi = chacChan(
      await A.actionNhapLanMoi(NV_A, "ca_xuat_nhap_kho", cu2.id, {
        chieu: "ra_ke",
        san_pham_id: SP,
        so_luong: 2,
        ghi_chu: "chưa kiểm kê",
      }),
    );
    expect(moi.thay_cho).toBe(cu2.id);
  });

  it("actionTaoPhieu thay_cho: phiếu cũ của người khác bị từ chối; quản trị được", async () => {
    // Bảo mật 13/12: chỉ thay phiếu đã hoàn tất (không thay phiếu nháp), mỗi phiếu 1 phiếu thay còn hiệu lực
    const cu = await moCaXongTam();
    expect(await A.actionTaoPhieu(NV_B, { loai: "mo_ca", thay_cho: cu.id })).toMatchObject({
      ok: false,
      ma: "khong_quyen",
    });
    const thay = chacChan(await A.actionTaoPhieu(NV_A, { loai: "mo_ca", thay_cho: cu.id }));
    expect(thay.thay_cho).toBe(cu.id);
    expect(await A.actionTaoPhieu(QT, { loai: "mo_ca", thay_cho: cu.id })).toMatchObject({
      ok: false,
      ma: "khong_quyen",
      loi: "Phiếu này đã có phiếu thay",
    });
    // Phiếu thay bị huỷ thì phiếu cũ còn hiệu lực: quản trị lập phiếu thay được
    chacChan(await A.actionHuyPhieuNhap(NV_A, thay.id));
    expect(chacChan(await A.actionTaoPhieu(QT, { loai: "mo_ca", thay_cho: cu.id })).thay_cho).toBe(cu.id);
  });

  it("kiểm kê chỉ quản trị; đếm 0 hợp lệ; dòng gắn phiếu", async () => {
    const p = chacChan(await A.actionTaoPhieu(NV_A, { loai: "mo_ca" }));
    const kk = { phieu_id: null, che_do: "kiem_ke" as const, san_pham_id: SP, so_luong: 1 };
    expect(await A.actionThemDong(NV_A, "ca_dem_hang", kk)).toMatchObject({ ok: false, ma: "khong_hop_le" });
    expect(chacChan(await A.actionThemDong(QT, "ca_dem_hang", kk)).che_do).toBe("kiem_ke");
    const khong = chacChan(
      await A.actionThemDong(NV_A, "ca_dem_hang", { phieu_id: p.id, che_do: "ke", san_pham_id: SP, so_luong: 0 }),
    );
    expect(khong).toMatchObject({ so_luong: 0, phieu_id: p.id });
  });

  it("tìm sản phẩm qua action trả ảnh, quy cách, đơn vị đếm", async () => {
    const kq = chacChan(await A.actionTimSanPhamCa(NV_A, "dermal avo"));
    expect(kq).toHaveLength(1);
    expect(kq[0]).toMatchObject({ nhan: "Dermal", don_vi: "cái", quy_cach: "1 miếng" });
    expect(kq[0].anh).toBeTruthy();
  });

  it("ảnh hàng lỗi: chỉ JPEG ≤ 300 KB; dòng cần ảnh nhận ảnh Drive do server tạo; xem bằng link Drive", async () => {
    await moCaXongTam();
    const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100, 1)]);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]);
    expect(await A.actionTaiAnhCa(NV_A, png.toString("base64"))).toMatchObject({ ok: false });
    const lon = Buffer.concat([jpeg, Buffer.alloc(300 * 1024, 1)]);
    expect(await A.actionTaiAnhCa(NV_A, lon.toString("base64"))).toMatchObject({ ok: false });
    expect(await A.actionTaiAnhCa(null, jpeg.toString("base64"))).toMatchObject({ ma: "chua_dang_nhap" });

    const { duongDan } = chacChan(
      await A.actionTaiAnhCa(NV_A, `data:image/jpeg;base64,${jpeg.toString("base64")}`),
    );
    // #205: ảnh mới lưu Google Drive, không còn đường dẫn bucket
    expect(duongDan).toMatch(/^drive:[A-Za-z0-9_-]{6,}$/);

    const loi = { san_pham_id: SP, so_luong: 1, loai: "loi_nsx" as const, so_hoa_don: null, ghi_chu: null };
    expect(await A.actionThemDong(NV_A, "ca_hang_loi", { ...loi, anh_path: null })).toMatchObject({ ok: false });
    expect(
      await A.actionThemDong(NV_A, "ca_hang_loi", { ...loi, anh_path: "../khac/anh.jpg" }),
    ).toMatchObject({ ok: false, ma: "khong_hop_le" });
    const dong = chacChan(await A.actionThemDong(NV_A, "ca_hang_loi", { ...loi, anh_path: duongDan }));
    expect(dong.anh_path).toBe(duongDan);

    // Ảnh bucket cũ không được gắn vào dòng mới
    expect(
      await A.actionThemDong(NV_A, "ca_hang_loi", {
        ...loi,
        anh_path: "2026-12-11/hang-loi/11111111-1111-1111-1111-111111111111.jpg",
      }),
    ).toMatchObject({ ok: false, ma: "khong_hop_le" });

    const url = chacChan(await A.actionUrlAnhCa(NV_A, duongDan));
    expect(url).toBe(`https://drive.google.com/file/d/${duongDan.slice("drive:".length)}/view`);
    expect(await A.actionUrlAnhCa(NV_A, "../bi-mat.jpg")).toMatchObject({ ok: false });
  });
});
