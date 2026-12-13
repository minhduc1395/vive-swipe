import { describe, expect, it } from "vitest";
import { statSync } from "node:fs";
import { join } from "node:path";
import { duongDanAnh, SAN_PHAM, laySanPhamHienThi } from "@/lib/data";
import { ANH_TRONG_REPO, anhKhoMediaTheoMa } from "@/lib/anh";

const BASE_MEDIA_URL =
  "https://dsrejhghgbvnwgxpdhee.supabase.co/storage/v1/object/public/media/san-pham/MA-THU-01";

describe("duongDanAnh", () => {
  it("giữ nguyên đường dẫn local cũ /products/... ở mọi cỡ", () => {
    const legacy = "/products/MA-THU-01.png";
    expect(duongDanAnh(legacy)).toBe(legacy);
    expect(duongDanAnh(legacy, "the")).toBe(legacy);
    expect(duongDanAnh(legacy, "nho")).toBe(legacy);
    expect(duongDanAnh(legacy, "the-nho")).toBe(legacy);
  });

  it("chuyển đổi qua lại giữa /the.webp và /the-nho.webp cho URL kho media Supabase", () => {
    const urlThe = `${BASE_MEDIA_URL}/the.webp`;
    const urlNho = `${BASE_MEDIA_URL}/the-nho.webp`;

    expect(duongDanAnh(urlThe, "the")).toBe(urlThe);
    expect(duongDanAnh(urlThe, "nho")).toBe(urlNho);
    expect(duongDanAnh(urlThe, "the-nho")).toBe(urlNho);
    expect(duongDanAnh(urlNho, "the")).toBe(urlThe);
  });

  it("giữ nguyên query string (?v=...) và hash khi đổi kích thước ảnh", () => {
    const urlTheV2 = `${BASE_MEDIA_URL}/the.webp?v=2#main`;
    expect(duongDanAnh(urlTheV2, "the")).toBe(urlTheV2);
    expect(duongDanAnh(urlTheV2, "nho")).toBe(
      `${BASE_MEDIA_URL}/the-nho.webp?v=2#main`
    );
    expect(duongDanAnh(urlTheV2, "the-nho")).toBe(
      `${BASE_MEDIA_URL}/the-nho.webp?v=2#main`
    );
  });

  it("giữ nguyên các URL đầy đủ khác không kết thúc bằng /the.webp", () => {
    const customUrl = "https://cdn.example.com/assets/serum.png?size=lg";
    expect(duongDanAnh(customUrl, "the")).toBe(customUrl);
    expect(duongDanAnh(customUrl, "nho")).toBe(customUrl);
  });

  it("trả về null với giá trị rỗng hoặc khoảng trắng", () => {
    expect(duongDanAnh(undefined)).toBeNull();
    expect(duongDanAnh(null)).toBeNull();
    expect(duongDanAnh("")).toBeNull();
    expect(duongDanAnh("   ")).toBeNull();
  });

  it("giữ nguyên quy tắc ẩn sản phẩm không có ảnh trong laySanPhamHienThi", () => {
    const khongAnh = { ...SAN_PHAM[0], hien_thi: true, con_hang: "true" as const, anh: "" };
    const coUrlKhoMedia = {
      ...SAN_PHAM[0],
      id: "TEST-MEDIA-URL",
      hien_thi: true,
      con_hang: "true" as const,
      anh: `${BASE_MEDIA_URL}/the.webp`,
    };
    const ketQua = laySanPhamHienThi([khongAnh, coUrlKhoMedia]);
    expect(ketQua.map((sp) => sp.id)).toEqual(["TEST-MEDIA-URL"]);
  });
});

