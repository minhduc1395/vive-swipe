import { describe, expect, it } from "vitest";
import {
  nhanDangHien,
  phanTichInline,
  phanTichMarkdown,
  tomTatMarkdown,
} from "@/lib/ca/thong-bao-so-tay";
import { bocChon, doiDauDong, lui, suaTungDong } from "@/lib/ca/soan-markdown";

describe("Markdown mở rộng: gạch chân, màu, lùi vào", () => {
  it("++gạch chân++ và [chữ]{màu} trong bảng màu cố định", () => {
    expect(phanTichInline("Nhớ ++kiểm kho++ và [đóng ca]{do}")).toEqual([
      { loai: "text", noiDung: "Nhớ " },
      { loai: "u", noiDung: "kiểm kho" },
      { loai: "text", noiDung: " và " },
      { loai: "mau", mau: "do", noiDung: "đóng ca" },
    ]);
  });

  it("nhận tên màu có dấu, màu lạ thì chỉ giữ chữ (không nhận mã màu tuỳ ý)", () => {
    expect(phanTichInline("[a]{Xanh dương}")).toEqual([
      { loai: "mau", mau: "xanh-duong", noiDung: "a" },
    ]);
    expect(phanTichInline("[a]{#ff0000}")).toEqual([{ loai: "text", noiDung: "a" }]);
    expect(phanTichInline("[a]{toString}")).toEqual([{ loai: "text", noiDung: "a" }]);
  });

  it("link [chữ](url) vẫn là link, không lẫn với màu", () => {
    const ds = phanTichInline("[web](https://viveshop.com.vn) và [x]{tim}");
    expect(ds[0]).toEqual({ loai: "link", chu: "web", url: "https://viveshop.com.vn/" });
    expect(ds[2]).toEqual({ loai: "mau", mau: "tim", noiDung: "x" });
  });

  it("lùi vào bằng 2 dấu cách đầu dòng cho đoạn và mục danh sách, tối đa 4 mức", () => {
    const b = phanTichMarkdown("Dòng thường\n\n    Lùi 2 mức\n\n- a\n  - b\n");
    expect(b[0]).toEqual({ loai: "p", inlines: [{ loai: "text", noiDung: "Dòng thường" }] });
    expect(b[1]).toMatchObject({ loai: "p", thut: 2 });
    expect(b[2]).toMatchObject({ loai: "ul", thut: [0, 1] });
    expect(phanTichMarkdown("              xa")[0]).toMatchObject({ thut: 4 });
  });

  it("tóm tắt bỏ ký hiệu kể cả lồng nhau", () => {
    expect(tomTatMarkdown("[**Gấp**]{do}: ++đếm quầy++")).toBe("Gấp: đếm quầy");
  });
});

describe("Nhãn Mới / Quan trọng", () => {
  const bayGio = Date.parse("2026-12-13T00:00:00Z");
  it("Mới chỉ hiện 3 ngày kể từ giờ đăng; Quan trọng luôn hiện", () => {
    expect(nhanDangHien({ nhan: "moi", dang_luc: "2026-12-11T00:00:00Z" }, bayGio)).toBe("moi");
    expect(nhanDangHien({ nhan: "moi", dang_luc: "2026-12-09T00:00:00Z" }, bayGio)).toBeNull();
    expect(nhanDangHien({ nhan: "quan_trong", dang_luc: "2026-01-01T00:00:00Z" }, bayGio)).toBe(
      "quan_trong",
    );
    expect(nhanDangHien({ nhan: null, dang_luc: "2026-12-12T00:00:00Z" }, bayGio)).toBeNull();
  });
});

describe("Thanh công cụ soạn", () => {
  it("bọc chữ chọn, bấm lại thì bỏ", () => {
    const a = bocChon("xin chào", 4, 8, "**", "**");
    expect(a).toEqual({ giaTri: "xin **chào**", chonTu: 6, chonDen: 10 });
    expect(bocChon(a.giaTri, a.chonTu, a.chonDen, "**", "**").giaTri).toBe("xin chào");
  });

  it("chưa chọn gì thì chèn chữ mẫu và chọn sẵn", () => {
    expect(bocChon("ab", 1, 1, "[", "]{do}")).toEqual({
      giaTri: "a[chữ]{do}b",
      chonTu: 2,
      chonDen: 5,
    });
  });

  it("đầu dòng: danh sách đánh số theo thứ tự, bấm lại thì bỏ, giữ lùi vào", () => {
    const kq = suaTungDong("a\nb", 0, 3, (d, i) => doiDauDong(d, "1. ", i));
    expect(kq.giaTri).toBe("1. a\n2. b");
    expect(suaTungDong(kq.giaTri, 0, kq.giaTri.length, (d, i) => doiDauDong(d, "1. ", i)).giaTri).toBe(
      "a\nb",
    );
    expect(doiDauDong("  - x", "> ", 0)).toBe("  > x");
  });

  it("lùi vào / lùi ra, không quá 4 mức", () => {
    expect(lui("x", true)).toBe("  x");
    expect(lui("  x", false)).toBe("x");
    expect(lui("        x", true)).toBe("        x");
  });
});
