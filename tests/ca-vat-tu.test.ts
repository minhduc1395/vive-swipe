import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as A from "@/app/nhan-vien/ca/actions";
import { datLaiKhoCaTam } from "@/lib/ca/kho-ca";
import {
  chuanHoaVatTu,
  loiVatTu,
  vatTuCanGhiChu,
  vatTuThieu,
} from "@/lib/ca/hien-thi";
import type { CaVatTu, GiaTriChecklist } from "@/lib/ca/types";

const vt = (id: number, ten: string, sua: Partial<CaVatTu> = {}): CaVatTu => ({
  id,
  ten,
  don_vi: null,
  dang_dung: true,
  thu_tu: id * 10,
  ghi_chu_khi_thieu: false,
  kieu: "muc",
  ...sua,
});
const DS = [
  vt(1, "Bông tẩy trang"),
  vt(3, "Sample", { ghi_chu_khi_thieu: true }),
  vt(9, "Khác", { ghi_chu_khi_thieu: true, kieu: "khac" }),
];

describe("#199 · vật tư phiếu ca (hàm thuần)", () => {
  it("chuẩn hóa: đọc dạng cũ (số) và dạng mới, bỏ giá trị lạ", () => {
    expect(chuanHoaVatTu({ "1": 2, "2": 1, "3": 0 })).toEqual({
      "1": { muc: 2 },
      "2": { muc: 1 },
      "3": { muc: 0 },
    });
    expect(
      chuanHoaVatTu({
        "3": { muc: 1, ghi_chu: "  mặt nạ  " },
        "9": { co: true, ghi_chu: "ống hút" },
        "4": { muc: 7, ghi_chu: "" },
        "5": 3,
        "6": "du",
        "7": null,
        "8": { co: false },
      }),
    ).toEqual({ "3": { muc: 1, ghi_chu: "mặt nạ" }, "9": { co: true, ghi_chu: "ống hút" } });
    expect(chuanHoaVatTu(null)).toEqual({});
    expect(chuanHoaVatTu([1, 2])).toEqual({});
    expect(chuanHoaVatTu(undefined)).toEqual({});
  });

  it("Sample còn ít / hết thì cần ghi chú; đủ thì không; món thường không bao giờ cần", () => {
    const [bong, sample, khac] = DS;
    expect(vatTuCanGhiChu(sample, { muc: 2 })).toBe(false);
    expect(vatTuCanGhiChu(sample, { muc: 1 })).toBe(true);
    expect(vatTuCanGhiChu(sample, { muc: 0 })).toBe(true);
    expect(vatTuCanGhiChu(sample, undefined)).toBe(false);
    expect(vatTuCanGhiChu(bong, { muc: 0 })).toBe(false);
    expect(vatTuCanGhiChu(khac, { co: true })).toBe(true);
    expect(vatTuCanGhiChu(khac, { co: false, ghi_chu: "x" })).toBe(false);
    expect(vatTuCanGhiChu(khac, undefined)).toBe(false);
  });

  it("câu lỗi khi thiếu ghi chú", () => {
    expect(loiVatTu(DS, {})).toBeNull();
    expect(loiVatTu(DS, { "1": { muc: 0 }, "3": { muc: 2 } })).toBeNull();
    expect(loiVatTu(DS, { "3": { muc: 1 } })).toBe("Sample: ghi loại nào sắp hết");
    expect(loiVatTu(DS, { "3": { muc: 0, ghi_chu: "   " } })).toBe("Sample: ghi loại nào sắp hết");
    expect(loiVatTu(DS, { "3": { muc: 1, ghi_chu: "mặt nạ" } })).toBeNull();
    expect(loiVatTu(DS, { "9": { co: true } })).toBe("Vật tư khác: ghi món nào sắp hết");
    expect(loiVatTu(DS, { "9": { co: true, ghi_chu: "ống hút" } })).toBeNull();
    // Phiếu cũ lưu số: Sample = 1 không có ghi chú thì vẫn đọc được, và bị nhắc khi sửa lại
    expect(loiVatTu(DS, chuanHoaVatTu({ "1": 2, "3": 1 }))).toBe("Sample: ghi loại nào sắp hết");
  });

  it("danh sách vật tư thiếu kèm ghi chú", () => {
    expect(
      vatTuThieu(DS, {
        "1": { muc: 0 },
        "3": { muc: 1, ghi_chu: "mặt nạ" },
        "9": { co: true, ghi_chu: "ống hút" },
      }),
    ).toEqual(["Bông tẩy trang hết", "Sample còn ít (mặt nạ)", "Khác (ống hút)"]);
    expect(vatTuThieu(DS, { "1": { muc: 2 }, "9": { ghi_chu: "x" } })).toEqual([]);
  });
});

