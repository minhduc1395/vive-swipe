import { describe, expect, it } from "vitest";
import { DEALS, SAN_PHAM } from "@/lib/data";
import type { Deal } from "@/lib/data/types";
import {
  banLuuTu,
  docBanLuu,
  giaiDoan,
  nhomKhuyenMai,
  soKhacBiet,
  soSanhGiaTri,
  tomTatDeal,
} from "@/lib/nhan-vien/khuyen-mai";
import { gopSanPham } from "@/lib/nhan-vien/tai-khuyen-mai";

const HOM_NAY = "2026-12-12";
const the = (nhom: ReturnType<typeof nhomKhuyenMai>, id: string) =>
  nhom.flatMap((n) => n.the).find((t) => t.id === id);

describe("Tab Khuyến mãi (BOD 12/12)", () => {
  const nhom = nhomKhuyenMai(DEALS, SAN_PHAM, HOM_NAY);

  it("chỉ deal đang chạy hôm nay, nhóm theo nhãn, mẫu thẻ cố định", () => {
    const ids = nhom.flatMap((n) => n.the.map((t) => t.id)).sort();
    expect(ids).toContain("LP-SRM-2T1");
    expect(ids).toContain("DC-05");
    expect(ids).not.toContain("LOPOE-25"); // đợt 1 hết 29/11
    expect(the(nhom, "LP-SRM-2T1")).toMatchObject({
      kieu: "Combo",
      nhan: "LOPOE",
      dong: { gia: "249.000đ cho 2 sản phẩm", thoiGian: "11/12 – 03/01" },
      moiBatDau: true,
      sapHet: false,
    });
    expect(the(nhom, "HAN-TIELA-600")?.dong.qua).toBe("Từ 600.000đ: 1 Laluseed Peeling Gel");
    expect(the(nhom, "HAN-TIELA-600")?.nhan).toBe("Tiela");
    expect(the(nhom, "MIND-CB2")?.dong.apDung).toContain(" + ");
    expect(giaiDoan(nhom)).toContain("11/12 – 03/01");
  });

  it("deal ẩn / đã huỷ / chưa tới ngày không hiện; sắp hết trong 3 ngày", () => {
    const goc = DEALS.find((d) => d.id === "LP-SRM-2T1") as Deal;
    const ds: Deal[] = [
      { ...goc, id: "AN", hien_thi: false },
      { ...goc, id: "HUY", trang_thai: "HUY" },
      { ...goc, id: "SAU", bat_dau: "2027-01-05", ket_thuc: "2027-01-10" },
      goc,
    ];
    const n = nhomKhuyenMai(ds, SAN_PHAM, "2027-01-02");
    expect(n.flatMap((x) => x.the.map((t) => t.id))).toEqual(["LP-SRM-2T1"]);
    expect(n[0].the[0]).toMatchObject({ sapHet: true, moiBatDau: false });
  });

  it("so khác biệt với bản đã nắm: mới, đổi (kèm giá trị cũ), đã hết", () => {
    expect(soKhacBiet(nhom, null).tong).toBe(0); // lần đầu: không báo
    const truoc = banLuuTu(nhom);
    expect(soKhacBiet(nhom, truoc).tong).toBe(0);
    truoc["LP-SRM-2T1"] = { ...truoc["LP-SRM-2T1"], dong: { ...truoc["LP-SRM-2T1"].dong, gia: "299.000đ" } };
    delete truoc["DC-05"];
    truoc["CU"] = { ten: "Deal cũ", dong: truoc["LP-AMP-2T1"].dong };
    const k = soKhacBiet(nhom, truoc);
    expect([...k.moi]).toEqual(["DC-05"]);
    expect(k.doi.get("LP-SRM-2T1")).toEqual([{ truong: "gia", truoc: "299.000đ", sau: "249.000đ cho 2 sản phẩm" }]);
    expect(k.daHet).toEqual([{ id: "CU", ten: "Deal cũ" }]);
    expect(k.tong).toBe(3);
  });

  it("thẻ đóng: tóm tắt giá + quà; mã POS lấy từ ma_pos", () => {
    const d = (id: string) => DEALS.find((x) => x.id === id) as Deal;
    expect(tomTatDeal(d("LP-SRM-2T1"))).toBe("249.000đ / 2 sp");
    expect(tomTatDeal(d("MIND-CB2"))).toBe("1.150.000đ / 2 sp · Tặng 4 miếng mặt nạ Ruem Peptide Moisture Deep Mask");
    expect(tomTatDeal(d("HAN-TIELA-600"))).toBe("Từ 600.000đ tặng 1 Laluseed Peeling Gel");
    expect(tomTatDeal(d("HAN-BEAUND-LALU"))).toBe("Tặng 1 Laluseed Peeling Gel cho mỗi máy");
    expect(tomTatDeal({ ...d("LP-SRM-2T1"), gia_combo: undefined, thanh_phan: undefined, hook: "Câu hook" })).toBe(
      "Câu hook",
    );
    expect(the(nhom, "HAN-TIELA-600")?.dong.maPos).toBe("");
    expect(the(nhom, "LP-SRM-2T1")?.dong.maPos).toBe("CB_LOPOE_L1"); // mã combo thật trên KiotViet
    // Bản đã nắm cũ (chưa có maPos) không bị báo đổi ở deal chưa có mã POS
    const khongMa = nhomKhuyenMai(
      DEALS.map((x) => ({ ...x, ma_pos: undefined })),
      SAN_PHAM,
      HOM_NAY,
    );
    const cu = JSON.parse(JSON.stringify(banLuuTu(khongMa))) as ReturnType<typeof banLuuTu>;
    for (const v of Object.values(cu)) delete (v.dong as Partial<typeof v.dong>).maPos;
    expect(soKhacBiet(khongMa, cu).tong).toBe(0);
  });

  it("sản phẩm DB đè bản tĩnh; mã chỉ có trên DB vẫn ra tên", () => {
    const moi = { ...SAN_PHAM[0], id: "RUEM-TONER-110", barcode: null, ten_hien_thi: "Nước thần RUEM", thuong_hieu: "RUEM" };
    const gop = gopSanPham(SAN_PHAM, [moi, { ...SAN_PHAM[1], ten_hien_thi: "Tên mới" }]);
    expect(gop).toHaveLength(SAN_PHAM.length + 1);
    expect(gop.find((x) => x.id === SAN_PHAM[1].id)?.ten_hien_thi).toBe("Tên mới");
    const n = nhomKhuyenMai([DEALS.find((x) => x.id === "MIND-CB2") as Deal], gop, HOM_NAY);
    expect(n[0].nhan).toContain("RUEM");
    expect(n[0].the[0].dong.apDung).toContain("Nước thần RUEM");
  });

  it("đọc bản đã nắm hỏng thì bỏ qua", () => {
    expect(docBanLuu(null)).toBeNull();
    expect(docBanLuu("{hỏng")).toBeNull();
    expect(docBanLuu("[1]")).toBeNull();
    expect(docBanLuu('{"A":{"ten":"x","dong":{}}}')).toEqual({ A: { ten: "x", dong: {} } });
  });
  it("sản phẩm chỉ có trên Supabase (RUEM) hiện tên + nhãn khi truyền danh sách đầy đủ", () => {
    const mau = SAN_PHAM[0];
    const them = [
      { ...mau, id: "RUEM-TONER-110", barcode: null, thuong_hieu: "RUEM", ten_hien_thi: "Nước cân bằng Vital Hydrating Toner" },
      { ...mau, id: "RUEM-SUN-50", barcode: null, thuong_hieu: "RUEM", ten_hien_thi: "Kem chống nắng Tone-up UV Sunscreen" },
    ];
    const t = the(nhomKhuyenMai(DEALS, [...SAN_PHAM, ...them], HOM_NAY), "MIND-CB2");
    expect(t?.nhan).toBe("RUEM");
    expect(t?.dong.apDung).toBe("Nước cân bằng Vital Hydrating Toner + Kem chống nắng Tone-up UV Sunscreen");
  });
});

