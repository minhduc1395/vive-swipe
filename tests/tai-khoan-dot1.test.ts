import { describe, it, expect, beforeEach, afterEach } from "vitest";
import viTaiKhoan from "@/messages/vi/tai-khoan.json";
import {
  chuanHoaDuongDanTiep,
  hoSoDu,
  kiemTraDuLieuHoSo,
  laNgaySinhHopLe,
} from "@/lib/tai-khoan/ho-so";
import {
  datHoSoTam,
  luuHoSoKhachServer,
  xoaKhoTamKhach,
} from "@/lib/tai-khoan/kho-ho-so";
import {
  chuanHoaSoDienThoai,
  kiemTraSoDienThoaiVN,
  xuLyTaoGiuHangCongKhai,
} from "@/lib/giu-hang/tao-giu-hang";
import {
  HAN_THICH_CHUA_DANG_NHAP_MS,
  KHOA_DA_THICH,
  KHOA_DA_THICH_LUC,
  layDanhSachDaThich,
  themDaThich,
} from "@/lib/kho-luu-tru";

class MockStorage implements Storage {
  private store: Record<string, string> = {};
  get length(): number {
    return Object.keys(this.store).length;
  }
  clear(): void {
    this.store = {};
  }
  getItem(key: string): string | null {
    return this.store[key] ?? null;
  }
  key(index: number): string | null {
    return Object.keys(this.store)[index] ?? null;
  }
  removeItem(key: string): void {
    delete this.store[key];
  }
  setItem(key: string, value: string): void {
    this.store[key] = String(value);
  }
}

