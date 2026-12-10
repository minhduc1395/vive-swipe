/**
 * Đọc file tồn POS KiotViet (CSV qua `parseKiotVietCsv` và XLSX qua `exceljs`) ở phía server.
 */
import ExcelJS from "exceljs";
import { parseKiotVietCsv } from "@/lib/admin/kiotviet";
import type { SanPham } from "@/lib/data/types";
import { chuanHoaTimKiem } from "@/lib/dinh-dang";

export * from "./pos-tinh";

export interface DongPosKhop {
  san_pham_id: string;
  ma_hang: string;
  ton: number;
}

export interface DongPosKhongKhop {
  ma_hang: string;
  ten_hang: string;
  ton: number;
  ly_do: string;
}

export interface KetQuaDocPos {
  thanhCong: boolean;
  khop: DongPosKhop[];
  khongKhop: DongPosKhongKhop[];
  dongLoi: Array<{ ma_hang: string; ten_hang: string; ly_do: string }>;
  loi?: string;
}

function giaTriOExcel(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
    return String(val);
  }
  if (val instanceof Date) return val.toISOString();
  if (typeof val === "object") {
    if ("result" in val && val.result !== undefined) {
      return giaTriOExcel(val.result as ExcelJS.CellValue);
    }
    if ("richText" in val && Array.isArray(val.richText)) {
      return val.richText.map((r) => r.text ?? "").join("");
    }
    if ("text" in val && typeof val.text === "string") {
      return val.text;
    }
  }
  return String(val);
}

function thoatCsv(s: string): string {
  const str = s.replace(/\r?\n/g, " ").trim();
  if (str.includes(",") || str.includes('"') || str.includes(";")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/** Chuyển sheet đầu của file XLSX thành chuỗi CSV để dùng chung bộ đọc với CSV. */
export async function docXlsxThanhCsv(buf: Uint8Array | Buffer): Promise<string> {
  const wb = new ExcelJS.Workbook();
  const data = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
  await wb.xlsx.load(data as unknown as Parameters<typeof wb.xlsx.load>[0]);
  const ws = wb.worksheets[0];
  if (!ws) return "";

  const dong: string[] = [];
  ws.eachRow({ includeEmpty: false }, (row) => {
    const vals = (row.values as ExcelJS.CellValue[]).slice(1);
    const cells = vals.map((v) => thoatCsv(giaTriOExcel(v)));
    if (cells.some((c) => c.length > 0)) {
      dong.push(cells.join(","));
    }
  });
  return dong.join("\n");
}

function tachBangCsvDonGian(csv: string): string[][] {
  const sach = csv.replace(/^\uFEFF/, "");
  const dongDau = sach.split(/\r?\n/, 1)[0] ?? "";
  let phay = 0;
  let chamPhay = 0;
  let trongNgoac = false;
  for (const ch of dongDau) {
    if (ch === '"') trongNgoac = !trongNgoac;
    else if (!trongNgoac && ch === ",") phay += 1;
    else if (!trongNgoac && ch === ";") chamPhay += 1;
  }
  const sep = chamPhay > phay ? ";" : ",";

  const bang: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < sach.length; i += 1) {
    const ch = sach[i];
    if (inQuotes) {
      if (ch === '"') {
        if (sach[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') inQuotes = true;
    else if (ch === sep) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && sach[i + 1] === "\n") i += 1;
      row.push(cell.trim());
      cell = "";
      if (row.some((c) => c.length > 0)) bang.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((c) => c.length > 0)) bang.push(row);
  }
  return bang;
}

/** Đọc CSV hoặc XLSX tồn kho KiotViet và phân loại mã khớp / chưa khớp / lỗi. */
export async function docFileTonPos(
  tenFile: string,
  noiDung: string | Uint8Array | Buffer,
  danhSachSanPham: readonly SanPham[],
): Promise<KetQuaDocPos> {
  const duoi = tenFile.toLowerCase();
  let csv: string;
  if (duoi.endsWith(".xlsx")) {
    const buf = typeof noiDung === "string" ? Buffer.from(noiDung, "base64") : noiDung;
    try {
      csv = await docXlsxThanhCsv(buf);
    } catch {
      return {
        thanhCong: false,
        khop: [],
        khongKhop: [],
        dongLoi: [],
        loi: "Không đọc được file Excel (.xlsx). Kiểm tra lại định dạng file.",
      };
    }
  } else if (duoi.endsWith(".csv")) {
    csv = typeof noiDung === "string" ? noiDung : Buffer.from(noiDung).toString("utf-8");
  } else {
    return {
      thanhCong: false,
      khop: [],
      khongKhop: [],
      dongLoi: [],
      loi: "Chỉ hỗ trợ file .csv hoặc .xlsx xuất từ KiotViet.",
    };
  }

  const parsed = parseKiotVietCsv(csv, [...danhSachSanPham]);
  if (!parsed.thanhCong) {
    return {
      thanhCong: false,
      khop: [],
      khongKhop: [],
      dongLoi: [],
      loi: parsed.loi ?? "Không đọc được dữ liệu tồn kho.",
    };
  }

  // Giữ lần xuất hiện sau cùng nếu trùng mã sản phẩm trong file
  const khopMap = new Map<string, DongPosKhop>();
  for (const td of parsed.thayDoi) {
    khopMap.set(td.sanPhamId, {
      san_pham_id: td.sanPhamId,
      ma_hang: td.maHang,
      ton: td.tonMoi,
    });
  }

  // Trích số tồn cho các dòng không khớp (parseKiotVietCsv không trả trường `ton`)
  const bang = tachBangCsvDonGian(csv);
  const tieuDe = (bang[0] ?? []).map((c) => chuanHoaTimKiem(c));
  const timCot = (tuKhoa: string[]) =>
    tieuDe.findIndex((cot) => tuKhoa.some((kw) => cot === kw || cot.includes(kw)));
  const colMa = timCot(["ma hang", "ma san pham", "ma vach", "barcode", "id", "sku"]);
  const colBarcode = timCot(["ma vach", "barcode"]);
  const colTon = timCot(["ton kho", "ton", "so luong ton", "sl ton"]);

  const tonTheoMa = new Map<string, number>();
  for (let i = 1; i < bang.length; i += 1) {
    const r = bang[i];
    const ma = (colMa >= 0 ? r[colMa] : "") || (colBarcode >= 0 ? r[colBarcode] : "");
    const tonRaw = colTon >= 0 ? r[colTon] ?? "" : "";
    const tonSo = parseInt(tonRaw.replace(/[.,\s]/g, ""), 10);
    if (ma && !Number.isNaN(tonSo) && tonSo >= 0) {
      tonTheoMa.set(ma, tonSo);
    }
  }

  const khongKhop: DongPosKhongKhop[] = [];
  const dongLoi: Array<{ ma_hang: string; ten_hang: string; ly_do: string }> = [];
  for (const item of parsed.khongKhop) {
    if (item.lyDo.includes("Số lượng tồn không hợp lệ")) {
      dongLoi.push({ ma_hang: item.maHang, ten_hang: item.tenHang, ly_do: item.lyDo });
    } else {
      khongKhop.push({
        ma_hang: item.maHang,
        ten_hang: item.tenHang,
        ton: tonTheoMa.get(item.maHang) ?? 0,
        ly_do: item.lyDo,
      });
    }
  }

  return {
    thanhCong: true,
    khop: [...khopMap.values()],
    khongKhop,
    dongLoi,
  };
}
