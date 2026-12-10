import { describe, expect, it, beforeEach } from "vitest";
import {
  BAT_DOI_LAN_DAU,
  CHO_DOI_MAT_KHAU,
  CHO_QUEN_MAT_KHAU,
  dichLoiDoiMatKhauSupabase,
  kiemMatKhauDatLai,
  kiemMatKhauMoi,
} from "@/lib/nhan-vien/auth";
import { datLaiKhoCaTam } from "@/lib/ca/kho-ca";
import { datLaiQuanLyTam } from "@/lib/ca/quan-ly/kho";
import {
  actionDanhSachTaiKhoanNhanVien,
  actionDatLaiMatKhauNhanVien,
} from "@/app/nhan-vien/ca/quan-ly/actions";

describe("W084 · Bật lại Đổi mật khẩu + Quản trị đặt lại mật khẩu", () => {
  beforeEach(() => {
    datLaiKhoCaTam();
    datLaiQuanLyTam();
  });

  it("3 công tắc tách biệt: Đổi mật khẩu BẬT, Quên mật khẩu TẮT, Lần đầu TẮT", () => {
    expect(CHO_DOI_MAT_KHAU).toBe(true);
    expect(CHO_QUEN_MAT_KHAU).toBe(false);
    expect(BAT_DOI_LAN_DAU).toBe(false);
  });

  it("luật mật khẩu mới & đặt lại kiểm tra đủ ký tự, chữ+số, khác mật khẩu cũ, 2 ô khớp", () => {
    expect(kiemMatKhauMoi("", "abc12345", "abc12345")?.o).toBe("cu");
    expect(kiemMatKhauMoi("cu123456", "abc1", "abc1")?.o).toBe("moi");
    expect(kiemMatKhauMoi("cu123456", "abcdefgh", "abcdefgh")?.o).toBe("moi");
    expect(kiemMatKhauMoi("cu123456", "cu123456", "cu123456")?.o).toBe("moi");
    expect(kiemMatKhauMoi("cu123456", "moi12345", "khac1234")?.o).toBe("nhap_lai");
    expect(kiemMatKhauMoi("cu123456", "moi12345", "moi12345")).toBeNull();

    expect(kiemMatKhauDatLai("ngan1", "ngan1")?.o).toBe("moi");
    expect(kiemMatKhauDatLai("khongso", "khongso")?.o).toBe("moi");
    expect(kiemMatKhauDatLai("tam12345", "tam12346")?.o).toBe("nhap_lai");
    expect(kiemMatKhauDatLai("tam12345", "tam12345")).toBeNull();
  });

  it("dịch lỗi Supabase Auth sang câu tiếng Việt dễ hiểu", () => {
    expect(dichLoiDoiMatKhauSupabase({ code: "weak_password", message: "Password is too weak" })).toContain("quá yếu");
    expect(dichLoiDoiMatKhauSupabase({ code: "reauthentication_needed" })).toContain("xác thực lại");
    expect(dichLoiDoiMatKhauSupabase({ status: 429, code: "over_request_rate_limit" })).toContain("quá nhiều lần");
    expect(dichLoiDoiMatKhauSupabase({ code: "same_password" })).toContain("khác mật khẩu hiện tại");
    expect(dichLoiDoiMatKhauSupabase({ message: "unknown" })).toBe("Chưa đổi được mật khẩu. Thử lại sau.");
  });

  it("phân quyền đặt lại mật khẩu: staff bị từ chối, quản trị không đặt lại cho chính mình, đặt lại cho nhân viên khác không trả mật khẩu", async () => {
    const dsStaff = await actionDanhSachTaiKhoanNhanVien("thu:nhan_vien");
    expect(dsStaff.ok).toBe(false);
    if (!dsStaff.ok) expect(dsStaff.ma).toBe("khong_quyen");

    const dsAdmin = await actionDanhSachTaiKhoanNhanVien("thu:quan_tri");
    expect(dsAdmin.ok).toBe(true);
    if (!dsAdmin.ok) return;

    const toi = dsAdmin.data.find((x) => x.la_toi)!;
    const nhanVienKhac = dsAdmin.data.find((x) => !x.la_toi)!;
    expect(toi).toBeDefined();
    expect(nhanVienKhac).toBeDefined();

    // Staff bị từ chối
    const kqStaff = await actionDatLaiMatKhauNhanVien("thu:nhan_vien", {
      nhanVienId: nhanVienKhac.id,
      matKhauMoi: "tam12345",
      nhapLai: "tam12345",
    });
    expect(kqStaff.ok).toBe(false);
    if (!kqStaff.ok) expect(kqStaff.ma).toBe("khong_quyen");

    // Quản trị không đặt lại được cho chính mình
    const kqTuDat = await actionDatLaiMatKhauNhanVien("thu:quan_tri", {
      nhanVienId: toi.id,
      matKhauMoi: "tam12345",
      nhapLai: "tam12345",
    });
    expect(kqTuDat.ok).toBe(false);

    // Quản trị đặt lại cho nhân viên khác: thành công, không trả mật khẩu
    const kqOk = await actionDatLaiMatKhauNhanVien("thu:quan_tri", {
      nhanVienId: nhanVienKhac.id,
      matKhauMoi: "TamMatKhau99",
      nhapLai: "TamMatKhau99",
    });
    expect(kqOk.ok).toBe(true);
    expect(JSON.stringify(kqOk)).not.toContain("TamMatKhau99");
  });
});