const NV = "thu:nhan_vien";

function chacChan<T>(kq: A.KetQuaCa<T>): T {
  if (!kq.ok) throw new Error(`Mong ok, nhận ${kq.ma}: ${kq.loi}`);
  return kq.data;
}

describe("#199 · vật tư phiếu ca (server, kho tạm)", () => {
  beforeEach(() => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    datLaiKhoCaTam();
  });
  afterEach(() => vi.unstubAllEnvs());

  async function phieuMoCaDuChecklist() {
    const muc = chacChan(await A.actionMucChecklist(NV, "mo_ca"));
    const checklist: Record<string, GiaTriChecklist> = {};
    for (const m of muc) if (m.bat_buoc) checklist[String(m.id)] = m.kieu === "ghi_chu" ? "ok" : true;
    return chacChan(await A.actionTaoPhieu(NV, { loai: "mo_ca", checklist }));
  }

  it("kho tạm có danh sách mới: Sample cần ghi chú, Khác là ô tích", async () => {
    const { vatTu } = chacChan(await A.actionHomNayCa(NV));
    expect(vatTu.map((v) => v.ten)).toEqual([
      "Bông tẩy trang",
      "Nước tẩy trang",
      "Sample",
      "Túi giấy VIVE",
      "Giấy in bill",
      "Nước lọc",
      "Ghim",
      "Băng keo",
      "Khác",
    ]);
    expect(vatTu.find((v) => v.ten === "Sample")).toMatchObject({ ghi_chu_khi_thieu: true, kieu: "muc" });
    expect(vatTu.find((v) => v.ten === "Khác")).toMatchObject({ kieu: "khac" });
    expect(vatTu.find((v) => v.ten === "Ghim")).toMatchObject({ ghi_chu_khi_thieu: false, kieu: "muc" });
  });

  it("Sample còn ít không ghi chú: không hoàn tất được; có ghi chú thì được", async () => {
    const { vatTu } = chacChan(await A.actionHomNayCa(NV));
    const sample = String(vatTu.find((v) => v.ten === "Sample")!.id);
    const p = await phieuMoCaDuChecklist();

    chacChan(await A.actionLuuNhapPhieu(NV, p.id, { vat_tu: { [sample]: { muc: 1 } } }));
    expect(await A.actionHoanTatPhieu(NV, p.id)).toMatchObject({
      ok: false,
      ma: "khong_hop_le",
      loi: "Sample: ghi loại nào sắp hết",
    });

    const daLuu = chacChan(
      await A.actionLuuNhapPhieu(NV, p.id, { vat_tu: { [sample]: { muc: 1, ghi_chu: " mặt nạ " } } }),
    );
    expect(daLuu.vat_tu[sample]).toEqual({ muc: 1, ghi_chu: "mặt nạ" });
    expect(chacChan(await A.actionHoanTatPhieu(NV, p.id)).trang_thai).toBe("xong");
  });

  it("Khác có tích mà không ghi chú thì bị chặn; không tích thì qua", async () => {
    const { vatTu } = chacChan(await A.actionHomNayCa(NV));
    const khac = String(vatTu.find((v) => v.kieu === "khac")!.id);
    const p = await phieuMoCaDuChecklist();
    chacChan(await A.actionLuuNhapPhieu(NV, p.id, { vat_tu: { [khac]: { co: true } } }));
    expect(await A.actionHoanTatPhieu(NV, p.id)).toMatchObject({
      ok: false,
      loi: "Vật tư khác: ghi món nào sắp hết",
    });
    chacChan(await A.actionLuuNhapPhieu(NV, p.id, { vat_tu: { [khac]: { co: false } } }));
    expect(chacChan(await A.actionHoanTatPhieu(NV, p.id)).trang_thai).toBe("xong");
  });

  it("server nhận dạng cũ (số) và lưu theo dạng mới; từ chối mức lạ", async () => {
    const p = await phieuMoCaDuChecklist();
    const daLuu = chacChan(await A.actionLuuNhapPhieu(NV, p.id, { vat_tu: { "1": 2, "2": 0 } }));
    expect(daLuu.vat_tu).toEqual({ "1": { muc: 2 }, "2": { muc: 0 } });
    for (const sai of [{ "1": 5 }, { "1": { muc: 3 } }, { "1": "du" }, { x: 1 }, { "1": { ghi_chu: 9 } }]) {
      expect(
        await A.actionLuuNhapPhieu(NV, p.id, { vat_tu: sai as never }),
      ).toMatchObject({ ok: false, ma: "khong_hop_le" });
    }
  });
});