describe("Tóm tắt thay đổi: từ gì sang gì (BOD 12/12)", () => {
  it("giá trị đơn: cũ → mới", () => {
    expect(soSanhGiaTri("249.000đ cho 2 sản phẩm", "259.000đ cho 2 sản phẩm")).toEqual({
      kieu: "thay",
      truoc: "249.000đ cho 2 sản phẩm",
      sau: "259.000đ cho 2 sản phẩm",
    });
  });

  it("danh sách áp dụng còn chung mục: chỉ nổi mục thêm, mục bỏ", () => {
    expect(soSanhGiaTri("Toner A, Serum B, Kem C", "Toner A, Kem C, Sữa rửa mặt D")).toEqual({
      kieu: "danh-sach",
      noi: ", ",
      muc: [
        { chu: "Toner A", trangThai: "giu" },
        { chu: "Kem C", trangThai: "giu" },
        { chu: "Sữa rửa mặt D", trangThai: "them" },
        { chu: "Serum B", trangThai: "bo" },
      ],
    });
    expect(soSanhGiaTri("Toner A + Kem C", "2 × Toner A + Kem C").kieu).toBe("danh-sach");
  });

  it("danh sách không còn mục chung, hoặc trống: hiện cũ → mới", () => {
    expect(soSanhGiaTri("Toner A, Kem C", "Serum B, Sữa D").kieu).toBe("thay");
    expect(soSanhGiaTri("", "Toner A")).toEqual({ kieu: "thay", truoc: "", sau: "Toner A" });
  });
});
