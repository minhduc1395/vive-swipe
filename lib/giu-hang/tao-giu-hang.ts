import { DEALS, SAN_PHAM } from "@/lib/data";
import {
  SanPhamSchema,
  DealSchema,
  type SanPham,
  type Deal,
} from "@/lib/data/types";
import { layAdmin } from "@/lib/supabase/admin";
import { hopNhatDongDeal } from "@/lib/supabase/du-lieu";
import { CAU_HINH_BOOTH } from "@/lib/cau-hinh";
import { tinhGio, type MucGioInput } from "@/lib/deals/gio-hang";
import { layDealHienThi } from "@/lib/deals/hien-thi";
import { quaTanSuat } from "@/lib/gioi-han-tan-suat";
import { guiEmailXacNhanGiuHang } from "@/lib/email/xac-nhan-giu-hang";
import {
  demDonTaoGanDay,
  demDonTheoEmailGanDay,
  demSoDonDangGiuTheoSdt,
  kiemTraMaDaTonTai,
  luuDonGiuHang,
  LoiKhoGiuHang,
} from "./kho-giu-hang";
import { dangTamDungGiuHang } from "./tam-dung";
import { dangNhapEmailBat } from "@/lib/tai-khoan/co";
import { kiemTraKhachDuHoSoServer } from "@/lib/tai-khoan/kho-ho-so";
import type {
  DonGiuHangChiTiet,
  DongGiuHangXacNhan,
  KetQuaTaoGiuHang,
  ThongTinDatGiuHangInput,
} from "./types";

export function chuanHoaSoDienThoai(sdt: string): string {
  let s = (sdt || "").replace(/[\s.-]/g, "");
  if (s.startsWith("+84")) {
    s = "0" + s.slice(3);
  }
  return s;
}

export function kiemTraSoDienThoaiVN(sdt: string): boolean {
  const s = chuanHoaSoDienThoai(sdt);
  // Định dạng SĐT di động Việt Nam: 10 chữ số, đầu 03, 05, 07, 08, 09
  return /^0[35789]\d{8}$/.test(s);
}

export function kiemTraEmail(email: string): boolean {
  const e = email.trim();
  return e.length <= EMAIL_TOI_DA && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(e);
}

/** Giới hạn đầu vào của hành động công khai (ai cũng gọi được, không cần đăng nhập). */
export const TEN_TOI_DA = 80;
export const EMAIL_TOI_DA = 254;
export const SO_DONG_GIO_TOI_DA = 60;
/** Bảo mật 13/12: số lượng tối đa mỗi dòng khi giữ hàng (chặn số khổng lồ gửi thẳng vào hành động). */
export const SO_LUONG_MOI_DONG_TOI_DA = 99;
/** Cầu dao chống làm ngập: quá số đơn này trong 10 phút (mọi khách cộng lại) thì tạm ngừng nhận đơn mới. */
export const SO_DON_TOI_DA_10_PHUT = 60;
/** Một địa chỉ email chỉ nhận tối đa số thư xác nhận này trong 24 giờ (chống dùng web để dội thư người khác). */
export const SO_THU_XAC_NHAN_TOI_DA_24_GIO = 3;

/**
 * Tên khách: không nhận ký tự điều khiển, thẻ HTML, địa chỉ web hay email
 * (tên được in vào email gửi từ tên miền VIVE, không để kẻ xấu chèn đường link vào thư).
 */
export function kiemTraTenKhach(ten: string): boolean {
  if (!ten || ten.length > TEN_TOI_DA) return false;
  if (/[\u0000-\u001f\u007f<>@\/\\]|https?:|www\./i.test(ten)) return false;
  return /\p{L}/u.test(ten);
}

/**
 * Tính ngày và giờ hết hạn theo giờ Việt Nam (UTC+7).
 */
export function tinhNgayVaHetHan(ngayDen: "hom_nay" | "ngay_mai"): {
  ngayDenStr: string;
  hetHanIso: string;
  hanGiuText: string;
} {
  // Lấy thời điểm hiện tại theo UTC+7
  const now = new Date();
  const utcOffset = 7 * 60; // phút
  const localOffset = now.getTimezoneOffset(); // phút âm nếu phía đông UTC
  const vnTime = new Date(now.getTime() + (utcOffset + localOffset) * 60000);

  if (ngayDen === "ngay_mai") {
    vnTime.setDate(vnTime.getDate() + 1);
  }

  const yyyy = vnTime.getFullYear();
  const mm = String(vnTime.getMonth() + 1).padStart(2, "0");
  const dd = String(vnTime.getDate()).padStart(2, "0");
  const ngayDenStr = `${yyyy}-${mm}-${dd}`;

  const gioDen = CAU_HINH_BOOTH.giuHangDenGio || "21:00";
  const hetHanIso = `${ngayDenStr}T${gioDen}:00+07:00`;
  const hanGiuText = `Giữ đến ${gioDen} ${
    ngayDen === "hom_nay" ? "hôm nay" : "ngày mai"
  }`;

  return { ngayDenStr, hetHanIso, hanGiuText };
}