describe("W091 · Hồ sơ khách & giữ hàng bắt buộc đăng nhập", () => {
  const envCu = process.env.NEXT_PUBLIC_DANG_NHAP_EMAIL;

  beforeEach(() => {
    xoaKhoTamKhach();
    process.env.NEXT_PUBLIC_DANG_NHAP_EMAIL = "1";
    delete (globalThis as { window?: unknown }).window;
  });

  afterEach(() => {
    xoaKhoTamKhach();
    delete (globalThis as { window?: unknown }).window;
    if (envCu === undefined) {
      delete process.env.NEXT_PUBLIC_DANG_NHAP_EMAIL;
    } else {
      process.env.NEXT_PUBLIC_DANG_NHAP_EMAIL = envCu;
    }
  });

  it("hoSoDu: khớp quy tắc đủ 4 trường (tên, ngày sinh, SĐT, đồng ý chính sách)", () => {
    const homNay = "2026-12-18";
    expect(
      hoSoDu(
        {
          ten: "Nguyễn Minh Anh",
          ngay_sinh: "1998-05-20",
          sdt: "0901234567",
          dong_y_chinh_sach_luc: "2026-12-18T03:00:00.000Z",
        },
        homNay
      )
    ).toBe(true);

    expect(
      hoSoDu(
        {
          ten: "   ",
          ngay_sinh: "1998-05-20",
          sdt: "0901234567",
          dong_y_chinh_sach_luc: "2026-12-18T03:00:00.000Z",
        },
        homNay
      )
    ).toBe(false);

    expect(
      hoSoDu(
        {
          ten: "Minh Anh",
          ngay_sinh: null,
          sdt: "0901234567",
          dong_y_chinh_sach_luc: "2026-12-18T03:00:00.000Z",
        },
        homNay
      )
    ).toBe(false);

    expect(
      hoSoDu(
        {
          ten: "Minh Anh",
          ngay_sinh: "1998-05-20",
          sdt: "0901234567",
          dong_y_chinh_sach_luc: null,
        },
        homNay
      )
    ).toBe(false);
  });

  it("chuanHoaSoDienThoai & laNgaySinhHopLe: chuẩn hóa +84 và chặn ngày sinh tương lai / trước 1900", () => {
    expect(chuanHoaSoDienThoai("+84 901.234.567")).toBe("0901234567");
    expect(kiemTraSoDienThoaiVN("+84901234567")).toBe(true);
    expect(kiemTraSoDienThoaiVN("0123456789")).toBe(false);

    const homNay = "2026-12-18";
    expect(laNgaySinhHopLe("2026-12-18", homNay)).toBe(true);
    expect(laNgaySinhHopLe("2026-12-19", homNay)).toBe(false);
    expect(laNgaySinhHopLe("1899-12-31", homNay)).toBe(false);
    expect(laNgaySinhHopLe("2000-02-30", homNay)).toBe(false);

    const kqTuongLai = kiemTraDuLieuHoSo(
      {
        ten: "Minh Anh",
        ngaySinh: "2026-12-19",
        sdt: "0901234567",
        dongYChinhSach: true,
      },
      homNay
    );
    expect(kqTuongLai).toEqual({ ok: false, loi: "ngaySinh" });
  });

  it("chuanHoaDuongDanTiep: chỉ nhận đường dẫn nội bộ bắt đầu bằng /", () => {
    expect(chuanHoaDuongDanTiep("/giu-hang")).toBe("/giu-hang");
    expect(chuanHoaDuongDanTiep("https://evil.com", "/tai-khoan")).toBe("/tai-khoan");
    expect(chuanHoaDuongDanTiep("//evil.com", "/tai-khoan")).toBe("/tai-khoan");
  });

  it("luuHoSoKhachServer: trùng số điện thoại báo đúng câu lỗi", async () => {
    const kq1 = await luuHoSoKhachServer("mock-user:u1", {
      ten: "Khách Một",
      ngaySinh: "1995-03-10",
      sdt: "+84 908 111 222",
      dongYChinhSach: true,
    });
    expect(kq1.ok).toBe(true);
    if (kq1.ok) {
      expect(kq1.hoSo.sdt).toBe("0908111222");
    }

    const kq2 = await luuHoSoKhachServer("mock-user:u2", {
      ten: "Khách Hai",
      ngaySinh: "1996-04-12",
      sdt: "0908111222",
      dongYChinhSach: true,
    });
    expect(kq2).toEqual({ ok: false, loi: "sdtTrung" });
    expect(viTaiKhoan.hoSo.loi.sdtTrung).toBe(
      "Số điện thoại này đã gắn với tài khoản khác."
    );
  });

  it("layDanhSachDaThich: quá 3 ngày tự xoá khi chưa đăng nhập, giữ nguyên khi đã đăng nhập", () => {
    const mockStorage = new MockStorage();
    (globalThis as unknown as {
      window: {
        localStorage: Storage;
        dispatchEvent: (e: Event) => boolean;
      };
    }).window = {
      localStorage: mockStorage,
      dispatchEvent: () => true,
    };

    const moc = 1_700_000_000_000;
    themDaThich("LOPOE-CF", moc);
    themDaThich("LOPOE-AMP", moc + 2 * 24 * 60 * 60 * 1000);

    // Đã đăng nhập: giữ cả 2 dù quá 3 ngày
    const luc4Ngay = moc + HAN_THICH_CHUA_DANG_NHAP_MS + 1000;
    expect(layDanhSachDaThich({ daDangNhap: true, bayGio: luc4Ngay })).toEqual([
      "LOPOE-AMP",
      "LOPOE-CF",
    ]);

    // Chưa đăng nhập: xoá LOPOE-CF (quá 3 ngày), giữ LOPOE-AMP (mới 2 ngày)
    expect(layDanhSachDaThich({ daDangNhap: false, bayGio: luc4Ngay })).toEqual([
      "LOPOE-AMP",
    ]);

    const luuLai = JSON.parse(
      window.localStorage.getItem(KHOA_DA_THICH) || "[]"
    );
    expect(luuLai).toEqual(["LOPOE-AMP"]);
    const mocLuu = JSON.parse(
      window.localStorage.getItem(KHOA_DA_THICH_LUC) || "{}"
    );
    expect(mocLuu["LOPOE-CF"]).toBeUndefined();
    expect(mocLuu["LOPOE-AMP"]).toBe(moc + 2 * 24 * 60 * 60 * 1000);
  });

  it("xuLyTaoGiuHangCongKhai: từ chối ẩn danh và thiếu hồ sơ khi bật cờ, cho qua khi đủ hồ sơ", async () => {
    const inputCoBan = {
      ten: "Nguyễn Minh Anh",
      sdt: "0909888777",
      ngayDen: "ngay_mai" as const,
      dongYChinhSach: true,
      gio: [{ loai: "san_pham" as const, sanPhamId: "LOPOE-CF", soLuong: 1 }],
    };

    // 1. Ẩn danh (không token hoặc token ẩn danh) -> từ chối
    const kqAnDanh = await xuLyTaoGiuHangCongKhai(
      { ...inputCoBan, accessToken: "mock-access-token-e2e" },
      "127.0.0.1"
    );
    expect(kqAnDanh.ok).toBe(false);
    expect(kqAnDanh.maLoi).toBe("can_dang_nhap");

    // 2. Đã đăng nhập nhưng thiếu hồ sơ -> từ chối
    const kqThieuHoSo = await xuLyTaoGiuHangCongKhai(
      { ...inputCoBan, accessToken: "mock-user:khach-chua-ho-so" },
      "127.0.0.2"
    );
    expect(kqThieuHoSo.ok).toBe(false);
    expect(kqThieuHoSo.maLoi).toBe("can_dang_nhap");

    // 3. Đủ hồ sơ -> thành công
    datHoSoTam("khach-du-ho-so", {
      ten: "Nguyễn Minh Anh",
      ngay_sinh: "1997-08-15",
      sdt: "0909888777",
      dong_y_chinh_sach_luc: "2026-12-18T00:00:00.000Z",
    });
    const kqHopLe = await xuLyTaoGiuHangCongKhai(
      { ...inputCoBan, accessToken: "mock-user:khach-du-ho-so" },
      "127.0.0.3"
    );
    expect(kqHopLe.ok).toBe(true);
    expect(kqHopLe.ma).toMatch(/^VIVE-\d{4}$/);

    // 4. Tắt cờ -> giữ hàng không cần đăng nhập như cũ
    process.env.NEXT_PUBLIC_DANG_NHAP_EMAIL = "0";
    const kqTatCo = await xuLyTaoGiuHangCongKhai(inputCoBan, "127.0.0.4");
    expect(kqTatCo.ok).toBe(true);
  });
});
