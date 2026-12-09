import { describe, expect, it } from "vitest";
import jsQR from "jsqr";
import QRCode from "qrcode";
import { taoMaTranQR, taoMaQrSvg, VIEN_TOI_THIEU } from "@/lib/qr";

/**
 * #218 (WEB-024 J1): mã QR sinh ra phải giải mã được bằng bộ đọc độc lập (jsQR).
 * Dựng ảnh điểm ảnh từ SVG (đúng các ô mà SVG vẽ, gồm vùng trắng), rồi cho jsQR đọc.
 */
const CHUOI = [
  "A",
  "/nhan-vien?ma=VIVE-4821",
  "https://vive-swipe-5byasgvzsa-an.a.run.app/q/sp0001",
  "Sữa rửa mặt LOPOE · Quét xem chi tiết",
  "https://vive-swipe-5byasgvzsa-an.a.run.app/q/sp0123?utm_source=tag&utm_medium=qr&utm_campaign=christmas-square-2026",
];

/** Đọc ma trận ô từ chuỗi SVG (path "Mx,yh1v1h-1z") thành ảnh RGBA, mỗi ô `phongTo` điểm ảnh. */
function svgThanhAnh(svg: string, phongTo = 6) {
  const tong = Number(svg.match(/viewBox="0 0 (\d+) \d+"/)![1]);
  const den = new Set<string>();
  for (const m of svg.matchAll(/M(\d+),(\d+)h1v1h-1z/g)) den.add(`${m[1]},${m[2]}`);
  const w = tong * phongTo;
  const anh = new Uint8ClampedArray(w * w * 4);
  for (let y = 0; y < w; y++) {
    for (let x = 0; x < w; x++) {
      const la = den.has(`${Math.floor(x / phongTo)},${Math.floor(y / phongTo)}`);
      const i = (y * w + x) * 4;
      anh[i] = anh[i + 1] = anh[i + 2] = la ? 0 : 255;
      anh[i + 3] = 255;
    }
  }
  return { anh, w, tong, den };
}

describe("#218 · QR giải mã được (jsQR)", () => {
  for (const chuoi of CHUOI) {
    it(`giải mã đúng: ${chuoi.slice(0, 40)}`, () => {
      const { anh, w } = svgThanhAnh(taoMaQrSvg(chuoi, { kichThuoc: 176, vien: 2 }));
      const kq = jsQR(anh, w, w);
      expect(kq?.data).toBe(chuoi);
    });
  }

  it("vùng trắng ≥ 4 ô kể cả khi gọi vien: 2 (trang /giu-hang)", () => {
    const svg = taoMaQrSvg("/nhan-vien?ma=VIVE-4821", { vien: 2 });
    const { tong, den } = svgThanhAnh(svg, 1);
    const { kichThuoc } = taoMaTranQR("/nhan-vien?ma=VIVE-4821");
    expect(tong - kichThuoc).toBeGreaterThanOrEqual(2 * VIEN_TOI_THIEU);
    for (const o of den) {
      const [x, y] = o.split(",").map(Number);
      expect(Math.min(x, y, tong - 1 - x, tong - 1 - y)).toBeGreaterThanOrEqual(VIEN_TOI_THIEU);
    }
  });

  it("mức sửa lỗi M (không phải L)", () => {
    const chuoi = "https://vive-swipe-5byasgvzsa-an.a.run.app/q/sp0001";
    const maTran = (muc: "L" | "M") => {
      const q = QRCode.create(chuoi, { errorCorrectionLevel: muc });
      return Array.from({ length: q.modules.size }, (_, r) =>
        Array.from({ length: q.modules.size }, (_, c) => Boolean(q.modules.get(r, c)))
      );
    };
    expect(taoMaTranQR(chuoi).duLieu).toEqual(maTran("M"));
    expect(taoMaTranQR(chuoi).duLieu).not.toEqual(maTran("L"));
  });
});
