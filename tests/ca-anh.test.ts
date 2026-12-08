import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { laAnhDrive, linkAnhDrive, tenFileAnh, thamChieuDrive } from "@/lib/ca/anh";
import { LoiAnhDrive, taiAnhLenDrive } from "@/lib/ca/anh-drive";
import { tienGonTuKho, tongDoanhThuCa } from "@/lib/ca/tinh";

const CH = { url: "https://n8n.bi-mat.test/webhook/anh-ca", khoa: "KHOA-RAT-BI-MAT" };
const ANH = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

function traLoi(status: number, than: unknown): Response {
  return new Response(JSON.stringify(than), { status, headers: { "content-type": "application/json" } });
}

describe("ảnh Drive: hàm thuần", () => {
  it("tham chiếu, link, tên file", () => {
    expect(thamChieuDrive("1AbC_dEf-9")).toBe("drive:1AbC_dEf-9");
    expect(laAnhDrive("drive:1AbC_dEf-9")).toBe(true);
    expect(laAnhDrive("2026-12-11/hang-loi/x.jpg")).toBe(false);
    expect(laAnhDrive("drive:../x")).toBe(false);
    expect(laAnhDrive(true)).toBe(false);
    expect(linkAnhDrive("drive:1AbC_dEf-9")).toBe("https://drive.google.com/file/d/1AbC_dEf-9/view");
    expect(linkAnhDrive("khac")).toBeNull();
    expect(tenFileAnh("2026-12-11", "ban-giao", "8b04b988-1111-2222", 2)).toBe(
      "2026-12-11_ban-giao_8b04b988_2.jpg",
    );
    expect(tenFileAnh("2026-12-11", "quay", "../..", 0)).toBe("2026-12-11_quay_x_1.jpg");
  });
});

