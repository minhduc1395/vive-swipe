import { afterEach, describe, expect, it, vi } from "vitest";
import { SAN_PHAM } from "@/lib/data";
import {
  GIOI_HAN_GIA_SAN_PHAM,
  GIOI_HAN_TON_SAN_PHAM,
  kiemTraMaSanPham,
  lamSachDaXem,
  lamSachThayDoi,
} from "@/lib/admin/lam-sach-thay-doi";
import {
  actionDanhDauDaXemAi,
  actionLayLichSuSanPham,
  actionSuaSanPhamKho,
} from "@/app/quan-tri/san-pham/actions";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

const KHO_MEDIA = "https://vivetest.supabase.co";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Bảo mật quản trị · lamSachThayDoi (A3)", () => {
  it("giữ nguyên đúng dữ liệu form quản trị gửi lên", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", KHO_MEDIA);
    const thayDoi = {
      barcode: "8809999888777",
      thuong_hieu: "LOPOE",
      ten_goc: "LOPOE Better Balance Ampoule",
      ten_hien_thi: "Tinh chất LOPOE",
      ten_en: null,
      quy_cach: "50ml",
      danh_muc: "tinh-chat",
      van_de: ["cap-am", "lam-diu"],
      thanh_phan: ["Panthenol"],
      loai_da: ["moi-loai-da"],
      mo_ta: "Dòng 1\nDòng 2",
      mo_ta_en: null,
      anh: `${KHO_MEDIA}/storage/v1/object/public/media/san-pham/LOPOE-AMP/the.webp?v=2`,
      ghi_chu: null,
      gia_ban: 350000,
      gia_goc: null,
      hien_thi: true,
    };
    const kq = lamSachThayDoi({ id: "LOPOE-AMP", thayDoi }, "quan_tri");
    expect(kq.id).toBe("LOPOE-AMP");
    expect(kq.thayDoi).toEqual(thayDoi);
  });

  it("mọi sản phẩm trong dữ liệu tĩnh đều qua được (không chặn nhầm luồng sửa bình thường)", () => {
    for (const sp of SAN_PHAM) {
      const kq = lamSachThayDoi(
        {
          id: sp.id,
          thayDoi: {
            barcode: sp.barcode,
            thuong_hieu: sp.thuong_hieu,
            ten_goc: sp.ten_goc,
            ten_hien_thi: sp.ten_hien_thi,
            quy_cach: sp.quy_cach,
            danh_muc: sp.danh_muc,
            van_de: sp.van_de,
            thanh_phan: sp.thanh_phan,
            loai_da: sp.loai_da,
            mo_ta: sp.mo_ta,
            anh: sp.anh,
            ghi_chu: sp.ghi_chu,
            gia_goc: sp.gia_goc,
            gia_ban: sp.gia_ban,
            hien_thi: sp.hien_thi,
            ton: sp.ton,
            con_hang: sp.con_hang,
          },
        },
        "quan_tri",
      );
      expect(kq.id).toBe(sp.id);
      expect(kq.thayDoi.gia_ban).toBe(sp.gia_ban);
    }
  });

  it("bỏ khóa lạ, luôn bỏ _vai_tro và _url_truong", () => {
    const kq = lamSachThayDoi(
      {
        id: "LOPOE-CF",
        thayDoi: {
          ten_en: "Foam",
          _vai_tro: "quan_tri",
          _url_truong: { ten_en: "https://ke-xau.example/" },
          pho_bien: 1,
          nguon_truong: { ten_en: { nguon: "nguoi" } },
          giam_tren_tag: "-99%",
          id: "MA-KHAC",
        },
      },
      "kho",
    );
    expect(kq.thayDoi).toEqual({ ten_en: "Foam" });
    expect(Object.keys(kq.thayDoi)).toEqual(["ten_en"]);
  });

  it("từ chối input / thayDoi không phải đối tượng thường và mã sản phẩm sai", () => {
    for (const xau of [null, undefined, "x", 1, [], new Map()]) {
      expect(() => lamSachThayDoi(xau, "quan_tri")).toThrow(/không hợp lệ/);
    }
    for (const thayDoi of [null, undefined, "x", [], [{ ten_en: "a" }]]) {
      expect(() =>
        lamSachThayDoi({ id: "LOPOE-CF", thayDoi }, "quan_tri"),
      ).toThrow(/không hợp lệ/);
    }
    for (const id of [
      "",
      " LOPOE-CF",
      "a b",
      "a/b",
      "../x",
      "a%b",
      "x".repeat(65),
      123,
      null,
      { toString: () => "LOPOE-CF" },
    ]) {
      expect(() =>
        lamSachThayDoi({ id, thayDoi: { ten_en: "a" } }, "quan_tri"),
      ).toThrow(/Mã sản phẩm không hợp lệ/);
    }
    expect(kiemTraMaSanPham("8809198845880")).toBe("8809198845880");
    expect(kiemTraMaSanPham("RUEM-TONER_110.v2")).toBe("RUEM-TONER_110.v2");
  });

  it("từ chối khi không còn thay đổi hợp lệ nào", () => {
    expect(() =>
      lamSachThayDoi({ id: "LOPOE-CF", thayDoi: {} }, "quan_tri"),
    ).toThrow(/Không có thay đổi hợp lệ/);
    expect(() =>
      lamSachThayDoi(
        { id: "LOPOE-CF", thayDoi: { _vai_tro: "quan_tri", la: 1, da_xem: [] } },
        "quan_tri",
      ),
    ).toThrow(/Không có thay đổi hợp lệ/);
  });

  it("trường chữ: đúng kiểu, đúng giới hạn độ dài, null chỉ ở trường cho phép", () => {
    const sua = (thayDoi: Record<string, unknown>) =>
      lamSachThayDoi({ id: "LOPOE-CF", thayDoi }, "quan_tri");

    expect(sua({ ten_hien_thi: "x".repeat(200) }).thayDoi.ten_hien_thi).toHaveLength(200);
    expect(() => sua({ ten_hien_thi: "x".repeat(201) })).toThrow(/dài quá 200/);
    expect(() => sua({ thuong_hieu: "x".repeat(201) })).toThrow(/dài quá/);
    expect(() => sua({ ten_goc: "x".repeat(201) })).toThrow(/dài quá/);
    expect(() => sua({ ten_en: "x".repeat(201) })).toThrow(/dài quá/);
    expect(() => sua({ quy_cach: "x".repeat(201) })).toThrow(/dài quá/);
    expect(sua({ mo_ta: "x".repeat(5000) }).thayDoi.mo_ta).toHaveLength(5000);
    expect(() => sua({ mo_ta: "x".repeat(5001) })).toThrow(/dài quá 5\.000/);
    expect(() => sua({ mo_ta_en: "x".repeat(5001) })).toThrow(/dài quá/);
    expect(() => sua({ barcode: "9".repeat(65) })).toThrow(/dài quá 64/);
    expect(() => sua({ ghi_chu: "x".repeat(2001) })).toThrow(/dài quá 2\.000/);

    expect(sua({ barcode: null, ten_en: null, ghi_chu: null }).thayDoi).toEqual({
      barcode: null,
      ten_en: null,
      ghi_chu: null,
    });
    expect(() => sua({ thuong_hieu: null })).toThrow(/không được để trống/);
    expect(() => sua({ ten_goc: null })).toThrow(/không được để trống/);
    expect(() => sua({ ten_hien_thi: null })).toThrow(/không được để trống/);

    expect(() => sua({ ten_en: 123 })).toThrow(/phải là chữ/);
    expect(() => sua({ mo_ta: { $ne: null } })).toThrow(/phải là chữ/);
    expect(() => sua({ ghi_chu: ["a"] })).toThrow(/phải là chữ/);
    expect(() => sua({ ten_en: "a\u0000b" })).toThrow(/ký tự không hợp lệ/);
  });

  it("danh_muc theo DanhMucSchema; van_de / thanh_phan / loai_da là mảng chữ có giới hạn", () => {
    const sua = (thayDoi: Record<string, unknown>) =>
      lamSachThayDoi({ id: "LOPOE-CF", thayDoi }, "kho");

    expect(sua({ danh_muc: "kem-duong" }).thayDoi.danh_muc).toBe("kem-duong");
    expect(() => sua({ danh_muc: "khong-co" })).toThrow(/danh_muc/);
    expect(() => sua({ danh_muc: null })).toThrow(/danh_muc/);

    expect(sua({ van_de: [] }).thayDoi.van_de).toEqual([]);
    expect(
      sua({ thanh_phan: Array.from({ length: 30 }, (_, i) => `TP ${i}`) }).thayDoi
        .thanh_phan,
    ).toHaveLength(30);
    expect(() =>
      sua({ thanh_phan: Array.from({ length: 31 }, (_, i) => `TP ${i}`) }),
    ).toThrow(/tối đa 30/);
    expect(() => sua({ van_de: "cap-am" })).toThrow(/danh sách/);
    expect(() => sua({ loai_da: [1] })).toThrow(/phải là chữ/);
    expect(() => sua({ loai_da: ["x".repeat(101)] })).toThrow(/tối đa 100/);
    expect(() => sua({ van_de: [["cap-am"]] })).toThrow(/phải là chữ/);
  });

  it("anh: chỉ nhận null, đường dẫn trong web, hoặc link https đúng kho media của dự án", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", `${KHO_MEDIA}/`);
    const sua = (anh: unknown) =>
      lamSachThayDoi({ id: "LOPOE-CF", thayDoi: { anh } }, "kho").thayDoi.anh;

    expect(sua(null)).toBeNull();
    expect(sua("   ")).toBeNull();
    expect(sua("/products/8809557517892.webp")).toBe("/products/8809557517892.webp");
    expect(sua("  /san-pham/LOPOE-CF/the.webp?v=1 ")).toBe("/san-pham/LOPOE-CF/the.webp?v=1");
    const hopLe = `${KHO_MEDIA}/storage/v1/object/public/media/san-pham/LOPOE-CF/the.webp`;
    expect(sua(hopLe)).toBe(hopLe);

    for (const xau of [
      "//ke-xau.example/a.webp",
      " //ke-xau.example/a.webp",
      "/\\ke-xau.example/a.webp",
      "/a\tb.webp",
      "/a\nb.webp",
      "https://ke-xau.example/a.webp",
      "https://vivetest.supabase.co.ke-xau.example/a.webp",
      "https://ke-xau.example@vivetest.supabase.co/a.webp",
      "https://vivetest.supabase.co:8443/a.webp",
      "http://vivetest.supabase.co/a.webp",
      "javascript:alert(1)",
      "data:image/svg+xml;base64,AAAA",
      "products/a.webp",
      "https:vivetest.supabase.co/a.webp",
      `/${"a".repeat(500)}`,
      42,
      { href: "/a.webp" },
    ]) {
      expect(() => sua(xau), String(xau)).toThrow(/ảnh|Ảnh/);
    }
  });

  it("anh: chưa cấu hình NEXT_PUBLIC_SUPABASE_URL thì chỉ nhận đường dẫn trong web", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    const sua = (anh: unknown) =>
      lamSachThayDoi({ id: "LOPOE-CF", thayDoi: { anh } }, "kho").thayDoi.anh;
    expect(sua("/products/a.webp")).toBe("/products/a.webp");
    expect(() => sua(`${KHO_MEDIA}/a.webp`)).toThrow(/kho media/);
  });

  it("giá, hiển thị: số nguyên dương có trần, boolean thật", () => {
    const sua = (thayDoi: Record<string, unknown>) =>
      lamSachThayDoi({ id: "LOPOE-CF", thayDoi }, "quan_tri").thayDoi;

    expect(sua({ gia_ban: 1, gia_goc: GIOI_HAN_GIA_SAN_PHAM, hien_thi: false })).toEqual({
      gia_ban: 1,
      gia_goc: GIOI_HAN_GIA_SAN_PHAM,
      hien_thi: false,
    });
    expect(sua({ gia_goc: null })).toEqual({ gia_goc: null });

    for (const xau of [
      0,
      -1,
      1.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      GIOI_HAN_GIA_SAN_PHAM + 1,
      "350000",
      null,
      [350000],
    ]) {
      expect(() => sua({ gia_ban: xau }), String(xau)).toThrow(/Giá bán/);
    }
    for (const xau of [0, -5, 2.2, "1", GIOI_HAN_GIA_SAN_PHAM + 1, true]) {
      expect(() => sua({ gia_goc: xau }), String(xau)).toThrow(/Giá gốc/);
    }
    for (const xau of ["true", 1, 0, null, "false"]) {
      expect(() => sua({ hien_thi: xau }), String(xau)).toThrow(/Hiển thị/);
    }
  });

  it("ton, con_hang: chỉ quản trị; kiểm kiểu và khoảng giá trị", () => {
    const quanTri = (thayDoi: Record<string, unknown>) =>
      lamSachThayDoi({ id: "LOPOE-CF", thayDoi }, "quan_tri").thayDoi;

    expect(quanTri({ ton: 0, con_hang: "chua-ro" })).toEqual({ ton: 0, con_hang: "chua-ro" });
    expect(quanTri({ ton: null })).toEqual({ ton: null });
    expect(quanTri({ ton: GIOI_HAN_TON_SAN_PHAM })).toEqual({ ton: GIOI_HAN_TON_SAN_PHAM });
    for (const xau of [-1, 1.5, GIOI_HAN_TON_SAN_PHAM + 1, "5", Number.NaN]) {
      expect(() => quanTri({ ton: xau }), String(xau)).toThrow(/Số lượng tồn/);
    }
    for (const xau of [true, "co", null, 1]) {
      expect(() => quanTri({ con_hang: xau }), String(xau)).toThrow(/còn hàng/);
    }

    expect(() =>
      lamSachThayDoi({ id: "LOPOE-CF", thayDoi: { ton: 5 } }, "kho"),
    ).toThrow(/kho không có quyền sửa tồn/);
    expect(() =>
      lamSachThayDoi({ id: "LOPOE-CF", thayDoi: { ten_en: "a", con_hang: "false" } }, "kho"),
    ).toThrow(/kho không có quyền sửa tồn/);
  });

  it("kho gửi giá / hiển thị: chỉ kiểm kiểu rồi chuyển tiếp, quyền do RPC quyết (mã mới được nhập giá)", () => {
    const kq = lamSachThayDoi(
      { id: "KHO-MOI-01", thayDoi: { gia_ban: 250000, hien_thi: true } },
      "kho",
    );
    expect(kq.thayDoi).toEqual({ gia_ban: 250000, hien_thi: true });
    expect(() =>
      lamSachThayDoi({ id: "KHO-MOI-01", thayDoi: { gia_ban: "250000" } }, "kho"),
    ).toThrow(/Giá bán/);
  });

  it("da_xem: tối đa 40 tên trường dạng chữ thường, gạch dưới", () => {
    expect(lamSachDaXem(["ten_en", "mo_ta_en", "ten_en"])).toEqual(["ten_en", "mo_ta_en"]);
    expect(lamSachDaXem(Array.from({ length: 40 }, () => "ten_en"))).toEqual(["ten_en"]);
    for (const xau of [
      "ten_en",
      null,
      [1],
      ["Ten_En"],
      ["ten-en"],
      ["ten en"],
      ["__proto__.x"],
      ["x".repeat(41)],
      [""],
      Array.from({ length: 41 }, () => "ten_en"),
    ]) {
      expect(() => lamSachDaXem(xau), JSON.stringify(xau)).toThrow(/đã xem không hợp lệ/);
    }
    expect(
      lamSachThayDoi({ id: "LOPOE-CR", thayDoi: { da_xem: ["ten_en"] } }, "kho").thayDoi,
    ).toEqual({ da_xem: ["ten_en"] });
  });
});

