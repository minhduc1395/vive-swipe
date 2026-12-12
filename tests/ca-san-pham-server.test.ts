import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAN_PHAM } from "@/lib/data";
import { SanPhamSchema, type SanPham } from "@/lib/data/types";
import * as QL from "@/app/nhan-vien/ca/quan-ly/actions";
import { actionTimSanPhamCa, type KetQuaCa } from "@/app/nhan-vien/ca/actions";
import { datLaiKhoCaTam } from "@/lib/ca/kho-ca";
import { datLaiQuanLyTam } from "@/lib/ca/quan-ly/kho";
import { tinhDoiChieuPos } from "@/lib/ca/quan-ly/pos";
import { datSanPhamDbTam, gopSanPhamServer, laySanPhamCaServer } from "@/lib/ca/san-pham-server";

const NV = "thu:nhan_vien";
const QT = "thu:quan_tri";

function chacChan<T>(kq: KetQuaCa<T>): T {
  if (!kq.ok) throw new Error(`Mong ok, nhận ${kq.ma}: ${kq.loi}`);
  return kq.data;
}

/** Dòng bảng `san_pham` của RUEM như trên Supabase (rút gọn chữ dài), có thêm cột chỉ DB mới có. */
const DONG_DB_RUEM = {
  id: "RUEM-SUN-50",
  anh: null,
  ton: null,
  ma_qr: "sp0153",
  mo_ta: "Kem chống nắng nâng tông của RUEM (Hàn Quốc).",
  video: null,
  ten_en: "Tone-up UV Sunscreen",
  van_de: [],
  anh_phu: [],
  barcode: "8800000000153",
  ghi_chu: "PRD 11/12",
  gia_ban: 620000,
  gia_goc: null,
  loai_da: [],
  ten_goc: "Kem chống nắng Ruem Tone-up UV",
  xuat_xu: null,
  cap_nhat: "2026-12-12T09:41:12.227213+00:00",
  con_hang: "true",
  danh_muc: "chong-nang",
  hien_thi: true,
  mo_ta_en: null,
  pho_bien: 0.5,
  quy_cach: "50g",
  thanh_phan: [],
  thuong_hieu: "RUEM",
  ten_hien_thi: "Kem chống nắng Tone-up UV Sunscreen",
  giam_tren_tag: null,
  nguon_truong: {},
};

const RUEM: SanPham = SanPhamSchema.parse(DONG_DB_RUEM);
const JEEARA: SanPham = {
  ...RUEM,
  id: "JEEARA-FOAM-120",
  barcode: null,
  thuong_hieu: "JEEARA",
  ten_goc: "Sữa rửa mặt JEEARA Creamy & Pure",
  ten_hien_thi: "Sữa rửa mặt Creamy & Pure Cleansing Foam",
  danh_muc: "sua-rua-mat",
};

beforeEach(() => {
  datLaiKhoCaTam();
  datLaiQuanLyTam();
  datSanPhamDbTam([RUEM, JEEARA]);
});

afterEach(() => {
  datSanPhamDbTam(null);
});

