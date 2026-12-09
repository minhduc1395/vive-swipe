/**
 * Mã QR cho web VIVE (mã giữ hàng, sau này QR sản phẩm /q/<mã>).
 *
 * #218 (WEB-024 J1): bộ tạo viết tay cũ sinh mã không quét được. Nay dùng thư viện chuẩn `qrcode`
 * (hàm `create` chạy đồng bộ, dùng được cả máy chủ lẫn trình duyệt), mức sửa lỗi M, vùng trắng ≥ 4 ô.
 * Giữ nguyên chữ ký `taoMaTranQR`, `taoMaQrSvg`.
 */
import QRCode from "qrcode";

/** Vùng trắng tối thiểu quanh mã theo chuẩn QR (ô). */
export const VIEN_TOI_THIEU = 4;

export interface MaTranQR {
  kichThuoc: number;
  duLieu: boolean[][];
}

/**
 * Tạo ma trận boolean 2 chiều biểu diễn mã QR cho văn bản đầu vào (UTF-8, mức sửa lỗi M).
 */
export function taoMaTranQR(noiDung: string): MaTranQR {
  const qr = QRCode.create(noiDung, { errorCorrectionLevel: "M" });
  const size = qr.modules.size;
  const duLieu: boolean[][] = [];
  for (let r = 0; r < size; r++) {
    const hang: boolean[] = [];
    for (let c = 0; c < size; c++) hang.push(Boolean(qr.modules.get(r, c)));
    duLieu.push(hang);
  }
  return { kichThuoc: size, duLieu };
}

function thoatXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/**
 * Trả về chuỗi SVG hiển thị mã QR. `vien` nhỏ hơn 4 thì vẫn dùng 4 ô (vùng trắng chuẩn để máy quét đọc được).
 */
export function taoMaQrSvg(
  noiDung: string,
  tuyChon?: { kichThuoc?: number; vien?: number; mauTo?: string }
): string {
  const { kichThuoc = 180, vien: vienYeuCau = VIEN_TOI_THIEU, mauTo = "#2B2B2A" } = tuyChon || {};
  const vien = Math.max(VIEN_TOI_THIEU, Math.floor(vienYeuCau));
  const { kichThuoc: qSize, duLieu } = taoMaTranQR(noiDung);
  const tongSize = qSize + vien * 2;

  let pathD = "";
  for (let r = 0; r < qSize; r++) {
    for (let c = 0; c < qSize; c++) {
      if (duLieu[r][c]) {
        pathD += `M${c + vien},${r + vien}h1v1h-1z `;
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${tongSize} ${tongSize}" width="${kichThuoc}" height="${kichThuoc}" shape-rendering="crispEdges" aria-label="Mã QR cho ${thoatXml(noiDung)}"><rect width="${tongSize}" height="${tongSize}" fill="#FFFFFF"/><path d="${pathD.trim()}" fill="${thoatXml(mauTo)}"/></svg>`;
}
