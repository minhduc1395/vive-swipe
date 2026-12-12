import { describe, expect, it } from "vitest";
import { SAN_PHAM } from "@/lib/data";
import { timSanPhamNhap } from "@/lib/ca/nhap-hang";
import { gopSanPhamCa } from "@/app/nhan-vien/ca/san-pham-ca";

describe("App Ca: sản phẩm lấy cả từ bảng san_pham (BOD 12/12, RUEM)", () => {
  const RUEM = { ...SAN_PHAM[0], id: "RUEM-TONER-110", barcode: null, ten_hien_thi: "Nước cân bằng RUEM Vital Hydrating Toner", thuong_hieu: "RUEM" };

  it("bản tĩnh không có RUEM: gợi ý đếm trống (nguyên nhân lỗi)", () => {
    expect(timSanPhamNhap(SAN_PHAM, "ruem")).toHaveLength(0);
  });

  it("gộp DB: mã chỉ có trên DB hiện ở gợi ý; dòng DB đè dòng tĩnh", () => {
    const gop = gopSanPhamCa(SAN_PHAM, [RUEM, { ...SAN_PHAM[1], ten_hien_thi: "Tên mới" }]);
    expect(gop).toHaveLength(SAN_PHAM.length + 1);
    expect(gop.find((x) => x.id === SAN_PHAM[1].id)?.ten_hien_thi).toBe("Tên mới");
    expect(timSanPhamNhap(gop, "ruem").map((x) => x.id)).toContain("RUEM-TONER-110");
  });
});
