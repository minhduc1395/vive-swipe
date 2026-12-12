import { describe, expect, it } from "vitest";
import { DEALS, SAN_PHAM } from "@/lib/data";
import type { Deal } from "@/lib/data/types";
import {
  banLuuTu,
  docBanLuu,
  giaiDoan,
  nhomKhuyenMai,
  soKhacBiet,
} from "@/lib/nhan-vien/khuyen-mai";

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
