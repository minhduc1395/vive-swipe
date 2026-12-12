import { describe, expect, it } from "vitest";
import { DEALS, SAN_PHAM, type SanPham } from "@/lib/data";
import { tinhGio } from "@/lib/deals/gio-hang";
import { layDealHienThi } from "@/lib/deals/hien-thi";

/**
 * Deal đợt 2 · Christmas Square 11/12/2026 – 03/01/2027
 * (QD-SALE-016 Mind, QD-SALE-017 Hansung, QD-SALE-018 LOPOE, phiếu F09 đợt 2). BOD 12/12 cho đưa lên web.
 */
const NGAY_DOT_2 = "2026-12-12";
const ID_DOT_2 = [
  "LP-SRM-2T1",
  "LP-AMP-2T1",
  "LP-KEM-2T1",
  "HAN-BEAUND-TIELA",
  "HAN-BEAUND-LALU",
  "HAN-TIELA-600",
  "MIND-CB1",
  "MIND-CB2",
  "MIND-CB3",
  "MIND-QUA-2",
  "MIND-QUA-1",
];

// RUEM, JEEARA chỉ có trên Supabase (không có trong data/products.csv): thêm bản rút gọn để thử engine
const spMau = SAN_PHAM[0];
const SP_MIND: SanPham[] = [
  { ...spMau, id: "RUEM-TONER-110", thuong_hieu: "RUEM", ten_hien_thi: "Nước cân bằng Vital Hydrating Toner", gia_ban: 620_000, gia_goc: 620_000, hien_thi: true },
  { ...spMau, id: "RUEM-SUN-50", thuong_hieu: "RUEM", ten_hien_thi: "Kem chống nắng Tone-up UV Sunscreen", gia_ban: 620_000, gia_goc: 620_000, hien_thi: true },
  { ...spMau, id: "8809254249782", thuong_hieu: "JEEARA", ten_hien_thi: "Nước cân bằng Vital Hydrating Balancer Toner", gia_ban: 600_000, gia_goc: null, hien_thi: true },
  { ...spMau, id: "8809254381345", thuong_hieu: "JEEARA", ten_hien_thi: "Kem chống nắng Tone-up UV Sunscreen", gia_ban: 600_000, gia_goc: null, hien_thi: true },
  { ...spMau, id: "8809722452683", thuong_hieu: "RUEM", ten_hien_thi: "Dầu gội RUEM Shampoo", gia_ban: 310_000, gia_goc: null, hien_thi: true },
  { ...spMau, id: "8809722452690", thuong_hieu: "RUEM", ten_hien_thi: "Dầu xả RUEM Conditioner", gia_ban: 310_000, gia_goc: null, hien_thi: true },
  { ...spMau, id: "8809975194378", thuong_hieu: "RUEM", ten_hien_thi: "Kem dưỡng body White Tone-up Body Cream", gia_ban: 480_000, gia_goc: null, hien_thi: true },
  { ...spMau, id: "8809872442336", thuong_hieu: "RUEM", ten_hien_thi: "Tẩy tế bào chết toàn thân Deep Clearing Body Scrub", gia_ban: 380_000, gia_goc: null, hien_thi: true },
  { ...spMau, id: "JEEARA-FOAM-120", thuong_hieu: "JEEARA", ten_hien_thi: "Sữa rửa mặt Creamy & Pure Cleansing Foam", gia_ban: 190_000, gia_goc: 190_000, hien_thi: true },
];
const SP = [...SAN_PHAM, ...SP_MIND];

