import { describe, expect, it } from "vitest";
import {
  SO_TAY_KHUNG_MAC_DINH,
  demChuaDoc,
  laUrlAnToan,
  nhomSoTay,
  hienThiGioDang,
  phanTichMarkdown,
  sangONhapGioVN,
  thongBaoDangHien,
  tomTatMarkdown,
  tuONhapGioVN,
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
    dang_luc: "2026-12-09T08:00:00.000Z",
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
    dang_luc: "2026-12-08T08:00:00.000Z",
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
    dang_luc: "2026-12-09T10:00:00.000Z",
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
    dang_luc: "2026-12-10T01:00:00.000Z",
  },
];

describe("W081 · Thông báo & Sổ tay app Ca", () => {
  it("lọc thông báo đang hiện theo dang_dung và hien_tu/hien_den, ghim lên đầu", () => {
    const kq = thongBaoDangHien(TB_MAU, "2026-12-10", Date.parse("2026-12-10T12:00:00Z"));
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

  it("BOD 13/12: thông báo chỉ hiện khi tới giờ đăng (dang_luc), sắp theo giờ đăng mới nhất", () => {
    const goc = TB_MAU[0];
    const ds: CaThongBao[] = [
      { ...goc, id: 10, hien_tu: null, hien_den: null, dang_luc: "2026-12-13T01:00:00+00:00" },
      { ...goc, id: 11, hien_tu: null, hien_den: null, dang_luc: "2026-12-13T03:00:00+00:00" },
      // Hẹn 15:00 giờ VN = 08:00Z, chưa tới
      { ...goc, id: 12, hien_tu: null, hien_den: null, dang_luc: "2026-12-13T15:00:00+07:00" },
    ];
    const luc = Date.parse("2026-12-13T05:00:00Z");
    expect(thongBaoDangHien(ds, "2026-12-13", luc).map((x) => x.id)).toEqual([11, 10]);
    const sau = Date.parse("2026-12-13T08:00:00Z");
    expect(thongBaoDangHien(ds, "2026-12-13", sau).map((x) => x.id)).toEqual([12, 11, 10]);
  });

  it("đổi giờ đăng giữa ô nhập (giờ VN) và ISO", () => {
    expect(tuONhapGioVN("2026-12-13T08:30")).toBe("2026-12-13T08:30:00+07:00");
    expect(tuONhapGioVN("")).toBeNull();
    expect(sangONhapGioVN("2026-12-13T01:30:00.000Z")).toBe("2026-12-13T08:30");
    expect(sangONhapGioVN("2026-12-12T17:05:00+00:00")).toBe("2026-12-13T00:05");
    expect(hienThiGioDang("2026-12-13T01:30:00Z")).toBe("08:30 · 13/12/2026");
  });

  it("Markdown kiểu .md: đánh số, trích dẫn, kẻ ngang, bảng, mã, gạch, url trần, giữ xuống dòng", () => {
    const md = [
      "# Chính sách mới",
      "Dòng 1",
      "Dòng 2 xem https://viveshop.com.vn/deal.",
      "",
      "1. Bước một",
      "2. Bước `hai`",
      "",
      "> **Lưu ý:** áp dụng từ hôm nay",
      "---",
      "| Mức | Thưởng |",
      "|---|--:|",
      "| 4.500.000đ | 2 giờ |",
      "| 3.000.000đ | ~~1 giờ~~ |",
      "```",
      "<b>không phải html</b>",
      "```",
    ].join("\n");
    const b = phanTichMarkdown(md);
    expect(b.map((x) => x.loai)).toEqual(["h", "p", "ol", "quote", "hr", "table", "code"]);
    if (b[1]?.loai === "p") {
      expect(b[1].inlines.some((t) => t.loai === "br")).toBe(true);
      const link = b[1].inlines.find((t) => t.loai === "link");
      expect(link).toEqual({ loai: "link", chu: "https://viveshop.com.vn/deal", url: "https://viveshop.com.vn/deal" });
    }
    if (b[2]?.loai === "ol") {
      expect(b[2].batDau).toBe(1);
      expect(b[2].muc[1].some((t) => t.loai === "code" && t.noiDung === "hai")).toBe(true);
    }
    if (b[5]?.loai === "table") {
      expect(b[5].dauBang).toHaveLength(2);
      expect(b[5].canh).toEqual([null, "phai"]);
      expect(b[5].dong).toHaveLength(2);
      expect(b[5].dong[1][1].some((t) => t.loai === "strike")).toBe(true);
    }
    if (b[6]?.loai === "code") expect(b[6].noiDung).toBe("<b>không phải html</b>");
    expect(tomTatMarkdown(md, 40)).toMatch(/^Chính sách mới · Dòng 1 Dòng 2/);
  });
});
