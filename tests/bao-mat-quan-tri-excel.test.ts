import { deflateRawSync } from "node:zlib";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { SAN_PHAM } from "@/lib/data";
import type { SanPhamKho } from "@/lib/admin/san-pham-kho";
import {
  GIOI_HAN_BYTE_GIAI_NEN_XLSX,
  GIOI_HAN_COT_EXCEL,
  GIOI_HAN_DONG_EXCEL,
  GIOI_HAN_KY_TU_O_EXCEL,
  GIOI_HAN_SO_O_XLSX,
  GIOI_HAN_SO_TEP_XLSX,
  LoiNhapExcel,
  kiemTraZipXlsx,
  phanTichFileExcelSanPham,
  taoFileExcelMau,
  xuatFileExcelSanPham,
} from "@/lib/admin/excel-san-pham";

function taoDanhSachThu(): SanPhamKho[] {
  return SAN_PHAM.slice(0, 6).map((sp) => ({
    ...sp,
    ten_en: null,
    mo_ta_en: null,
    nguon_truong: {},
  }));
}

/** Tự dựng file zip tối giản (nén deflate) để thử các trường hợp header khai sai. */
function taoZip(
  tep: Array<{ ten: string; noiDung: Buffer; khaiBaoByteGoc?: number }>,
  tuyChon: { chenTruoc?: Buffer } = {},
): Buffer {
  const dau = tuyChon.chenTruoc ?? Buffer.alloc(0);
  const than: Buffer[] = [dau];
  const mucLuc: Buffer[] = [];
  let viTri = dau.length;
  for (const t of tep) {
    const ten = Buffer.from(t.ten, "utf8");
    const nen = deflateRawSync(t.noiDung);
    const byteGoc = t.khaiBaoByteGoc ?? t.noiDung.length;

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(nen.length, 18);
    local.writeUInt32LE(byteGoc, 22);
    local.writeUInt16LE(ten.length, 26);
    than.push(local, ten, nen);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(8, 10);
    cd.writeUInt32LE(nen.length, 20);
    cd.writeUInt32LE(byteGoc, 24);
    cd.writeUInt16LE(ten.length, 28);
    cd.writeUInt32LE(viTri - dau.length, 42);
    mucLuc.push(cd, ten);

    viTri += 30 + ten.length + nen.length;
  }
  const cdBuf = Buffer.concat(mucLuc);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(tep.length, 8);
  eocd.writeUInt16LE(tep.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(viTri - dau.length, 16);
  return Buffer.concat([...than, cdBuf, eocd]);
}

async function taoXlsx(
  dienSheet: (ws: ExcelJS.Worksheet) => void,
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Sản phẩm");
  dienSheet(ws);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

describe("Bảo mật quản trị · giới hạn khi đọc file .xlsx (A4)", () => {
  it("file mẫu và file xuất hiện tại vẫn qua được bước kiểm tra zip", async () => {
    expect(() => kiemTraZipXlsx(Buffer.alloc(0))).toThrow(LoiNhapExcel);
    const mau = await taoFileExcelMau();
    expect(() => kiemTraZipXlsx(mau)).not.toThrow();
    const xuat = await xuatFileExcelSanPham(
      SAN_PHAM.map((sp) => ({ ...sp, ten_en: null, mo_ta_en: null, nguon_truong: {} })),
    );
    expect(() => kiemTraZipXlsx(xuat)).not.toThrow();
  });

  it("chặn bom nén kể cả khi header khai kích thước nhỏ (không tin số khai báo)", async () => {
    const bom = Buffer.alloc(GIOI_HAN_BYTE_GIAI_NEN_XLSX + 1024);
    const zipKhaiDung = taoZip([{ ten: "xl/worksheets/sheet1.xml", noiDung: bom }]);
    const zipKhaiSai = taoZip([
      { ten: "xl/worksheets/sheet1.xml", noiDung: bom, khaiBaoByteGoc: 1000 },
    ]);
    // File nén chỉ vài chục KB nhưng bung ra hơn 50 MB
    expect(zipKhaiSai.byteLength).toBeLessThan(200 * 1024);
    expect(() => kiemTraZipXlsx(zipKhaiDung)).toThrow(/quá lớn/);
    expect(() => kiemTraZipXlsx(zipKhaiSai)).toThrow(/quá lớn/);

    const kq = await phanTichFileExcelSanPham({
      buffer: zipKhaiSai,
      tenFile: "bom.xlsx",
      danhSachHienTai: taoDanhSachThu(),
      vaiTro: "kho",
    });
    expect(kq.hopLe).toBe(false);
    expect(kq.loiChung).toMatch(/quá lớn/);
  });

  it("chặn tổng dung lượng nhiều tệp nhỏ, quá nhiều tệp, quá nhiều ô", () => {
    const mieng = Buffer.alloc(GIOI_HAN_BYTE_GIAI_NEN_XLSX / 4 + 1);
    expect(() =>
      kiemTraZipXlsx(
        taoZip(
          Array.from({ length: 4 }, (_, i) => ({ ten: `xl/media/a${i}.bin`, noiDung: mieng })),
        ),
      ),
    ).toThrow(/quá lớn/);

    expect(() =>
      kiemTraZipXlsx(
        taoZip(
          Array.from({ length: GIOI_HAN_SO_TEP_XLSX + 1 }, (_, i) => ({
            ten: `a/${i}.xml`,
            noiDung: Buffer.from("<a/>"),
          })),
        ),
      ),
    ).toThrow(/quá lớn/);

    const nhieuO = Buffer.from(
      `<sheetData><row r="1">${'<c r="A1"/>'.repeat(GIOI_HAN_SO_O_XLSX + 1)}</row></sheetData>`,
    );
    expect(() =>
      kiemTraZipXlsx(taoZip([{ ten: "xl/worksheets/sheet1.xml", noiDung: nhieuO }])),
    ).toThrow(/quá lớn/);

    // Thẻ <col>, <cols>, <cellXfs> không bị đếm nhầm thành ô
    const khongPhaiO = Buffer.from("<cols><col min=\"1\"/></cols><cellXfs/>".repeat(GIOI_HAN_SO_O_XLSX));
    expect(() =>
      kiemTraZipXlsx(taoZip([{ ten: "xl/styles.xml", noiDung: khongPhaiO }])),
    ).not.toThrow();
  });

  it("từ chối zip hỏng, zip có dữ liệu chèn phía trước, zip64, kiểu nén lạ", () => {
    const hopLe = taoZip([{ ten: "a.xml", noiDung: Buffer.from("<a/>") }]);
    expect(() => kiemTraZipXlsx(hopLe)).not.toThrow();

    expect(() => kiemTraZipXlsx(Buffer.from("khong phai zip"))).toThrow(/bị hỏng/);
    expect(() => kiemTraZipXlsx(hopLe.subarray(0, hopLe.length - 10))).toThrow(/bị hỏng/);
    expect(() =>
      kiemTraZipXlsx(
        taoZip([{ ten: "a.xml", noiDung: Buffer.from("<a/>") }], {
          chenTruoc: Buffer.from("du lieu chen truoc"),
        }),
      ),
    ).toThrow(/bị hỏng/);

    const zip64 = Buffer.from(hopLe);
    zip64.writeUInt16LE(0xffff, zip64.length - 22 + 10);
    expect(() => kiemTraZipXlsx(zip64)).toThrow(/bị hỏng/);

    const kieuLa = Buffer.from(hopLe);
    const viTriCd = kieuLa.readUInt32LE(kieuLa.length - 22 + 16);
    kieuLa.writeUInt16LE(14, viTriCd + 10);
    expect(() => kiemTraZipXlsx(kieuLa)).toThrow(/bị hỏng/);

    const nenHong = Buffer.from(hopLe);
    nenHong.fill(0xff, 30 + "a.xml".length, 30 + "a.xml".length + 2);
    expect(() => kiemTraZipXlsx(nenHong)).toThrow(/bị hỏng/);
  });

  it("file không đọc được: báo lỗi chung tiếng Việt, không lộ thông báo của thư viện", async () => {
    const kq = await phanTichFileExcelSanPham({
      buffer: Buffer.from("day khong phai file excel"),
      tenFile: "hong.xlsx",
      danhSachHienTai: taoDanhSachThu(),
      vaiTro: "kho",
    });
    expect(kq.hopLe).toBe(false);
    expect(kq.loiChung).toMatch(/bị hỏng hoặc không đúng định dạng/);
    expect(kq.loiChung).not.toMatch(/central directory|zip file|jszip/i);
  });

  it("sheet thưa có ô ở cột rất xa: chỉ đọc tối đa 64 cột, vẫn phân tích đúng dữ liệu", async () => {
    const danhSach = taoDanhSachThu();
    const buffer = await taoXlsx((ws) => {
      ws.addRow(["id", "ten_en"]);
      for (let i = 0; i < 300; i += 1) {
        ws.addRow([i === 0 ? danhSach[0].id : `MA-THUA-${i}`, `English name ${i}`]);
      }
      ws.getCell(2, 16000).value = "ô ở rất xa";
      ws.getCell(1, GIOI_HAN_COT_EXCEL + 1).value = "mo_ta_en";
      ws.getCell(2, GIOI_HAN_COT_EXCEL + 1).value = "cột ngoài giới hạn bị bỏ qua";
    });

    const batDau = Date.now();
    const kq = await phanTichFileExcelSanPham({
      buffer,
      tenFile: "thua.xlsx",
      danhSachHienTai: danhSach,
      vaiTro: "kho",
    });
    expect(Date.now() - batDau).toBeLessThan(10_000);
    expect(kq.loiChung).toBeNull();
    expect(kq.tongSoDong).toBe(300);
    const dongDau = kq.dongHopLe.find((d) => d.id === danhSach[0].id);
    expect(dongDau?.thayDoi).toEqual({ ten_en: "English name 0" });
  });

  it("quá giới hạn dòng: báo đúng tổng số dòng mà không giữ toàn bộ dữ liệu", async () => {
    const soDong = GIOI_HAN_DONG_EXCEL * 2;
    const buffer = await taoXlsx((ws) => {
      ws.addRow(["id", "ten_en"]);
      for (let i = 0; i < soDong; i += 1) {
        ws.addRow([`MA-${i}`, `Name ${i}`]);
      }
    });
    const kq = await phanTichFileExcelSanPham({
      buffer,
      tenFile: "nhieu-dong.xlsx",
      danhSachHienTai: taoDanhSachThu(),
      vaiTro: "kho",
    });
    expect(kq.hopLe).toBe(false);
    expect(kq.loiChung).toMatch(/Số dòng vượt quá giới hạn/);
    expect(kq.loiChung).toContain(`hiện có ${soDong} dòng`);
    expect(kq.tongSoDong).toBe(soDong);
    expect(kq.dongHopLe).toEqual([]);

    // Đúng bằng giới hạn thì vẫn nhận
    const vuaDu = await taoXlsx((ws) => {
      ws.addRow(["id", "ten_en"]);
      for (let i = 0; i < GIOI_HAN_DONG_EXCEL; i += 1) {
        ws.addRow([`MA-${i}`, `Name ${i}`]);
      }
    });
    const kqVuaDu = await phanTichFileExcelSanPham({
      buffer: vuaDu,
      tenFile: "vua-du.xlsx",
      danhSachHienTai: taoDanhSachThu(),
      vaiTro: "kho",
    });
    expect(kqVuaDu.loiChung).toBeNull();
    expect(kqVuaDu.tongSoDong).toBe(GIOI_HAN_DONG_EXCEL);
  });

  it("ô dài quá 5.000 ký tự bị từ chối kèm vị trí ô (.xlsx và .csv); đúng 5.000 thì nhận", async () => {
    const danhSach = taoDanhSachThu();
    const id = danhSach[0].id;

    const vuaDu = await taoXlsx((ws) => {
      ws.addRow(["id", "mo_ta_en"]);
      ws.addRow([id, "a".repeat(GIOI_HAN_KY_TU_O_EXCEL)]);
    });
    const kqVuaDu = await phanTichFileExcelSanPham({
      buffer: vuaDu,
      tenFile: "vua-du.xlsx",
      danhSachHienTai: danhSach,
      vaiTro: "kho",
    });
    expect(kqVuaDu.loiChung).toBeNull();
    expect(kqVuaDu.dongHopLe[0]?.thayDoi.mo_ta_en).toHaveLength(GIOI_HAN_KY_TU_O_EXCEL);

    const quaDai = await taoXlsx((ws) => {
      ws.addRow(["id", "mo_ta_en"]);
      ws.addRow([id, "a".repeat(GIOI_HAN_KY_TU_O_EXCEL + 1)]);
    });
    const kqQuaDai = await phanTichFileExcelSanPham({
      buffer: quaDai,
      tenFile: "qua-dai.xlsx",
      danhSachHienTai: danhSach,
      vaiTro: "kho",
    });
    expect(kqQuaDai.hopLe).toBe(false);
    expect(kqQuaDai.loiChung).toMatch(/dòng 2, cột 2 dài quá 5\.000 ký tự/);

    const csv = `id,mo_ta_en\n${id},${"b".repeat(GIOI_HAN_KY_TU_O_EXCEL + 1)}\n`;
    const kqCsv = await phanTichFileExcelSanPham({
      buffer: Buffer.from(csv, "utf8"),
      tenFile: "qua-dai.csv",
      danhSachHienTai: danhSach,
      vaiTro: "kho",
    });
    expect(kqCsv.hopLe).toBe(false);
    expect(kqCsv.loiChung).toMatch(/dòng 2, cột 2 dài quá/);
  });
});
