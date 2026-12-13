"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  BAT_DOI_LAN_DAU,
  CAU_DA_GUI_LINK,
  CHO_QUEN_MAT_KHAU,
  GIAY_CHO_GUI_LAI,
  cheDoThu,
  dangNhapNhanVien,
  guiLinkDatLaiMatKhau,
  luuPhienNhanVienLocal,
  type PhienNhanVien,
} from "@/lib/nhan-vien/auth";
import { HopDoiMatKhau } from "./DoiMatKhau";

/**
 * Form "Quên mật khẩu" (#208): nhập email, gửi link đặt lại. Luôn báo cùng một câu
 * (không lộ email nào có tài khoản), chặn gửi lại trong 60 giây.
 */
export function FormQuenMatKhau({ emailDau = "", onVe }: { emailDau?: string; onVe?: () => void }) {
  const [email, setEmail] = useState(emailDau);
  const [daGui, setDaGui] = useState(false);
  const [dangGui, setDangGui] = useState(false);
  const [conGiay, setConGiay] = useState(0);

  useEffect(() => {
    if (conGiay <= 0) return;
    const t = window.setTimeout(() => setConGiay((g) => g - 1), 1000);
    return () => window.clearTimeout(t);
  }, [conGiay]);

  const gui = async (e: React.FormEvent) => {
    e.preventDefault();
    if (dangGui || conGiay > 0 || !email.trim()) return;
    setDangGui(true);
    await guiLinkDatLaiMatKhau(email);
    setDangGui(false);
    setDaGui(true);
    setConGiay(GIAY_CHO_GUI_LAI);
  };

  return (
    <form onSubmit={gui} className="w-full flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="quen-email" className="text-[14px] font-semibold text-den">
          Email nhân viên
        </label>
        <input
          id="quen-email"
          type="email"
          required
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-[48px] rounded-[14px] border-[1.5px] border-vien bg-trang px-3.5 text-[16px] text-den outline-none focus:border-den"
        />
      </div>
      {daGui && (
        <p role="status" className="m-0 rounded-[14px] bg-oliu-nhat p-3 text-[14px] text-den text-center">
          {CAU_DA_GUI_LINK}. Mở email và bấm vào link.
        </p>
      )}
      <button
        type="submit"
        disabled={dangGui || conGiay > 0}
        className="w-full min-h-[50px] rounded-full bg-den text-trang font-semibold text-[16px] cursor-pointer disabled:opacity-50"
      >
        {dangGui ? "Đang gửi…" : conGiay > 0 ? `Gửi lại sau ${conGiay} giây` : "Gửi link đặt lại"}
      </button>
      {onVe && (
        <button
          type="button"
          onClick={onVe}
          className="self-center min-h-[44px] px-3 text-[14px] text-xam hover:text-den underline cursor-pointer"
        >
          ← Quay lại đăng nhập
        </button>
      )}
    </form>
  );
}

interface Props {
  onDangNhapThanhCong: (phien: PhienNhanVien) => void;
}

