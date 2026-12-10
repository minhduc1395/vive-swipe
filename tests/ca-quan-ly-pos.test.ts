import { describe, expect, it, beforeEach } from "vitest";
import ExcelJS from "exceljs";
import { SAN_PHAM } from "@/lib/data";
import { tonHang } from "@/lib/ca/ton-hang";
import { KhoQuanLyTam, datLaiQuanLyTam, type CauHinhSanPham } from "@/lib/ca/quan-ly/kho";
import { docFileTonPos, locDoiChieuPos, tinhDoiChieuPos } from "@/lib/ca/quan-ly/pos";
import { SHEET_DOI_CHIEU_POS, SHEET_MA_CHUA_KHOP, taoExcelDoiChieuPos } from "@/lib/ca/quan-ly/excel";
import type { CaDemHang } from "@/lib/ca/types";

const UNIURA_ID = "8800274071278"; // Mặt nạ Cica Calming Melting Mask (Hộp 4 miếng)
const APRILSKIN_ID = "8809557517892"; // Phấn nước Magic Snow Cushion #21

async function taoXlsxMau(rows: (string | number)[][]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("TonKho");
  for (const r of rows) ws.addRow(r);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

describe("W082 · Quản lý đối chiếu tồn POS KiotViet", () => {
  beforeEach(() => {
    datLaiQuanLyTam();
  });

  it("đọc được cả CSV và XLSX cùng cấu trúc KiotViet, tách mã khớp và chưa khớp", async () => {
    const csv = [
      "Mã hàng,Tên hàng,Tồn kho",
      `${UNIURA_ID},Uniura Mask,3`,
      "MA_LA_001,Sản phẩm lạ,5",
      "MA_LOI,Sản phẩm lỗi,abc",
    ].join("\n");

    const kqCsv = await docFileTonPos("ton-pos.csv", csv, SAN_PHAM);
    expect(kqCsv.thanhCong).toBe(true);
    expect(kqCsv.khop).toEqual([{ san_pham_id: UNIURA_ID, ma_hang: UNIURA_ID, ton: 3 }]);
    expect(kqCsv.khongKhop).toHaveLength(1);
    expect(kqCsv.khongKhop[0]).toMatchObject({ ma_hang: "MA_LA_001", ton: 5 });
    expect(kqCsv.dongLoi).toHaveLength(1);

    const xlsxBuf = await taoXlsxMau([
      ["Mã hàng", "Tên hàng", "Tồn kho"],
      [UNIURA_ID, "Uniura Mask", 3],
      ["MA_LA_001", "Sản phẩm lạ", 5],
      ["MA_LOI", "Sản phẩm lỗi", "abc"],
    ]);
    const kqXlsx = await docFileTonPos("ton-pos.xlsx", xlsxBuf, SAN_PHAM);
    expect(kqXlsx.thanhCong).toBe(true);
    expect(kqXlsx.khop).toEqual(kqCsv.khop);
    expect(kqXlsx.khongKhop.map((x) => ({ ma_hang: x.ma_hang, ton: x.ton }))).toEqual(
      kqCsv.khongKhop.map((x) => ({ ma_hang: x.ma_hang, ton: x.ton })),
    );
    expect(kqXlsx.dongLoi).toHaveLength(1);
  });

  it("Uniura hệ số 4: POS 3 hộp, app 12 cái → tồn POS quy đổi 12, lệch 0", () => {
    const dem: CaDemHang[] = [
      {
        id: 1,
        ngay: "2026-12-10",
        che_do: "ke",
        san_pham_id: UNIURA_ID,
        so_luong: 5,
        nguoi: "nv-1",
        luc: "2026-12-10T09:00:00.000Z",
        sua_luc: null,
        phieu_id: null,
        thay_cho: null,
      },
      {
        id: 2,
        ngay: "2026-12-10",
        che_do: "kho",
        san_pham_id: UNIURA_ID,
        so_luong: 7,
        nguoi: "nv-1",
        luc: "2026-12-10T09:05:00.000Z",
        sua_luc: null,
        phieu_id: null,
        thay_cho: null,
      },
    ];
    const tonApp = tonHang({ dem, xuatNhap: [], loi: [] });
    const cauHinh = new Map<string, CauHinhSanPham>([
      [
        UNIURA_ID,
        {
          san_pham_id: UNIURA_ID,
          nhom_chu_luc: true,
          so_chuan_ke: 10,
          ghi_chu: null,
          so_cai_moi_don_vi_pos: 4,
        },
      ],
    ]);

    const { dong, khongKhop } = tinhDoiChieuPos(
      [
        {
          id: 1,
          lo: "lo-1",
          ngay: "2026-12-10",
          san_pham_id: UNIURA_ID,
          ma_hang: UNIURA_ID,
          ton: 3,
          nguoi: "ql-1",
          luc: "2026-12-10T10:00:00.000Z",
        },
        {
          id: 2,
          lo: "lo-1",
          ngay: "2026-12-10",
          san_pham_id: APRILSKIN_ID,
          ma_hang: APRILSKIN_ID,
          ton: 2,
          nguoi: "ql-1",
          luc: "2026-12-10T10:00:00.000Z",
        },
        {
          id: 3,
          lo: "lo-1",
          ngay: "2026-12-10",
          san_pham_id: null,
          ma_hang: "KHONG_KHOP",
          ton: 6,
          nguoi: "ql-1",
          luc: "2026-12-10T10:00:00.000Z",
        },
      ],
      tonApp,
      cauHinh,
      SAN_PHAM,
    );

    const uniura = dong.find((d) => d.san_pham_id === UNIURA_ID)!;
    expect(uniura.ton_pos).toBe(3);
    expect(uniura.he_so).toBe(4);
    expect(uniura.ton_pos_quy_doi).toBe(12);
    expect(uniura.quay).toBe(5);
    expect(uniura.kho).toBe(7);
    expect(uniura.tong_app).toBe(12);
    expect(uniura.lech).toBe(0);
    expect(uniura.chua_dem).toBe(false);

    const aprilskin = dong.find((d) => d.san_pham_id === APRILSKIN_ID)!;
    expect(aprilskin.chua_dem).toBe(true);
    expect(aprilskin.ton_pos_quy_doi).toBe(2);
    expect(aprilskin.tong_app).toBe(0);
    expect(aprilskin.lech).toBe(-2);

    expect(khongKhop).toEqual([{ ma_hang: "KHONG_KHOP", ton: 6 }]);

    // Lọc chỉ mã lệch
    const chiLech = locDoiChieuPos(dong, { chiLech: true });
    expect(chiLech.map((d) => d.san_pham_id)).toEqual([APRILSKIN_ID]);

    // Lọc theo thương hiệu & từ khóa
    expect(locDoiChieuPos(dong, { thuongHieu: "Uniura" }).map((d) => d.san_pham_id)).toEqual([
      UNIURA_ID,
    ]);
    expect(locDoiChieuPos(dong, { tuKhoa: "Magic Snow" }).map((d) => d.san_pham_id)).toEqual([
      APRILSKIN_ID,
    ]);
  });

  it("KhoQuanLyTam lưu lô mới và trả lô mới nhất", async () => {
    const ql = new KhoQuanLyTam("test-pos");
    await ql.luuLoTonPos([
      {
        lo: "lo-cu",
        ngay: "2026-12-09",
        san_pham_id: UNIURA_ID,
        ma_hang: UNIURA_ID,
        ton: 1,
        nguoi: "ql-1",
      },
    ]);
    await ql.luuLoTonPos([
      {
        lo: "lo-moi",
        ngay: "2026-12-10",
        san_pham_id: APRILSKIN_ID,
        ma_hang: APRILSKIN_ID,
        ton: 4,
        nguoi: "ql-1",
      },
    ]);
    const lo = await ql.layLoTonPosMoiNhat();
    expect(lo).toHaveLength(1);
    expect(lo[0].lo).toBe("lo-moi");
    expect(lo[0].san_pham_id).toBe(APRILSKIN_ID);
  });

  it("taoExcelDoiChieuPos tạo 2 sheet Đối chiếu POS và Mã chưa khớp đọc lại được", async () => {
    const buf = await taoExcelDoiChieuPos(
      [
        {
          san_pham_id: UNIURA_ID,
          ten: "Mặt nạ Cica Calming Melting Mask",
          thuong_hieu: "Uniura",
          barcode: UNIURA_ID,
          ma_hang_pos: UNIURA_ID,
          ton_pos: 3,
          he_so: 4,
          ton_pos_quy_doi: 12,
          quay: 5,
          kho: 7,
          tong_app: 12,
          lech: 0,
          chua_dem: false,
          cap_nhat_luc: "2026-12-10T09:05:00.000Z",
          cap_nhat_nguoi: "nv-1",
        },
      ],
      [{ ma_hang: "MA_CHUA_KHOP", ton: 9 }],
      { "nv-1": "Lan Anh" },
    );

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as Parameters<typeof wb.xlsx.load>[0]);
    const ws = wb.getWorksheet(SHEET_DOI_CHIEU_POS);
    const kk = wb.getWorksheet(SHEET_MA_CHUA_KHOP);
    expect(ws).toBeDefined();
    expect(kk).toBeDefined();
    expect(ws!.getRow(2).getCell(1).value).toBe("Mặt nạ Cica Calming Melting Mask");
    expect(ws!.getRow(2).getCell(6).value).toBe(12);
    expect(ws!.getRow(2).getCell(10).value).toBe(0);
    expect(kk!.getRow(2).getCell(1).value).toBe("MA_CHUA_KHOP");
    expect(kk!.getRow(2).getCell(2).value).toBe(9);
  });
});