describe("taiAnhLenDrive", () => {
  it("thành công: gửi multipart kèm khoá ở header, trả id + link", async () => {
    const fetchFn = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      expect(String(_url)).toBe(CH.url);
      expect(init?.method).toBe("POST");
      expect(new Headers(init?.headers).get("x-vive-khoa")).toBe(CH.khoa);
      const than = init?.body as FormData;
      expect(than.get("ten")).toBe("a.jpg");
      expect((than.get("anh") as File).size).toBe(ANH.length);
      return traLoi(200, { ok: true, id: "1AbCdEf_-9", link: "https://drive.google.com/file/d/1AbCdEf_-9/view" });
    });
    const kq = await taiAnhLenDrive("a.jpg", ANH, { cauHinh: CH, fetchFn: fetchFn as typeof fetch });
    expect(kq).toEqual({ id: "1AbCdEf_-9", link: "https://drive.google.com/file/d/1AbCdEf_-9/view" });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("401: báo lỗi tiếng Việt, không thử lại, không lộ khoá hay URL", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchFn = vi.fn(async () => traLoi(401, { ok: false }));
    const loi = await taiAnhLenDrive("a.jpg", ANH, { cauHinh: CH, fetchFn: fetchFn as typeof fetch }).catch(
      (e: unknown) => e,
    );
    expect(loi).toBeInstanceOf(LoiAnhDrive);
    expect((loi as Error).message).toBe("Nơi lưu ảnh từ chối (sai khoá), báo quản lý");
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const lo = JSON.stringify([(loi as Error).message, (loi as Error).stack, log.mock.calls]);
    expect(lo).not.toContain(CH.khoa);
    expect(lo).not.toContain("bi-mat.test");
    log.mockRestore();
  });

  it("quá giờ: thử lại 1 lần rồi báo lỗi tiếng Việt, không lộ khoá hay URL", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchFn = vi.fn(
      (_url: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_ok, hong) => {
          init?.signal?.addEventListener("abort", () =>
            hong(new DOMException(`Hết giờ gọi ${CH.url}`, "AbortError")),
          );
        }),
    );
    const loi = await taiAnhLenDrive("a.jpg", ANH, {
      cauHinh: CH,
      fetchFn: fetchFn as typeof fetch,
      timeoutMs: 20,
    }).catch((e: unknown) => e);
    expect(loi).toBeInstanceOf(LoiAnhDrive);
    expect((loi as Error).message).toBe("Tải ảnh lên Drive quá lâu, thử lại sau");
    expect(fetchFn).toHaveBeenCalledTimes(2);
    const lo = JSON.stringify([(loi as Error).message, log.mock.calls]);
    expect(lo).not.toContain(CH.khoa);
    expect(lo).not.toContain("bi-mat.test");
    log.mockRestore();
  });

  it("lỗi máy chủ lần đầu, lần 2 được: vẫn trả ảnh; phản hồi sai dạng thì báo lỗi", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    let lan = 0;
    const fetchFn = vi.fn(async () =>
      ++lan === 1 ? traLoi(500, {}) : traLoi(200, { ok: true, id: "abcdef123456" }),
    );
    expect(await taiAnhLenDrive("a.jpg", ANH, { cauHinh: CH, fetchFn: fetchFn as typeof fetch })).toEqual({
      id: "abcdef123456",
      link: "https://drive.google.com/file/d/abcdef123456/view",
    });
    const sai = vi.fn(async () => traLoi(200, { ok: true, id: "../x" }));
    await expect(
      taiAnhLenDrive("a.jpg", ANH, { cauHinh: CH, fetchFn: sai as typeof fetch }),
    ).rejects.toThrow("Không tải được ảnh lên Drive, thử lại sau");
    log.mockRestore();
  });

  it("máy dev không có cấu hình: giả lập, không gọi mạng", async () => {
    const fetchFn = vi.fn();
    const kq = await taiAnhLenDrive("a.jpg", ANH, { cauHinh: null, fetchFn: fetchFn as unknown as typeof fetch });
    expect(kq.id).toMatch(/^thu-[0-9a-f-]{36}$/);
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

describe("tiền gọn (BOD 09/12)", () => {
  it("tổng doanh thu ca = tiền mặt + thẻ + chuyển khoản + ví − hoàn", () => {
    expect(
      tongDoanhThuCa({
        tien_mat_pos: 800_000,
        the_pos: 1_200_000,
        chuyen_khoan_pos: 500_000,
        vi_khac_pos: 100_000,
        hoan_tien_pos: 150_000,
      }),
    ).toBe(2_450_000);
  });

  it("tienGonTuKho: chưa có gì thì toàn 0; phiếu cũ đếm mệnh giá lấy tổng mệnh giá", () => {
    expect(tienGonTuKho(undefined)).toEqual({
      tien_mat_pos: 0,
      the_pos: 0,
      chuyen_khoan_pos: 0,
      vi_khac_pos: 0,
      hoan_tien_pos: 0,
      hoan_tien_mat: 0,
      tien_mat_thuc: 0,
      hoa_don_do: "",
    });
    const cu = tienGonTuKho({
      tien_mat_pos: 300_000,
      tien_mat_thuc: null,
      menh_gia: { "500000": 1, "100000": 3, khac: 5_000 },
      so_hoa_don: 12,
      bill_tu: "A1",
      hoa_don_do: null,
    });
    expect(cu.tien_mat_thuc).toBe(805_000);
    expect(cu.tien_mat_pos).toBe(300_000);
    expect(cu.hoa_don_do).toBe("");
    expect(tienGonTuKho({ tien_mat_thuc: 1_250_000, hoa_don_do: "1 hoá đơn" })).toMatchObject({
      tien_mat_thuc: 1_250_000,
      hoa_don_do: "1 hoá đơn",
    });
  });
});

describe("không còn tải ảnh lên bucket Supabase", () => {
  it("code app Ca không gọi storage upload", () => {
    const goc = path.resolve(__dirname, "..");
    const tep: string[] = [];
    const quet = (thuMuc: string) => {
      for (const t of fs.readdirSync(thuMuc, { withFileTypes: true })) {
        const d = path.join(thuMuc, t.name);
        if (t.isDirectory()) quet(d);
        else if (/\.tsx?$/.test(t.name)) tep.push(d);
      }
    };
    quet(path.join(goc, "lib/ca"));
    quet(path.join(goc, "app/nhan-vien/ca"));
    for (const t of tep) {
      const noiDung = fs.readFileSync(t, "utf8");
      expect(/\.upload\s*\(/.test(noiDung), `${path.relative(goc, t)} còn gọi upload`).toBe(false);
    }
  });
});