/**
 * Sinh mã giữ hàng dạng VIVE-xxxx không trùng với các mã đang giữ.
 */
export async function sinhMaGiuHang(): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const ngauNhien = Math.floor(1000 + Math.random() * 9000);
    const ma = `VIVE-${ngauNhien}`;
    const daCo = await kiemTraMaDaTonTai(ma);
    if (!daCo) {
      return ma;
    }
  }
  return `VIVE-${Date.now().toString().slice(-4)}`;
}

/** Giá và deal lấy từ database (quản trị sửa ở W017); máy dev không có khóa thì dùng dữ liệu tĩnh. */
async function taiGiaTuDatabase(): Promise<{
  sanPham: SanPham[];
  deals: Deal[];
}> {
  const admin = layAdmin();
  if (!admin) return { sanPham: SAN_PHAM, deals: DEALS };
  const [sp, dl] = await Promise.all([
    admin.from("san_pham").select("*"),
    admin.from("deal").select("*"),
  ]);
  if (sp.error || dl.error)
    throw new LoiKhoGiuHang((sp.error || dl.error)!.message);
  const sanPham = (sp.data ?? []).flatMap((r) => {
    const p = SanPhamSchema.safeParse(r);
    return p.success ? [p.data] : [];
  });
  const deals = (dl.data ?? []).flatMap((r) => {
    const p = DealSchema.safeParse(hopNhatDongDeal(r));
    return p.success ? [p.data] : [];
  });
  return { sanPham, deals };
}

/**
 * Server Action / Logic trung tâm tạo đơn giữ hàng tại booth.
 * Tính lại giá và quà hoàn toàn trên server; không tin giá từ trình duyệt.
 */