export function DangNhapNhanVien({ onDangNhapThanhCong }: Props) {
  const [email, setEmail] = useState("");
  const [matKhau, setMatKhau] = useState("");
  const [loi, setLoi] = useState<string | null>(null);
  const [dangXuLy, setDangXuLy] = useState(false);
  const [quen, setQuen] = useState(false);
  /** #208: tài khoản có cờ phải đổi mật khẩu lần đầu, chưa được vào app. */
  const [lanDau, setLanDau] = useState<{ phien: PhienNhanVien; matKhauCu: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoi(null);
    setDangXuLy(true);

    try {
      const res = await dangNhapNhanVien(email, matKhau);
      if (res.ok && res.phien && res.phaiDoiMatKhau && !BAT_DOI_LAN_DAU) {
        // W084: công tắc bắt đổi mật khẩu lần đầu tắt thì vào app luôn
        luuPhienNhanVienLocal(res.phien);
        onDangNhapThanhCong(res.phien);
      } else if (res.ok && res.phien && res.phaiDoiMatKhau) {
        setLanDau({ phien: res.phien, matKhauCu: matKhau });
        setMatKhau("");
      } else if (res.ok && res.phien) {
        onDangNhapThanhCong(res.phien);
      } else {
        setLoi(
          res.loi || "Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.",
        );
      }
    } catch {
      setLoi("Không thể kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setDangXuLy(false);
    }
  };

  const handleDangNhapNhanh = async () => {
    setDangXuLy(true);
    setLoi(null);
    const res = await dangNhapNhanVien("booth@vive.vn", "booth123");
    if (res.ok && res.phien) {
      onDangNhapThanhCong(res.phien);
    }
    setDangXuLy(false);
  };

  return (
    <div
      data-the-dang-nhap
      className="w-full max-w-[420px] mx-auto my-12 bg-trang rounded-[24px] p-6 md:p-8 border border-[#E8D2CC] shadow-sm flex flex-col items-center"
    >
      <Image
        src="/brand/vive-logo-chu.png"
        alt="VIVE"
        width={76}
        height={28}
        className="h-auto mb-4"
      />
      <h1 className="text-[22px] font-bold text-den m-0 text-center">
        Quầy nhân viên VIVE
      </h1>
      <p className="text-[14px] text-xam mt-1 mb-6 text-center">
        Trang dành riêng cho nhân viên điều phối giữ hàng tại booth LL2 Union
        Square.
      </p>

      {lanDau && (
        <HopDoiMatKhau
          lanDau={lanDau}
          onXong={() => {
            const p = lanDau.phien;
            setLanDau(null);
            onDangNhapThanhCong(p);
          }}
        />
      )}

      {quen && CHO_QUEN_MAT_KHAU ? (
        <>
          <h2 className="m-0 mb-1 text-[17px] font-semibold text-den">Quên mật khẩu</h2>
          <p className="m-0 mb-4 text-[14px] text-xam text-center">
            Nhập email, chúng tôi gửi link đặt lại mật khẩu.
          </p>
          <FormQuenMatKhau emailDau={email} onVe={() => setQuen(false)} />
        </>
      ) : (
        <>
      {loi && (
        <div
          role="alert"
          className="w-full rounded-[14px] bg-[#FDE8E8] border border-[#F8B4B4] p-3 text-[14px] text-[#9B1C1C] mb-4 text-center"
        >
          {loi}
        </div>
      )}

      <form onSubmit={handleSubmit} className="w-full flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="staff-email"
            className="text-[14px] font-semibold text-den"
          >
            Email nhân viên
          </label>
          <input
            id="staff-email"
            type="email"
            required
            autoComplete="username"
            placeholder="nhanvien@vive.vn hoặc booth@vive.vn"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-[48px] rounded-[14px] border-[1.5px] border-[#E8D2CC] px-3.5 text-[15px] text-den outline-none focus:border-den transition-colors"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="staff-password"
            className="text-[14px] font-semibold text-den"
          >
            Mật khẩu
          </label>
          <input
            id="staff-password"
            type="password"
            required
            autoComplete="current-password"
            placeholder="••••••••"
            value={matKhau}
            onChange={(e) => setMatKhau(e.target.value)}
            className="h-[48px] rounded-[14px] border-[1.5px] border-[#E8D2CC] px-3.5 text-[15px] text-den outline-none focus:border-den transition-colors"
          />
        </div>

        <button
          type="submit"
          disabled={dangXuLy}
          className="w-full h-[50px] mt-2 rounded-full bg-den text-trang font-semibold text-[16px] flex items-center justify-center hover:opacity-95 disabled:opacity-50 transition-opacity cursor-pointer shadow-sm"
        >
          {dangXuLy ? "Đang xác thực..." : "Đăng nhập quầy"}
        </button>

        {CHO_QUEN_MAT_KHAU ? (
          <button
            type="button"
            onClick={() => {
              setLoi(null);
              setQuen(true);
            }}
            className="self-center min-h-[44px] px-3 text-[14px] text-xam hover:text-den underline cursor-pointer"
          >
            Quên mật khẩu?
          </button>
        ) : (
          <p className="m-0 text-center text-[13px] text-xam">
            Quên mật khẩu? Nhắn quản lý để đặt lại.
          </p>
        )}

        {cheDoThu() && (
          <button
            type="button"
            onClick={handleDangNhapNhanh}
            className="w-full h-[46px] rounded-full border border-[#E8D2CC] bg-hong-nhat text-den font-medium text-[14px] flex items-center justify-center hover:bg-[#ebdcd7] transition-colors cursor-pointer"
          >
            Đăng nhập thử (chỉ máy dev)
          </button>
        )}
      </form>
        </>
      )}
    </div>
  );
}