describe("App Ca phía server: sản phẩm lấy cả từ bảng san_pham (RUEM, JEEARA)", () => {
  it("dòng san_pham của RUEM qua được SanPhamSchema", () => {
    expect(SanPhamSchema.safeParse(DONG_DB_RUEM).success).toBe(true);
  });

  it("gộp: bản tĩnh không có RUEM, danh sách server có; dòng DB đè dòng tĩnh", async () => {
    expect(SAN_PHAM.some((x) => x.thuong_hieu === "RUEM")).toBe(false);
    const ds = await laySanPhamCaServer();
    expect(ds.map((x) => x.id)).toEqual(expect.arrayContaining(["RUEM-SUN-50", "JEEARA-FOAM-120"]));
    const gop = gopSanPhamServer(SAN_PHAM, [{ ...SAN_PHAM[0], ten_hien_thi: "Tên mới" }]);
    expect(gop).toHaveLength(SAN_PHAM.length);
    expect(gop[0].ten_hien_thi).toBe("Tên mới");
  });

  it("không có dòng DB thì dùng bản tĩnh", async () => {
    datSanPhamDbTam(null);
    expect(await laySanPhamCaServer()).toBe(SAN_PHAM);
  });

  it("Quản lý tìm và lưu cấu hình được RUEM, JEEARA", async () => {
    const ds = chacChan(await QL.actionTimCauHinhSanPham(QT, "ruem"));
    expect(ds.map((x) => x.id)).toContain("RUEM-SUN-50");
    expect(ds.find((x) => x.id === "RUEM-SUN-50")?.ten).toBe(RUEM.ten_hien_thi);

    const luu = await QL.actionLuuCauHinhSanPham(QT, {
      san_pham_id: "JEEARA-FOAM-120",
      nhom_chu_luc: true,
      so_chuan_ke: 6,
      ghi_chu: null,
      so_cai_moi_don_vi_pos: 1,
    });
    expect(luu.ok).toBe(true);
    const lai = chacChan(await QL.actionTimCauHinhSanPham(QT, "jeeara")).find((x) => x.id === "JEEARA-FOAM-120");
    expect(lai?.cauHinh.so_chuan_ke).toBe(6);

    const khong = await QL.actionLuuCauHinhSanPham(QT, {
      san_pham_id: "khong-co",
      nhom_chu_luc: false,
      so_chuan_ke: null,
      ghi_chu: null,
      so_cai_moi_don_vi_pos: 1,
    });
    expect(khong.ok).toBe(false);
  });

  it("Đối soát POS: file có mã RUEM (mã vạch) và JEEARA (mã hàng) xếp vào dòng khớp", async () => {
    const csv = [
      "Mã hàng,Mã vạch,Tên hàng,Tồn kho",
      `RUEM01,${RUEM.barcode},Kem chống nắng Ruem,4`,
      "JEEARA-FOAM-120,,Sữa rửa mặt JEEARA,2",
      "MA_LA,,Sản phẩm lạ,1",
    ].join("\n");
    const kq = chacChan(
      await QL.actionTaiLenTonPos(QT, { tenFile: "ton.csv", base64: Buffer.from(csv, "utf-8").toString("base64") }),
    );
    expect(kq.tomTat.soKhop).toBe(2);
    expect(kq.khongKhop.map((x) => x.ma_hang)).toEqual(["MA_LA"]);
    const dong = new Map(kq.dong.map((d) => [d.san_pham_id, d]));
    expect(dong.get("RUEM-SUN-50")?.ton_pos).toBe(4);
    expect(dong.get("RUEM-SUN-50")?.ten).toBe(RUEM.ten_hien_thi);
    expect(dong.get("JEEARA-FOAM-120")?.ton_pos).toBe(2);
    expect(kq.thuongHieu).toEqual(expect.arrayContaining(["JEEARA", "RUEM"]));
  });

  it("Đối soát POS: dòng lô cũ chưa có san_pham_id được khớp lại theo mã hàng hoặc mã vạch", () => {
    const dongPos = (id: number, ma_hang: string, ton: number) => ({
      id,
      lo: "lo-cu",
      ngay: "2026-12-12",
      san_pham_id: null,
      ma_hang,
      ton,
      nguoi: "ql",
      luc: "2026-12-12T10:00:00.000Z",
    });
    const { dong, khongKhop } = tinhDoiChieuPos(
      [dongPos(1, "jeeara-foam-120", 3), dongPos(2, RUEM.barcode!, 5), dongPos(3, "MA_LA", 1)],
      new Map(),
      new Map(),
      [...SAN_PHAM, RUEM, JEEARA],
    );
    expect(khongKhop.map((x) => x.ma_hang)).toEqual(["MA_LA"]);
    expect(dong.find((d) => d.san_pham_id === "JEEARA-FOAM-120")?.ton_pos).toBe(3);
    expect(dong.find((d) => d.san_pham_id === "RUEM-SUN-50")?.ton_pos).toBe(5);
  });

  it("gợi ý tìm sản phẩm (actionTimSanPhamCa) có RUEM", async () => {
    const ds = chacChan(await actionTimSanPhamCa(NV, "ruem"));
    expect(ds.map((x) => x.id)).toContain("RUEM-SUN-50");
  });
});