export async function xuLyTaoGiuHang(
  input: ThongTinDatGiuHangInput,
): Promise<KetQuaTaoGiuHang> {
  const { ten, sdt, email, ngayDen, dongYChinhSach, gio } = input;

  // 0. #177: booth đang đóng thì không tạo đơn, không ghi Supabase (kể cả khi gọi thẳng hành động này)
  if (dangTamDungGiuHang()) {
    return {
      ok: false,
      loi: "Giữ hàng tạm dừng. Hẹn gặp bạn tại VIVE · Christmas Square, Tầng LL2 Union Square từ 11/12.",
      maLoi: "tam_dung",
    };
  }

  // 1. Kiểm tra chính sách
  if (!dongYChinhSach) {
    return {
      ok: false,
      loi: "Vui lòng đồng ý với chính sách bảo mật và giữ hàng của VIVE.",
      maLoi: "chinh_sach",
    };
  }

  // 2. Kiểm tra họ và tên
  const tenClean = (typeof ten === "string" ? ten : "").trim();
  if (!kiemTraTenKhach(tenClean)) {
    return {
      ok: false,
      loi: "Vui lòng nhập họ và tên để nhân viên liên hệ.",
      maLoi: "ten",
    };
  }

  // 3. Kiểm tra số điện thoại
  const sdtChuanHoa = chuanHoaSoDienThoai(typeof sdt === "string" ? sdt.slice(0, 30) : "");
  if (!kiemTraSoDienThoaiVN(sdtChuanHoa)) {
    return {
      ok: false,
      loi: "Số điện thoại không đúng định dạng di động Việt Nam (cần 10 chữ số, ví dụ: 09xx xxx xxx).",
      maLoi: "sdt",
    };
  }

  // 4. Kiểm tra email (nếu có nhập)
  const emailClean = (typeof email === "string" ? email : "").trim();
  if (emailClean && !kiemTraEmail(emailClean)) {
    return {
      ok: false,
      loi: "Địa chỉ email không hợp lệ. Vui lòng kiểm tra lại hoặc để trống.",
      maLoi: "email",
    };
  }

  // 5. Kiểm tra giỏ hàng
  if (!Array.isArray(gio) || gio.length === 0) {
    return {
      ok: false,
      loi: "Giỏ hàng đang trống. Vui lòng thêm sản phẩm trước khi giữ hàng.",
      maLoi: "gio_trong",
    };
  }

  // 5b. Chặn dữ liệu bất thường gửi thẳng vào hành động (không qua giao diện)
  if (
    gio.length > SO_DONG_GIO_TOI_DA ||
    (ngayDen !== "hom_nay" && ngayDen !== "ngay_mai") ||
    gio.some(
      (m) =>
        !m ||
        typeof m !== "object" ||
        typeof m.soLuong !== "number" ||
        !Number.isInteger(m.soLuong) ||
        m.soLuong < 1 ||
        m.soLuong > SO_LUONG_MOI_DONG_TOI_DA ||
        (m.sanPhamId != null && (typeof m.sanPhamId !== "string" || m.sanPhamId.length > 64)) ||
        (m.dealId != null && (typeof m.dealId !== "string" || m.dealId.length > 64)),
    )
  ) {
    return {
      ok: false,
      loi: "Không có sản phẩm hợp lệ trong giỏ hàng.",
      maLoi: "khong_hop_le",
    };
  }

  try {
    // 6. Kiểm tra giới hạn 3 mã đang giữ cho số điện thoại này
    const soDonDangGiu = await demSoDonDangGiuTheoSdt(sdtChuanHoa);
    if (soDonDangGiu >= 3) {
      return {
        ok: false,
        loi: "Mỗi số điện thoại giữ tối đa 3 mã cùng lúc tại booth. Vui lòng lấy các món đã giữ trước đó hoặc chờ đơn hết hạn.",
        maLoi: "gioi_han",
      };
    }

    // 6b. Cầu dao chống làm ngập (bảo mật 13/12): hành động này ai cũng gọi được, không cần đăng nhập.
    // Quá nhiều đơn trong 10 phút thì tạm ngừng nhận để không hết mã và không che mất đơn thật của nhân viên.
    if ((await demDonTaoGanDay(10)) >= SO_DON_TOI_DA_10_PHUT) {
      console.error("[GiuHang] Cầu dao: quá nhiều đơn giữ hàng trong 10 phút, tạm ngừng nhận đơn mới");
      return {
        ok: false,
        loi: "Đang có quá nhiều lượt giữ hàng. Bạn thử lại sau ít phút hoặc đến thẳng booth để nhân viên hỗ trợ.",
        maLoi: "he_thong",
      };
    }

    // 7. Tính lại giá toàn bộ trên server bằng tinhGio
    const { sanPham, deals } = await taiGiaTuDatabase();
    // Combo chỉ nhận deal đang được phép hiện cho khách (đang chạy, hiện, đúng ngày, may rủi đã đăng ký).
    // Deal đã hủy, đang đề xuất hay đang ẩn không được giữ, kể cả khi gọi thẳng hành động với mã deal đoán được.
    const dealDuocGiu = new Set(layDealHienThi(deals).map((d) => d.id));
    const mucGioInput: MucGioInput[] = gio.flatMap((item): MucGioInput[] => {
      if (item.loai === "combo" && item.dealId) {
        if (!dealDuocGiu.has(item.dealId)) return [];
        return [
          {
            loai: "combo",
            deal_id: item.dealId,
            so_luong: item.soLuong,
          },
        ];
      }
      return [
        {
          loai: "san_pham",
          san_pham_id: item.sanPhamId || "",
          so_luong: item.soLuong,
        },
      ];
    });

    const ketQuaGio = tinhGio(mucGioInput, sanPham, deals);

    // Không nhận dòng 0đ (deal không có giá combo) và tổng vượt giới hạn số nguyên của database
    if (
      ketQuaGio.cac_dong.length === 0 ||
      ketQuaGio.cac_dong.some((d) => !(d.gia_sau_uu_dai > 0)) ||
      !(ketQuaGio.tong_tam_tinh > 0) ||
      ketQuaGio.tong_tam_tinh > 2_000_000_000
    ) {
      return {
        ok: false,
        loi: "Không có sản phẩm hợp lệ trong giỏ hàng.",
        maLoi: "khong_hop_le",
      };
    }

    // 8. Chuẩn bị thông tin đơn giữ hàng
    let ma = await sinhMaGiuHang();
    const { ngayDenStr, hetHanIso, hanGiuText } = tinhNgayVaHetHan(ngayDen);
    const diaChi = CAU_HINH_BOOTH.diaChiDayDu;

    const cacDongXacNhan: DongGiuHangXacNhan[] = ketQuaGio.cac_dong.map(
      (d) => ({
        id: d.id,
        ten: d.ten,
        thuongHieu: d.thuong_hieu,
        soLuong: d.so_luong,
        giaSauUuDai: d.gia_sau_uu_dai,
        loai: d.loai,
      }),
    );

    const donMoi: DonGiuHangChiTiet = {
      id: crypto.randomUUID(),
      ma,
      // Bảo mật 13/12: không nhận mã khách do trình duyệt gửi lên (không kiểm chứng được, giao diện cũng không gửi)
      khachId: null,
      ten: tenClean,
      sdt: sdtChuanHoa,
      email: emailClean || null,
      ngayDen: ngayDenStr,
      hetHan: hetHanIso,
      trangThai: "moi",
      tongUocTinh: ketQuaGio.tong_tam_tinh,
      quaDuKien: ketQuaGio.qua_du_kien,
      ghiChu: null,
      taoLuc: new Date().toISOString(),
      cacDong: cacDongXacNhan,
    };

    // 9. Lưu vào database; trùng mã (23505) thì sinh mã khác, thử tối đa 3 lần
    for (let lan = 0; ; lan++) {
      try {
        await luuDonGiuHang(donMoi);
        break;
      } catch (e) {
        if (e instanceof LoiKhoGiuHang && e.ma === "23505" && lan < 2) {
          ma = await sinhMaGiuHang();
          donMoi.ma = ma;
          continue;
        }
        throw e;
      }
    }

    // 10. Gửi email xác nhận nếu có email. Một địa chỉ chỉ nhận vài thư mỗi 24 giờ
    // (đơn vừa lưu đã được tính), quá số đó vẫn giữ hàng nhưng không gửi thêm thư.
    const duocGuiThu =
      Boolean(emailClean) &&
      (await demDonTheoEmailGanDay(emailClean, 24).catch(() => 0)) <= SO_THU_XAC_NHAN_TOI_DA_24_GIO;
    if (emailClean && !duocGuiThu) {
      console.warn("[GiuHang] Bỏ qua thư xác nhận: địa chỉ này đã nhận đủ số thư trong 24 giờ");
    }
    if (emailClean && duocGuiThu) {
      await guiEmailXacNhanGiuHang({
        to: emailClean,
        ten: tenClean,
        ma,
        hanGiuText,
        tongTien: ketQuaGio.tong_tam_tinh,
        quaDuKien: ketQuaGio.qua_du_kien,
        diaChi,
        cacDong: cacDongXacNhan.map((d) => ({
          ten: d.ten,
          so_luong: d.soLuong,
          gia_sau_uu_dai: d.giaSauUuDai,
        })),
      });
    }

    return {
      ok: true,
      ma,
      ngayDenStr,
      hetHanIso,
      hanGiuText,
      tongUocTinh: ketQuaGio.tong_tam_tinh,
      quaDuKien: ketQuaGio.qua_du_kien,
      cacDong: cacDongXacNhan,
      diaChi,
      ten: tenClean,
      sdt: sdtChuanHoa,
      email: emailClean,
    };
  } catch (e) {
    if (e instanceof LoiKhoGiuHang && e.ma === "P0001") {
      return {
        ok: false,
        loi: "Mỗi số điện thoại giữ tối đa 3 mã cùng lúc tại booth. Vui lòng lấy các món đã giữ trước đó hoặc chờ đơn hết hạn.",
        maLoi: "gioi_han",
      };
    }
    console.error("[GiuHang] Không lưu được đơn giữ hàng:", e);
    return {
      ok: false,
      loi: "Chưa giữ hàng được do lỗi hệ thống. Bạn thử lại sau ít phút hoặc đến thẳng booth để nhân viên hỗ trợ.",
      maLoi: "he_thong",
    };
  }
}

