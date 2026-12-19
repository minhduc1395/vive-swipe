import { describe, expect, it } from "vitest";
import {
  duocGuiYeuCauSua,
  kiemTraNoiDungYeuCau,
  kiemTraPhanHoiDuyet,
} from "@/lib/ca/yeu-cau-sua";
import { taoEmailYeuCauSua } from "@/lib/email/yeu-cau-sua";
import { layKhoCa } from "@/lib/ca/kho-ca";

describe("W097 · Kiểm tra nội dung và phản hồi yêu cầu sửa sau ca", () => {
  it("kiểm độ dài nội dung 5–1000 ký tự", () => {
    expect(kiemTraNoiDungYeuCau("abcd").ok).toBe(false);
    expect(kiemTraNoiDungYeuCau("     ").ok).toBe(false);
    expect(kiemTraNoiDungYeuCau("a".repeat(1001)).ok).toBe(false);
    expect(kiemTraNoiDungYeuCau("  Thiếu 1 đơn CK 480k  ")).toEqual({
      ok: true,
      noiDung: "Thiếu 1 đơn CK 480k",
    });
  });

  it("kiểm độ dài phản hồi duyệt (tuỳ chọn, ≤ 1000 ký tự)", () => {
    expect(kiemTraPhanHoiDuyet(null)).toEqual({ ok: true, phanHoi: null });
    expect(kiemTraPhanHoiDuyet("   ")).toEqual({ ok: true, phanHoi: null });
    expect(kiemTraPhanHoiDuyet("x".repeat(1001)).ok).toBe(false);
    expect(kiemTraPhanHoiDuyet("  Chưa thấy bill  ")).toEqual({
      ok: true,
      phanHoi: "Chưa thấy bill",
    });
  });

  it("chỉ người lập phiếu mới gửi được khi phiếu đã khoá", () => {
    expect(duocGuiYeuCauSua({ trang_thai: "nhap", nguoi_lap: "u1" }, "u1")).toBe(false);
    expect(duocGuiYeuCauSua({ trang_thai: "xong", nguoi_lap: "u1" }, "u2")).toBe(false);
    expect(duocGuiYeuCauSua({ trang_thai: "xong", nguoi_lap: "u1" }, "u1")).toBe(true);
    expect(duocGuiYeuCauSua({ trang_thai: "cho_nhan", nguoi_lap: "u1" }, "u1")).toBe(true);
  });
});

describe("W097 · Email báo BOD", () => {
  it("tạo đúng tiêu đề, link tab Yêu cầu sửa và thoát HTML", () => {
    const mail = taoEmailYeuCauSua({
      to: "bod@vive.vn",
      tenNhanVien: "Lan <script>alert(1)</script>",
      ngay: "19/12",
      loaiPhieu: "Kết ca",
      noiDung: "Thiếu đơn <b>480k</b>",
    });

    expect(mail.subject).toBe("[VIVE] Yêu cầu sửa phiếu ca 19/12 – Lan <script>alert(1)</script>");
    expect(mail.html).toContain("/nhan-vien/ca/quan-ly?tab=yeu-cau-sua");
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(mail.html).not.toContain("<b>480k</b>");
    expect(mail.html).toContain("&lt;b&gt;480k&lt;/b&gt;");
    expect(mail.text).toContain("Thiếu đơn <b>480k</b>");
  });
});

describe("W097 · Kho tạm ca_yeu_cau_sua", () => {
  it("chặn tối đa 3 yêu cầu đang chờ / phiếu và chỉ cho duyệt từ cho_duyet", async () => {
    const kho = layKhoCa({ khoang: `w097-unit-${Date.now()}-${Math.random()}` });
    const phieu = await kho.taoPhieu({
      ngay: "2026-12-19",
      loai: "mo_ca",
      nguoi_lap: "nv-a",
      checklist: {},
      vat_tu: {},
      ghi_chu: null,
      thay_cho: null,
    });

    // Nháp thì không gửi được
    await expect(
      kho.taoYeuCauSua({ phieu_id: phieu.id, nguoi_gui: "nv-a", noi_dung: "Thử gửi trên nháp" }),
    ).rejects.toThrow();

    await kho.capNhatPhieu(phieu.id, { trang_thai: "xong", hoan_tat_luc: new Date().toISOString() });

    // Người khác không gửi được
    await expect(
      kho.taoYeuCauSua({ phieu_id: phieu.id, nguoi_gui: "nv-b", noi_dung: "Người khác gửi" }),
    ).rejects.toThrow();

    const y1 = await kho.taoYeuCauSua({ phieu_id: phieu.id, nguoi_gui: "nv-a", noi_dung: "Yêu cầu số 1" });
    const y2 = await kho.taoYeuCauSua({ phieu_id: phieu.id, nguoi_gui: "nv-a", noi_dung: "Yêu cầu số 2" });
    await kho.taoYeuCauSua({ phieu_id: phieu.id, nguoi_gui: "nv-a", noi_dung: "Yêu cầu số 3" });

    // Yêu cầu thứ 4 đang chờ bị chặn
    await expect(
      kho.taoYeuCauSua({ phieu_id: phieu.id, nguoi_gui: "nv-a", noi_dung: "Yêu cầu số 4" }),
    ).rejects.toThrow(/3/);

    const duyet1 = await kho.duyetYeuCauSua({
      id: y1.id,
      trang_thai: "dong_y",
      phan_hoi: null,
      duyet_boi: "admin-1",
    });
    expect(duyet1?.trang_thai).toBe("dong_y");
    expect(duyet1?.duyet_boi).toBe("admin-1");

    // Không duyệt lại yêu cầu đã duyệt
    const duyetLai = await kho.duyetYeuCauSua({
      id: y1.id,
      trang_thai: "tu_choi",
      phan_hoi: "Đổi ý",
      duyet_boi: "admin-1",
    });
    expect(duyetLai).toBeNull();

    const duyet2 = await kho.duyetYeuCauSua({
      id: y2.id,
      trang_thai: "tu_choi",
      phan_hoi: "Chưa đủ chứng từ",
      duyet_boi: "admin-1",
    });
    expect(duyet2?.trang_thai).toBe("tu_choi");
    expect(duyet2?.phan_hoi).toBe("Chưa đủ chứng từ");

    // Sau khi 2 yêu cầu đã xử lý, gửi thêm được yêu cầu mới
    const y4 = await kho.taoYeuCauSua({ phieu_id: phieu.id, nguoi_gui: "nv-a", noi_dung: "Yêu cầu bổ sung" });
    expect(y4.trang_thai).toBe("cho_duyet");
  });
});
