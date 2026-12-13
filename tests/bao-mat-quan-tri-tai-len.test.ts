import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/quan-tri/san-pham/nhap/tai-len/route";
import { GIOI_HAN_BYTE_EXCEL, LoiNhapExcel } from "@/lib/admin/excel-san-pham";
import * as khoQuanTri from "@/lib/admin/kho-quan-tri";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

const URL_TAI_LEN = "http://localhost/quan-tri/san-pham/nhap/tai-len";

function taoForm(
  tep: { ten: string; noiDung: string } | null,
  truongKhac: Record<string, string> = {},
): FormData {
  const fd = new FormData();
  if (tep) fd.append("file", new File([tep.noiDung], tep.ten));
  for (const [k, v] of Object.entries(truongKhac)) fd.append(k, v);
  return fd;
}

function taoYeuCau(
  body: FormData,
  headers: Record<string, string>,
): { request: Request; daDocThan: () => boolean } {
  const request = new Request(URL_TAI_LEN, { method: "POST", body, headers });
  const formDataGoc = request.formData.bind(request);
  let daDoc = false;
  request.formData = () => {
    daDoc = true;
    return formDataGoc();
  };
  return { request, daDocThan: () => daDoc };
}

const CSV_HOP_LE = [
  "id,ten_en",
  "LOPOE-CF,Security Test English Name",
].join("\n");

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Bảo mật quản trị · route tải file Excel (A1)", () => {
  it("chưa đăng nhập: 401, thông báo chung, KHÔNG đọc thân yêu cầu", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { request, daDocThan } = taoYeuCau(
      taoForm({ ten: "a.csv", noiDung: CSV_HOP_LE }),
      { "content-length": "200" },
    );
    const res = await POST(request);
    expect(res.status).toBe(401);
    const json = (await res.json()) as { error: string };
    expect(json.error).toMatch(/không có quyền nhập file Excel/);
    expect(daDocThan()).toBe(false);
  });

  it("token trong trường form không còn được chấp nhận", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { request, daDocThan } = taoYeuCau(
      taoForm({ ten: "a.csv", noiDung: CSV_HOP_LE }, { token: "thu:quan_tri" }),
      { "content-length": "300" },
    );
    const res = await POST(request);
    expect(res.status).toBe(401);
    expect(daDocThan()).toBe(false);
  });

  it("sai quyền: 403, không trả nguyên văn lỗi xác thực", async () => {
    const canhBao = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { request, daDocThan } = taoYeuCau(
      taoForm({ ten: "a.csv", noiDung: CSV_HOP_LE }),
      { authorization: "Bearer thu:nhan_vien", "content-length": "200" },
    );
    const res = await POST(request);
    expect(res.status).toBe(403);
    const json = (await res.json()) as { error: string };
    expect(json.error).toBe(
      "Bạn không có quyền nhập file Excel. Vui lòng đăng nhập lại bằng tài khoản kho hoặc quản trị.",
    );
    expect(json.error).not.toMatch(/sửa thông tin sản phẩm/);
    expect(daDocThan()).toBe(false);
    expect(canhBao).toHaveBeenCalled();
  });

  it("sai Content-Length hoặc khai quá giới hạn: 413, không đọc thân; thiếu Content-Length vẫn xử lý", async () => {
    for (const headers of [
      { authorization: "Bearer thu:kho", "content-length": "abc" },
      { authorization: "Bearer thu:kho", "content-length": "-5" },
      { authorization: "Bearer thu:kho", "content-length": "1e3" },
    ] as Array<Record<string, string>>) {
      const { request, daDocThan } = taoYeuCau(
        taoForm({ ten: "a.csv", noiDung: CSV_HOP_LE }),
        headers,
      );
      const res = await POST(request);
      expect(res.status).toBe(413);
      expect(daDocThan()).toBe(false);
    }

    {
      const { request, daDocThan } = taoYeuCau(taoForm({ ten: "a.csv", noiDung: CSV_HOP_LE }), {
        authorization: "Bearer thu:kho",
      });
      const res = await POST(request);
      expect(res.status).not.toBe(411);
      expect(res.status).not.toBe(413);
      expect(daDocThan()).toBe(true);
    }

    const { request, daDocThan } = taoYeuCau(
      taoForm({ ten: "a.csv", noiDung: CSV_HOP_LE }),
      {
        authorization: "Bearer thu:kho",
        "content-length": String(GIOI_HAN_BYTE_EXCEL + 64 * 1024 + 1),
      },
    );
    const res = await POST(request);
    expect(res.status).toBe(413);
    expect(((await res.json()) as { error: string }).error).toMatch(/vượt quá giới hạn 5 MB/);
    expect(daDocThan()).toBe(false);

    // Đúng bằng trần (file 5 MB + phần dư multipart) thì được đi tiếp tới bước đọc form
    const sat = taoYeuCau(taoForm(null), {
      authorization: "Bearer thu:kho",
      "content-length": String(GIOI_HAN_BYTE_EXCEL + 64 * 1024),
    });
    const resSat = await POST(sat.request);
    expect(resSat.status).toBe(400);
    expect(sat.daDocThan()).toBe(true);
  });

  it("thiếu file, file rỗng, tên file quá dài, sai đuôi: 400 kèm lý do cụ thể", async () => {
    const goi = async (fd: FormData) => {
      const { request } = taoYeuCau(fd, {
        authorization: "Bearer thu:kho",
        "content-length": "500",
      });
      const res = await POST(request);
      return { status: res.status, json: (await res.json()) as { error?: string } };
    };

    const thieu = await goi(taoForm(null, { file: "khong phai file" }));
    expect(thieu.status).toBe(400);
    expect(thieu.json.error).toMatch(/Vui lòng chọn một file/);

    const rong = await goi(taoForm({ ten: "a.csv", noiDung: "" }));
    expect(rong.status).toBe(400);
    expect(rong.json.error).toMatch(/bị rỗng/);

    const tenDai = await goi(taoForm({ ten: `${"a".repeat(200)}.csv`, noiDung: CSV_HOP_LE }));
    expect(tenDai.status).toBe(400);
    expect(tenDai.json.error).toMatch(/Tên file quá dài/);

    const saiDuoi = await goi(taoForm({ ten: "a.txt", noiDung: CSV_HOP_LE }));
    expect(saiDuoi.status).toBe(400);
    expect(saiDuoi.json.error).toMatch(/Chỉ hỗ trợ file định dạng \.xlsx hoặc \.csv/);
  });

  it("tải lên hợp lệ bằng header Authorization vẫn chạy như cũ", async () => {
    const { request } = taoYeuCau(taoForm({ ten: "bao-mat.csv", noiDung: CSV_HOP_LE }), {
      authorization: "Bearer thu:kho",
      "content-length": "400",
    });
    const res = await POST(request);
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      lo: { ten_file: string; so_sua: number; trang_thai: string };
    };
    expect(json.lo.ten_file).toBe("bao-mat.csv");
    expect(json.lo.so_sua).toBe(1);
    expect(json.lo.trang_thai).toBe("xem_truoc");
  });

  it("lỗi bất ngờ ở máy chủ: 500 với thông báo chung, chi tiết chỉ ghi log", async () => {
    const ghiLog = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(khoQuanTri, "taoLoXemTruocExcelServer").mockRejectedValueOnce(
      new Error('Lỗi đọc bảng san_pham: relation "public.san_pham" does not exist'),
    );
    const loi = taoYeuCau(taoForm({ ten: "a.csv", noiDung: CSV_HOP_LE }), {
      authorization: "Bearer thu:kho",
      "content-length": "400",
    });
    const res = await POST(loi.request);
    expect(res.status).toBe(500);
    const json = (await res.json()) as { error: string };
    expect(json.error).toBe(
      "Máy chủ gặp lỗi khi xử lý file Excel. Vui lòng thử lại sau ít phút.",
    );
    expect(json.error).not.toMatch(/san_pham|relation/);
    expect(ghiLog).toHaveBeenCalled();

    // Lỗi do nội dung file (LoiNhapExcel) thì vẫn hiện nguyên văn cho người dùng
    vi.spyOn(khoQuanTri, "taoLoXemTruocExcelServer").mockRejectedValueOnce(
      new LoiNhapExcel("Chỉ hỗ trợ file định dạng .xlsx hoặc .csv."),
    );
    const loiFile = taoYeuCau(taoForm({ ten: "a.csv", noiDung: CSV_HOP_LE }), {
      authorization: "Bearer thu:kho",
      "content-length": "400",
    });
    const resFile = await POST(loiFile.request);
    expect(resFile.status).toBe(400);
    expect(((await resFile.json()) as { error: string }).error).toBe(
      "Chỉ hỗ trợ file định dạng .xlsx hoặc .csv.",
    );
  });
});