/** Mỗi địa chỉ IP tạo tối đa 12 đơn giữ hàng trong 10 phút (khách dùng chung wifi vẫn đủ dùng). */
const SO_DON_MOI_IP = 12;
const CUA_SO_IP_MS = 10 * 60_000;

/**
 * Cửa vào của hành động công khai `actionTaoGiuHang` (bảo mật 13/12): ai cũng gọi được, nên chặn
 * một máy bắn liên tục (làm ngập bảng nhân viên, dùng hết mã, dội thư xác nhận vào hộp thư người khác)
 * trước khi chạy `xuLyTaoGiuHang`.
 */
export async function xuLyTaoGiuHangCongKhai(
  input: unknown,
  ip: string
): Promise<KetQuaTaoGiuHang> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, loi: "Không có sản phẩm hợp lệ trong giỏ hàng.", maLoi: "khong_hop_le" };
  }
  if (quaTanSuat(`giu-hang:${ip}`, SO_DON_MOI_IP, CUA_SO_IP_MS)) {
    return {
      ok: false,
      loi: "Bạn vừa giữ hàng nhiều lần liên tiếp. Vui lòng thử lại sau ít phút hoặc đến thẳng booth để nhân viên hỗ trợ.",
      maLoi: "he_thong",
    };
  }
  const rawInput = input as ThongTinDatGiuHangInput;
  if (dangNhapEmailBat()) {
    const xacThuc = await kiemTraKhachDuHoSoServer(rawInput.accessToken);
    if (!xacThuc.ok) {
      return {
        ok: false,
        loi: "Vui lòng đăng nhập và hoàn thiện hồ sơ trước khi giữ hàng.",
        maLoi: "can_dang_nhap",
      };
    }
    return xuLyTaoGiuHang({ ...rawInput, khachId: xacThuc.khachId });
  }
  return xuLyTaoGiuHang(rawInput);
}