describe("Bảo mật quản trị · Server Action sửa sản phẩm dùng bộ kiểm tra (A3)", () => {
  it("actionSuaSanPhamKho từ chối dữ liệu sai kiểu trước khi chạm kho", async () => {
    const goi = (input: unknown) =>
      actionSuaSanPhamKho(
        "thu:quan_tri",
        input as Parameters<typeof actionSuaSanPhamKho>[1],
      );

    await expect(goi(null)).rejects.toThrow(/không hợp lệ/);
    await expect(goi({ id: "LOPOE-CF" })).rejects.toThrow(/không hợp lệ/);
    await expect(
      goi({ id: "LOPOE-CF; drop", thayDoi: { ten_en: "a" } }),
    ).rejects.toThrow(/Mã sản phẩm không hợp lệ/);
    await expect(
      goi({ id: "LOPOE-CF", thayDoi: { gia_ban: "1" } }),
    ).rejects.toThrow(/Giá bán/);
    await expect(
      goi({ id: "LOPOE-CF", thayDoi: { anh: "https://ke-xau.example/a.webp" } }),
    ).rejects.toThrow(/Ảnh/);
    await expect(
      goi({ id: "LOPOE-CF", thayDoi: { _vai_tro: "quan_tri" } }),
    ).rejects.toThrow(/Không có thay đổi hợp lệ/);
  });

  it("kho không tự nâng quyền bằng _vai_tro, không sửa được tồn; luồng sửa hợp lệ vẫn chạy", async () => {
    await expect(
      actionSuaSanPhamKho("thu:kho", {
        id: "LOPOE-CF",
        thayDoi: { gia_ban: 1000, _vai_tro: "quan_tri" },
      }),
    ).rejects.toThrow(/không có quyền sửa giá/i);
    await expect(
      actionSuaSanPhamKho("thu:kho", {
        id: "LOPOE-CF",
        thayDoi: { hien_thi: false, _vai_tro: "quan_tri" },
      }),
    ).rejects.toThrow(/không có quyền sửa giá/i);
    await expect(
      actionSuaSanPhamKho("thu:kho", { id: "LOPOE-CF", thayDoi: { ton: 999 } }),
    ).rejects.toThrow(/không có quyền sửa tồn/);

    const kq = await actionSuaSanPhamKho("thu:kho", {
      id: "LOPOE-CF",
      thayDoi: {
        ghi_chu: "Ghi chú kiểm thử bảo mật",
        _url_truong: { ghi_chu: "https://ke-xau.example/" },
      },
    });
    expect(kq.sanPham.ghi_chu).toBe("Ghi chú kiểm thử bảo mật");
    expect(kq.sanPham.nguon_truong.ghi_chu?.url).toBeUndefined();

    const quanTri = await actionSuaSanPhamKho("thu:quan_tri", {
      id: "LOPOE-CF",
      thayDoi: { ton: 7, con_hang: "true" },
    });
    expect(quanTri.sanPham.ton).toBe(7);
  });

  it("actionDanhDauDaXemAi và actionLayLichSuSanPham kiểm mã và danh sách trường", async () => {
    const goi = (input: unknown) =>
      actionDanhDauDaXemAi(
        "thu:kho",
        input as Parameters<typeof actionDanhDauDaXemAi>[1],
      );

    await expect(goi({ id: "LOPOE-CR", cacTruong: [] })).rejects.toThrow(
      /Không có trường nào được chọn/,
    );
    await expect(goi({ id: "LOPOE-CR", cacTruong: "ten_en" })).rejects.toThrow(
      /Không có trường nào được chọn/,
    );
    await expect(goi(null)).rejects.toThrow(/Không có trường nào được chọn/);
    await expect(goi({ id: "LOPOE-CR", cacTruong: ["Ten En"] })).rejects.toThrow(
      /đã xem không hợp lệ/,
    );
    await expect(goi({ id: "LOPOE CR", cacTruong: ["ten_en"] })).rejects.toThrow(
      /Mã sản phẩm không hợp lệ/,
    );
    await expect(
      goi({ id: { toString: () => "LOPOE-CR" }, cacTruong: ["ten_en"] }),
    ).rejects.toThrow(/Mã sản phẩm không hợp lệ/);

    await expect(
      actionLayLichSuSanPham("thu:kho", { id: "LOPOE-CR" } as unknown as string),
    ).rejects.toThrow(/Mã sản phẩm không hợp lệ/);
    await expect(actionLayLichSuSanPham("thu:kho", "LOPOE-CR")).resolves.toBeInstanceOf(Array);
  });
});
