import { describe, expect, it } from "vitest";
import {
  SO_TAY_KHUNG_MAC_DINH,
  demChuaDoc,
  laUrlAnToan,
  nhomSoTay,
  phanTichMarkdown,
  thongBaoDangHien,
  thongBaoNoiBatHomNay,
  type CaThongBao,
} from "@/lib/ca/thong-bao-so-tay";

const TB_MAU: CaThongBao[] = [
  {
    id: 1,
    tieu_de: "Tin thường cũ",
    noi_dung: "Nội dung 1",
    loai: "chung",
    ghim: false,
    hien_tu: "2026-12-01",
    hien_den: "2026-12-20",
    dang_dung: true,
    tao_boi: "u1",
    tao_luc: "2026-12-09T08:00:00.000Z",
    cap_nhat_luc: "2026-12-09T08:00:00.000Z",
  },
  {
    id: 2,
    tieu_de: "Tin ghim sự kiện",
    noi_dung: "Nội dung 2",
    loai: "su_kien",
    ghim: true,
    hien_tu: "2026-12-10",
    hien_den: "2026-12-15",
    dang_dung: true,
    tao_boi: "u1",
    tao_luc: "2026-12-08T08:00:00.000Z",
    cap_nhat_luc: "2026-12-08T08:00:00.000Z",
  },
  {
    id: 3,
    tieu_de: "Tin hết hạn",
    noi_dung: "Không hiện",
    loai: "khuyen_mai",
    ghim: true,
    hien_tu: "2026-12-01",
    hien_den: "2026-12-09",
    dang_dung: true,
    tao_boi: "u1",
    tao_luc: "2026-12-09T10:00:00.000Z",
    cap_nhat_luc: "2026-12-09T10:00:00.000Z",
  },
  {
    id: 4,
    tieu_de: "Tin đã ẩn",
    noi_dung: "Không hiện",
    loai: "chung",
    ghim: false,
    hien_tu: null,
    hien_den: null,
    dang_dung: false,
    tao_boi: "u1",
    tao_luc: "2026-12-10T01:00:00.000Z",
    cap_nhat_luc: "2026-12-10T01:00:00.000Z",
  },
];

describe("W081 · Thông báo & Sổ tay app Ca", () => {
  it("lọc thông báo đang hiện theo dang_dung và hien_tu/hien_den, ghim lên đầu", () => {
    const kq = thongBaoDangHien(TB_MAU, "2026-12-10");
    expect(kq.map((x) => x.id)).toEqual([2, 1]);
    expect(demChuaDoc(kq, new Set([2]))).toBe(1);
    expect(thongBaoNoiBatHomNay(kq, new Set([2]), 2).map((x) => x.id)).toEqual([1]);
    expect(thongBaoNoiBatHomNay(kq, new Set([1, 2]), 2).map((x) => x.id)).toEqual([2]);
  });

  it("phanTichMarkdown parse đúng đậm/nghiêng/danh sách/link và chặn HTML/javascript:", () => {
    const md = [
      "## Tiêu đề",
      "Chú ý **quan trọng** và *nhấn mạnh*.",
      "- Mục 1 [xem](/nhan-vien/ca)",
      "- Mục 2 [bấm](javascript:alert(1))",
      "<script>alert('xss')</script>",
    ].join("\n");

    const blocks = phanTichMarkdown(md);
    expect(blocks[0]?.loai).toBe("h");
    expect(blocks[1]?.loai).toBe("p");
    expect(blocks[2]?.loai).toBe("ul");
    if (blocks[2]?.loai === "ul") {
      expect(blocks[2].muc[0].some((t) => t.loai === "link" && t.url === "/nhan-vien/ca")).toBe(true);
      // Link javascript: phải hạ thành text thường
      expect(blocks[2].muc[1].some((t) => t.loai === "link")).toBe(false);
    }
    expect(blocks[3]?.loai).toBe("p");
    if (blocks[3]?.loai === "p") {
      expect(blocks[3].inlines[0]).toEqual({ loai: "text", noiDung: "<script>alert('xss')</script>" });
    }
    expect(laUrlAnToan("javascript:alert(1)")).toBeNull();
    expect(laUrlAnToan("//evil.com")).toBeNull();
    expect(laUrlAnToan("https://vive.vn/hd")).toBe("https://vive.vn/hd");
  });

  it("sổ tay có đủ 8 mục khung theo nhóm và tìm không dấu được", () => {
    expect(SO_TAY_KHUNG_MAC_DINH).toHaveLength(8);
    const nhom = nhomSoTay(SO_TAY_KHUNG_MAC_DINH, "");
    expect(nhom.map((n) => n.nhom)).toEqual([
      "Dùng app Ca làm việc",
      "Tại quầy",
      "Liên hệ",
    ]);
    const timKhongDau = nhomSoTay(SO_TAY_KHUNG_MAC_DINH, "hoa don do");
    expect(timKhongDau).toHaveLength(1);
    expect(timKhongDau[0]?.bai[0]?.id).toBe(5);
  });
});