// BOD 07/12 · W079: 12 mã Rep!el dùng ảnh mới của DES đặt trong repo, ưu tiên hơn ảnh kho media (ảnh cắt lỗi cũ)
describe("ảnh thẻ trong repo (ANH_TRONG_REPO)", () => {
  const KHO = "https://dsrejhghgbvnwgxpdhee.supabase.co/storage/v1/object/public/media/san-pham";

  it("mã có trong danh sách: mọi dạng đường dẫn cũ đều về ảnh trong repo, đúng cỡ", () => {
    const ma = "8809198846238";
    const the = `/san-pham/${ma}/the.webp?v=${ANH_TRONG_REPO[ma]}`;
    const nho = `/san-pham/${ma}/the-nho.webp?v=${ANH_TRONG_REPO[ma]}`;
    expect(duongDanAnh(`${KHO}/${ma}/the.webp?v=2`)).toBe(the);
    expect(duongDanAnh(`${KHO}/${ma}/the.webp`, "nho")).toBe(nho);
    expect(duongDanAnh(`${KHO}/${ma}/the-nho.webp?v=2`, "the")).toBe(the);
    expect(duongDanAnh(`/products/${ma}.webp`, "the-nho")).toBe(nho);
    expect(duongDanAnh(the, "nho")).toBe(nho);
    expect(anhKhoMediaTheoMa(`${ma}?v=2`)).toBe(the);
  });

  it("đủ 14 mã Rep!el (gồm 2 túi refill) + 3 LOPOE + 3 Lalarecipe + 8 SP bổ sung tag QR (W086 tách nền v2) + Medicube Mild + 6 mã RUEM/JEEARA mới (dầu gội chờ làm lại)", () => {
    expect(Object.keys(ANH_TRONG_REPO)).toHaveLength(35);
    for (const ma of ["RUEM-TONER-110", "RUEM-LOTION-300", "RUEM-TXA-50", "RUEM-SUN-50", "JEEARA-SERUM-50", "JEEARA-FOAM-120", "8809971484510", "8809743546323"]) {
      expect(ANH_TRONG_REPO[ma]).toBeGreaterThanOrEqual(2);
    }
    for (const ma of ["8809517414315", "8809254249782", "8809254381345", "8809975194378", "8809872442336", "8809722452690", "8809381698538"]) {
      expect(ANH_TRONG_REPO[ma]).toBeGreaterThan(0);
    }
    for (const ma of ["LOPOE-CF", "LOPOE-AMP", "LOPOE-CR", "8809638307466", "8809638307473", "8809675771909"]) {
      expect(duongDanAnh(`${KHO}/${ma}/the.webp?v=2`)).toBe(`/san-pham/${ma}/the.webp?v=${ANH_TRONG_REPO[ma]}`);
    }
    for (const ma of ["8809198846665", "8809198846672"]) {
      expect(duongDanAnh(`${KHO}/${ma}/the.webp`, "nho")).toBe(`/san-pham/${ma}/the-nho.webp?v=${ANH_TRONG_REPO[ma]}`);
    }
  });

  it("mã không có trong danh sách: giữ ảnh kho media", () => {
    for (const ma of ["8809557517892", "8809198845002"]) {
      expect(ANH_TRONG_REPO[ma]).toBeUndefined();
      expect(duongDanAnh(`${KHO}/${ma}/the.webp?v=2`, "nho")).toBe(`${KHO}/${ma}/the-nho.webp?v=2`);
    }
  });

  it("mỗi mã trong danh sách có đủ 2 file trong public/san-pham, đúng cỡ dung lượng", () => {
    for (const ma of Object.keys(ANH_TRONG_REPO)) {
      const the = statSync(join(process.cwd(), "public/san-pham", ma, "the.webp")).size;
      const nho = statSync(join(process.cwd(), "public/san-pham", ma, "the-nho.webp")).size;
      expect(the).toBeGreaterThan(5_000);
      expect(the).toBeLessThanOrEqual(150_000);
      expect(nho).toBeGreaterThan(2_000);
      expect(nho).toBeLessThanOrEqual(40_000);
    }
  });
});
