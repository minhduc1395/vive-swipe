import { describe, expect, it } from "vitest";
import {
  banNhapDemCu,
  banNhapDemRong,
  boMaDem,
  danhSachDangDem,
  demTheoPhieu,
  docBanNhapDem,
  khoaNhapDem,
  themMaDem,
  thuTuGoiYDem,
  tienDoDangDem,
  type BanNhapDem,
} from "@/lib/ca/dem-nhap";
import { tonHang } from "@/lib/ca/ton-hang";
import type { CaDemHang, CaXuatNhapKho, CheDoDem } from "@/lib/ca/types";

let id = 0;
const gio = (ngay: number, phut: number) => new Date(Date.UTC(2026, 11, ngay, 2, phut)).toISOString();
function dem(sp: string, so: number, ngay: number, phut: number, sua: Partial<CaDemHang> = {}): CaDemHang {
  id += 1;
  return {
    id,
    ngay: `2026-12-${ngay}`,
    phieu_id: null,
    che_do: "ke" as CheDoDem,
    san_pham_id: sp,
    so_luong: so,
    nguoi: "a",
    luc: gio(ngay, phut),
    sua_luc: null,
    thay_cho: null,
    ...sua,
  };
}

describe("Đếm quầy · thứ tự gợi ý như lần đếm trước (BOD 11/12)", () => {
  it("theo đúng thứ tự người trước đã nhập, không theo tên hay mã", () => {
    const ton = tonHang({
      dem: [
        dem("Z", 1, 11, 1, { phieu_id: "sang" }),
        dem("A", 2, 11, 2, { phieu_id: "sang" }),
        dem("M", 3, 11, 3, { phieu_id: "sang" }),
      ],
      xuatNhap: [],
      loi: [],
    });
    expect(thuTuGoiYDem(ton, "quay", "toi")).toEqual(["Z", "A", "M"]);
  });

  it("lần trước = lần gần nhất; mã chỉ có ở lần cũ hơn và mã mới ra kệ xếp sau", () => {
    const raKe: CaXuatNhapKho = {
      id: 999,
      ngay: "2026-12-11",
      chieu: "ra_ke",
      san_pham_id: "MOI",
      so_luong: 2,
      nguoi: "b",
      luc: gio(11, 30),
      sua_luc: null,
      thay_cho: null,
    } as CaXuatNhapKho;
    const ton = tonHang({
      dem: [
        dem("CU", 5, 10, 1, { phieu_id: "homqua" }),
        dem("B", 1, 10, 2, { phieu_id: "homqua" }),
        dem("B", 2, 11, 1, { phieu_id: "sang", nguoi: "b" }),
        dem("A", 3, 11, 2, { phieu_id: "sang", nguoi: "b" }),
      ],
      xuatNhap: [raKe],
      loi: [],
    });
    expect(thuTuGoiYDem(ton, "quay", "toi")).toEqual(["B", "A", "CU", "MOI"]);
  });

  it("đang đếm trong phiếu này: mã vừa xác nhận không làm đổi lần trước", () => {
    const ton = tonHang({
      dem: [
        dem("X", 1, 11, 1, { phieu_id: "sang" }),
        dem("Y", 2, 11, 2, { phieu_id: "sang" }),
        dem("Y", 4, 11, 50, { phieu_id: "toi" }),
      ],
      xuatNhap: [],
      loi: [],
    });
    // Y đã thuộc phiếu "toi": lần trước chỉ còn X; danh sách đã chốt giữ nguyên thứ tự cũ
    expect(thuTuGoiYDem(ton, "quay", "toi")).toEqual(["X", "Y"]);
    const ban = { ...banNhapDemRong("2026-12-11"), thuTu: ["X", "Y"] };
    expect(danhSachDangDem(ban, thuTuGoiYDem(ton, "quay", "toi"))).toEqual(["X", "Y"]);
    expect(tienDoDangDem(ton, "quay", ["X", "Y"], { phieuId: "toi" })).toMatchObject({ xong: 1, tong: 2 });
  });

  it("đếm ngoài phiếu: lần đếm = cùng ngày + cùng người; kho tính riêng", () => {
    const ton = tonHang({
      dem: [
        dem("K1", 1, 11, 1, { che_do: "kho" }),
        dem("Q2", 1, 11, 2),
        dem("Q1", 1, 11, 3),
        dem("Q3", 1, 11, 4, { nguoi: "khac" }),
      ],
      xuatNhap: [],
      loi: [],
    });
    expect(thuTuGoiYDem(ton, "kho")).toEqual(["K1"]);
    expect(thuTuGoiYDem(ton, "quay")).toEqual(["Q3", "Q1", "Q2"]);
  });
});

