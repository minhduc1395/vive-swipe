import { describe, expect, it } from "vitest";
import { SAN_PHAM } from "@/lib/data";
import type { SanPham } from "@/lib/data/types";
import { TRANG_CHU_CONFIG } from "@/lib/trang-chu";
import { anhTheHangMoi, chonHangMoi } from "@/lib/trang-chu/hang-moi";

/** 12/12: hàng "Hàng mới về" ở trang chủ (nhãn mới nhập, hiện ngẫu nhiên, bỏ sản phẩm chưa có ảnh). */
const mau = SAN_PHAM[0];
function sp(id: string, thuongHieu: string, them: Partial<SanPham> = {}): SanPham {
  return { ...mau, id, barcode: null, thuong_hieu: thuongHieu, ten_goc: id, ten_hien_thi: id, anh: null, hien_thi: true, con_hang: "true", ...them };
}

// Các mã RUEM/JEEARA có ảnh trong repo (public/san-pham/<mã>/the.webp)
const CO_ANH = ["RUEM-TONER-110", "RUEM-LOTION-300", "RUEM-TXA-50", "RUEM-SUN-50", "JEEARA-SERUM-50", "JEEARA-FOAM-120"];
const DANH_SACH: SanPham[] = [
  ...CO_ANH.map((id) => sp(id, id.startsWith("RUEM") ? "Ruem" : "JEEARA")),
  sp("RUEM-CHUA-CO-ANH-TEST", "RUEM"), // mã giả lập chưa có ảnh (W086 đã thêm ảnh thật cho 8809722452683)
  sp("LOPOE-CF", "LOPOE"), // nhãn khác
];

describe("chonHangMoi", () => {
  it("chỉ lấy nhãn đã khai báo (không phân biệt hoa thường) và bỏ sản phẩm chưa có ảnh", () => {
    const kq = chonHangMoi(DANH_SACH, ["RUEM", "JEEARA"], 10);
    expect(kq.map((s) => s.id).sort()).toEqual([...CO_ANH].sort());
  });

  it("bỏ sản phẩm đang ẩn hoặc hết hàng", () => {
    const ds = [sp("RUEM-TONER-110", "RUEM", { hien_thi: false }), sp("RUEM-SUN-50", "RUEM", { con_hang: "false" }), sp("RUEM-TXA-50", "RUEM")];
    expect(chonHangMoi(ds, ["RUEM"], 10).map((s) => s.id)).toEqual(["RUEM-TXA-50"]);
  });

  it("giới hạn số thẻ", () => {
    expect(chonHangMoi(DANH_SACH, ["RUEM", "JEEARA"], 4)).toHaveLength(4);
  });

  it("thứ tự theo số ngẫu nhiên: khác nhau giữa các lần, cùng số thì cùng thứ tự", () => {
    const tao = (hat: number) => {
      let x = hat;
      return () => {
        x = (x * 9301 + 49297) % 233280;
        return x / 233280;
      };
    };
    const a = chonHangMoi(DANH_SACH, ["RUEM", "JEEARA"], 6, tao(1)).map((s) => s.id);
    const b = chonHangMoi(DANH_SACH, ["RUEM", "JEEARA"], 6, tao(1)).map((s) => s.id);
    const c = chonHangMoi(DANH_SACH, ["RUEM", "JEEARA"], 6, tao(7)).map((s) => s.id);
    expect(a).toEqual(b);
    expect(c).not.toEqual(a);
    expect([...c].sort()).toEqual([...a].sort());
  });

  it("không có sản phẩm hợp lệ thì trả mảng rỗng (khối ẩn)", () => {
    expect(chonHangMoi(SAN_PHAM, ["RUEM", "JEEARA"], 6)).toEqual([]);
  });

  it("ảnh thẻ ưu tiên ảnh trong repo", () => {
    expect(anhTheHangMoi(sp("RUEM-SUN-50", "RUEM"))).toMatch(/^\/san-pham\/RUEM-SUN-50\/the\.webp/);
    expect(anhTheHangMoi(sp("RUEM-CHUA-CO-ANH-TEST", "RUEM"))).toBeNull();
  });
});

describe("cấu hình hang_moi trong trang-chu.yaml", () => {
  it("có nhãn RUEM, JEEARA, 6 thẻ và nút về danh mục", () => {
    const h = TRANG_CHU_CONFIG.hang_moi;
    expect(h).toBeDefined();
    expect(h!.thuong_hieu).toEqual(["RUEM", "JEEARA"]);
    expect(h!.so_the).toBe(6);
    expect(h!.nut.den).toBe("/danh-muc");
  });
});

describe("khối Quà LOPOE", () => {
  it("12/12: ẩn khối Từ 800K tặng LOPOE (BAC-HOA-DON hết 29/11)", () => {
    expect(TRANG_CHU_CONFIG.qua_lopoe.hien).toBe(false);
  });
});