describe("deal đợt 2 (11/12/2026 – 03/01/2027)", () => {
  it("ngày 12/12 hiện đúng 11 deal đợt 2 (9 + MIND-CB1, MIND-CB3 chốt sau) + Uniura mua 4 tặng 1 (BOD 12/12); deal đợt 1 khác không hiện", () => {
    const hien = layDealHienThi(DEALS, NGAY_DOT_2).map((d) => d.id).sort();
    expect(hien).toEqual([...ID_DOT_2, "DC-05"].sort());
    expect(hien).not.toContain("LOPOE-25");
  });

  it("trước 11/12 và sau 03/01 không hiện deal đợt 2", () => {
    expect(layDealHienThi(DEALS, "2026-12-10").map((d) => d.id)).toEqual(["DC-05"]);
    expect(layDealHienThi(DEALS, "2027-01-03")).toHaveLength(12);
    expect(layDealHienThi(DEALS, "2027-01-04")).toEqual([]);
  });

  it("Uniura mua 4 tặng 1 chạy tiếp đợt 2: 5 miếng 396.000đ, 4 miếng vẫn 99.000đ/miếng", () => {
    const nam = tinhGio([{ san_pham_id: "8800274071278", so_luong: 3 }, { san_pham_id: "8800274071247", so_luong: 2 }], SP, DEALS, NGAY_DOT_2);
    expect(nam.tong_tam_tinh).toBe(396_000);
    const bon = tinhGio([{ san_pham_id: "8800274071278", so_luong: 4 }], SP, DEALS, NGAY_DOT_2);
    expect(bon.tong_tam_tinh).toBe(396_000);
    expect(bon.tiet_kiem).toBe(0);
  });

  it("LOPOE mua 2 tính tiền 1: giá combo = giá niêm yết 1 món (QD-SALE-018)", () => {
    const gia: Record<string, [string, number]> = {
      "LP-SRM-2T1": ["LOPOE-CF", 249_000],
      "LP-AMP-2T1": ["LOPOE-AMP", 419_000],
      "LP-KEM-2T1": ["LOPOE-CR", 549_000],
    };
    for (const [id, [sp, giaCombo]] of Object.entries(gia)) {
      const deal = DEALS.find((d) => d.id === id)!;
      expect(deal.thanh_phan).toEqual([{ id: sp, so_luong: 2 }]);
      expect(deal.gia_combo).toBe(giaCombo);
      expect(SAN_PHAM.find((s) => s.id === sp)?.gia_ban).toBe(giaCombo);
      const kq = tinhGio([{ loai: "combo", deal_id: id, so_luong: 1 }], SP, DEALS, NGAY_DOT_2);
      expect(kq.tong_tam_tinh).toBe(giaCombo);
      expect(kq.tiet_kiem).toBe(giaCombo);
    }
  });

  it("LOPOE mua lẻ kèm món khác: giữ giá niêm yết, không giảm 25%; 2 món lẻ thì gợi ý đổi combo", () => {
    const kq = tinhGio(
      [
        { san_pham_id: "LOPOE-CF", so_luong: 2 },
        { san_pham_id: "8809198846184", so_luong: 1 },
      ],
      SP,
      DEALS,
      NGAY_DOT_2
    );
    const dong = kq.cac_dong.find((d) => d.id === "LOPOE-CF")!;
    expect(dong.don_gia_sau_uu_dai).toBe(249_000);
    expect(dong.deal_ap_dung).toEqual([]);
    expect(kq.goi_y_doi_combo.map((g) => g.deal_id)).toContain("LP-SRM-2T1");
  });

  it("máy Beaund lớn tặng kem Tiela; máy uốn mi tặng Laluseed (QD-SALE-017)", () => {
    const kq1 = tinhGio([{ san_pham_id: "8809953160081", so_luong: 1 }], SP, DEALS, NGAY_DOT_2);
    expect(kq1.tong_tam_tinh).toBe(2_990_000);
    expect(kq1.qua_cong_them).toEqual(["1 kem dưỡng thể Tiela Perfume Body Cream · Pure 200ml cho mỗi máy"]);

    const kq2 = tinhGio([{ san_pham_id: "8809953160012", so_luong: 1 }], SP, DEALS, NGAY_DOT_2);
    expect(kq2.tong_tam_tinh).toBe(839_000);
    expect(kq2.qua_cong_them).toEqual(["1 Laluseed Peeling Gel cho mỗi máy"]);
  });

  it("Tiela: mốc 600.000 tính trên tiền Tiela, không tính món nhãn khác (phiếu F09)", () => {
    // kem 519.000 + scrub 399.000 = 918.000: đủ mốc
    const du = tinhGio(
      [
        { san_pham_id: "8800282110143", so_luong: 1 },
        { san_pham_id: "8800282110167", so_luong: 1 },
      ],
      SP,
      DEALS,
      NGAY_DOT_2
    );
    expect(du.qua_cong_them).toEqual(["1 Laluseed Peeling Gel"]);

    // scrub 399.000 + sữa rửa mặt 199.000 = 598.000: không đủ mốc (F09 ghi rõ)
    const thieu = tinhGio(
      [
        { san_pham_id: "8800282110167", so_luong: 1 },
        { san_pham_id: "8800282110181", so_luong: 1 },
      ],
      SP,
      DEALS,
      NGAY_DOT_2
    );
    expect(thieu.qua_cong_them).toEqual([]);

    // 1 kem Tiela 519.000 + món nhãn khác: hóa đơn trên 600.000 nhưng tiền Tiela chưa đủ
    const nhanKhac = tinhGio(
      [
        { san_pham_id: "8800282110143", so_luong: 1 },
        { san_pham_id: "8809198846184", so_luong: 1 },
      ],
      SP,
      DEALS,
      NGAY_DOT_2
    );
    expect(nhanKhac.tong_tam_tinh).toBeGreaterThan(600_000);
    expect(nhanKhac.qua_cong_them).toEqual([]);
  });

  it("RUEM, JEEARA: mua lẻ tặng mặt nạ; combo 1.150.000 nhận quà combo, không cộng quà lẻ (QD-SALE-016)", () => {
    const le = tinhGio(
      [
        { san_pham_id: "RUEM-TONER-110", so_luong: 1 },
        { san_pham_id: "JEEARA-FOAM-120", so_luong: 1 },
      ],
      SP,
      DEALS,
      NGAY_DOT_2
    );
    expect(le.tong_tam_tinh).toBe(810_000);

    // BOD 13/12: JEEARA toner MIN012, kem chống nắng MIN003 mua lẻ cũng tặng 2 miếng
    const jeeara = tinhGio([{ san_pham_id: "8809254249782", so_luong: 1 }, { san_pham_id: "8809254381345", so_luong: 1 }], SP, DEALS, NGAY_DOT_2);
    expect(jeeara.tong_tam_tinh).toBe(1_200_000);
    expect(jeeara.qua_cong_them).toEqual(["2 miếng mặt nạ Ruem Peptide Moisture Deep Mask cho mỗi sản phẩm"]);
    // BOD 13/12: RUEM body cream MIN014, body scrub MIN011 mua lẻ cũng tặng 2 miếng
    const body = tinhGio([{ san_pham_id: "8809975194378", so_luong: 1 }, { san_pham_id: "8809872442336", so_luong: 1 }], SP, DEALS, NGAY_DOT_2);
    expect(body.tong_tam_tinh).toBe(860_000);
    expect(body.qua_cong_them).toEqual(["2 miếng mặt nạ Ruem Peptide Moisture Deep Mask cho mỗi sản phẩm"]);
    // Dầu gội lẻ không quà
    const goi = tinhGio([{ san_pham_id: "8809722452683", so_luong: 1 }], SP, DEALS, NGAY_DOT_2);
    expect(goi.qua_cong_them).toEqual([]);
    expect(le.qua_cong_them).toEqual([
      "2 miếng mặt nạ Ruem Peptide Moisture Deep Mask cho mỗi sản phẩm",
      "1 miếng mặt nạ Ruem Peptide Moisture Deep Mask cho mỗi sản phẩm",
    ]);

    const combo = tinhGio([{ loai: "combo", deal_id: "MIND-CB2", so_luong: 1 }], SP, DEALS, NGAY_DOT_2);
    expect(combo.tong_le).toBe(1_240_000);
    expect(combo.tong_tam_tinh).toBe(1_150_000);
    expect(combo.tiet_kiem).toBe(90_000);
    expect(combo.qua_du_kien).toBe("4 miếng mặt nạ Ruem Peptide Moisture Deep Mask");
    expect(combo.qua_cong_them).toEqual([]);

    // BOD 12/12: MIND-CB1 (JEEARA 600K + 600K → 1.100.000), MIND-CB3 (gội + xả 310K + 310K → 600.000)
    const cb1 = tinhGio([{ loai: "combo", deal_id: "MIND-CB1", so_luong: 1 }], SP, DEALS, NGAY_DOT_2);
    expect([cb1.tong_le, cb1.tong_tam_tinh, cb1.tiet_kiem]).toEqual([1_200_000, 1_100_000, 100_000]);
    expect(cb1.qua_du_kien).toBe("4 miếng mặt nạ Ruem Peptide Moisture Deep Mask");
    const cb3 = tinhGio([{ loai: "combo", deal_id: "MIND-CB3", so_luong: 1 }], SP, DEALS, NGAY_DOT_2);
    expect([cb3.tong_le, cb3.tong_tam_tinh, cb3.tiet_kiem]).toEqual([620_000, 600_000, 20_000]);
    expect(cb3.qua_du_kien).toBe("4 miếng mặt nạ Ruem Peptide Moisture Deep Mask");
  });

  it("deal đợt 2 đủ bản tiếng Anh và không ghi số giới hạn khi chưa có số thật", () => {
    for (const id of ID_DOT_2) {
      const d = DEALS.find((x) => x.id === id)!;
      expect(d.ten_en, id).toBeTruthy();
      expect(d.dieu_kien_en, id).toBeTruthy();
      expect(d.hook_en, id).toBeTruthy();
      expect(d.gioi_han, id).toBeUndefined();
      expect(d.gioi_han_qua, id).toBeUndefined();
      expect(d.bat_dau).toBe("2026-12-11");
      expect(d.ket_thuc).toBe("2027-01-03");
    }
  });
  it("mã POS: 3 combo LOPOE (KiotViet thật), Uniura CB01–CB04, 3 combo Mind MIND-CB1/2/3 (BOD 12/12)", () => {
    const coMa = DEALS.filter((d) => d.ma_pos).map((d) => [d.id, d.ma_pos]);
    expect(coMa).toEqual([
      ["DC-05", "CB01–CB04"],
      ["LP-SRM-2T1", "CB_LOPOE_L1"],
      ["LP-AMP-2T1", "CB_LOPOE_L2"],
      ["LP-KEM-2T1", "CB_LOPOE_L3"],
      ["MIND-CB1", "MIND-CB1"],
      ["MIND-CB2", "MIND-CB2"],
      ["MIND-CB3", "MIND-CB3"],
    ]);
  });
});