describe("Đếm quầy · bản nhập tạm", () => {
  it("khóa theo người, nơi, phiếu hoặc ngày", () => {
    expect(khoaNhapDem("u1", "quay", "p1", "2026-12-11")).toBe("vive_ca_dem_u1_quay_p1");
    expect(khoaNhapDem("u1", "kho", null, "2026-12-11")).toBe("vive_ca_dem_u1_kho_2026-12-11");
  });

  it("đọc: JSON hỏng / sai dạng trả null; số chỉ nhận chữ số", () => {
    expect(docBanNhapDem(null)).toBeNull();
    expect(docBanNhapDem("{")).toBeNull();
    expect(docBanNhapDem(JSON.stringify({ ngay: "2026-12-11", thuTu: [1] }))).toBeNull();
    const ban = docBanNhapDem(
      JSON.stringify({ ngay: "2026-12-11", thuTu: ["A"], them: [], bo: [], so: { A: "12", B: "x1", C: 3 } }),
    );
    expect(ban).toEqual({ ngay: "2026-12-11", thuTu: ["A"], them: [], bo: [], so: { A: "12" }, xong: [] });
  });

  it("bản cũ hơn 2 ngày thì dọn", () => {
    const ban = banNhapDemRong("2026-12-09");
    expect(banNhapDemCu(ban, "2026-12-11")).toBe(false);
    expect(banNhapDemCu(ban, "2026-12-12")).toBe(true);
    expect(banNhapDemCu({ ...ban, ngay: "hỏng" }, "2026-12-12")).toBe(true);
  });

  it("thêm mã mới ở cuối; thêm mã đã có thì báo trùng, không thêm dòng", () => {
    const goiY = ["A", "B"];
    let ban = banNhapDemRong("2026-12-11");
    expect(themMaDem(ban, goiY, "A")).toEqual({ ban, daCo: true });
    const kq = themMaDem(ban, goiY, "C");
    expect(kq.daCo).toBe(false);
    ban = kq.ban;
    expect(danhSachDangDem(ban, goiY)).toEqual(["A", "B", "C"]);
    expect(themMaDem(ban, goiY, "C").daCo).toBe(true);
  });

  it("bỏ mã: mất khỏi danh sách cùng số đang gõ; thêm lại thì về chỗ cũ", () => {
    const goiY = ["A", "B"];
    let ban: BanNhapDem = { ...banNhapDemRong("2026-12-11"), thuTu: ["A", "B"], so: { A: "3", B: "4" } };
    ban = boMaDem(ban, "A");
    expect(danhSachDangDem(ban, goiY)).toEqual(["B"]);
    expect(ban.so).toEqual({ B: "4" });
    expect(boMaDem(ban, "A").bo).toEqual(["A"]);
    const lai = themMaDem(ban, goiY, "A");
    expect(lai.daCo).toBe(false);
    expect(danhSachDangDem(lai.ban, goiY)).toEqual(["A", "B"]);
    expect(lai.ban.them).toEqual([]);
  });

  it("danh sách đã chốt: mã mới phát sinh sau đó nối vào cuối", () => {
    const ban = { ...banNhapDemRong("2026-12-11"), thuTu: ["B", "A"], them: ["C"] };
    expect(danhSachDangDem(ban, ["A", "B", "D"])).toEqual(["B", "A", "D", "C"]);
  });
});

describe("Đếm quầy · số theo phiếu (BOD 12/12: Mở ca 120/120 tụt còn 1/120)", () => {
  const moCa = [
    dem("A", 5, 12, 1, { phieu_id: "mo", nguoi: "y" }),
    dem("B", 3, 12, 2, { phieu_id: "mo", nguoi: "y" }),
    dem("C", 2, 12, 3, { phieu_id: "mo", nguoi: "y" }),
  ];
  const ketCa = [
    dem("A", 4, 12, 50, { phieu_id: "ket", nguoi: "h" }),
    dem("B", 2, 12, 51, { phieu_id: "ket", nguoi: "h" }),
  ];

  it("phiếu sau đếm lại không làm tụt tiến độ phiếu trước", () => {
    const ds = [...moCa, ...ketCa];
    const ton = tonHang({ dem: ds, xuatNhap: [], loi: [] });
    // Cách cũ (lần đếm mới nhất): Mở ca chỉ còn C
    expect(tienDoDangDem(ton, "quay", ["A", "B", "C"], { phieuId: "mo" }).xong).toBe(1);
    const theoPhieu = demTheoPhieu(ds);
    expect(tienDoDangDem(ton, "quay", ["A", "B", "C"], { phieuId: "mo", demPhieu: theoPhieu.mo })).toMatchObject({
      xong: 3,
      tong: 3,
    });
    expect(tienDoDangDem(ton, "quay", ["A", "B", "C"], { phieuId: "ket", demPhieu: theoPhieu.ket }).xong).toBe(2);
    expect(theoPhieu.mo.A).toMatchObject({ so: 5, nguoi: "y" });
    expect(theoPhieu.ket.A).toMatchObject({ so: 4, nguoi: "h" });
  });

  it("lấy dòng mới nhất trong phiếu, bỏ dòng bị thay, bỏ kho và đếm ngoài phiếu", () => {
    const cu = dem("A", 1, 12, 1, { phieu_id: "mo" });
    const moi = dem("A", 9, 12, 2, { phieu_id: "mo", thay_cho: cu.id });
    const ds = [cu, moi, dem("B", 2, 12, 3, { phieu_id: "mo" }), dem("B", 7, 12, 4, { phieu_id: "mo" })];
    const kq = demTheoPhieu([...ds, dem("K", 1, 12, 5, { che_do: "kho", phieu_id: "mo" }), dem("D", 1, 12, 6)]);
    expect(Object.keys(kq)).toEqual(["mo"]);
    expect(kq.mo.A.so).toBe(9);
    expect(kq.mo.B.so).toBe(7);
    expect(kq.mo.K).toBeUndefined();
  });
});
