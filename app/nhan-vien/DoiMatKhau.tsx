"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  CHO_DOI_MAT_KHAU,
  datMatKhauLanDau,
  doiMatKhauNhanVien,
  kiemMatKhauMoi,
  type OMatKhau,
  type PhienNhanVien,
} from "@/lib/nhan-vien/auth";

const O: Array<{ khoa: OMatKhau; nhan: string; tuDien: string }> = [
  { khoa: "cu", nhan: "Mật khẩu hiện tại", tuDien: "current-password" },
  { khoa: "moi", nhan: "Mật khẩu mới", tuDien: "new-password" },
  { khoa: "nhap_lai", nhan: "Nhập lại mật khẩu mới", tuDien: "new-password" },
];

const TRONG: Record<OMatKhau, string> = { cu: "", moi: "", nhap_lai: "" };

/** Nút chữ "Đổi mật khẩu" + hộp thoại (#198). Đặt cạnh nút "Đăng xuất" ở /nhan-vien. */
export function NutDoiMatKhau({ className }: { className?: string } = {}) {
  return CHO_DOI_MAT_KHAU ? <NutDoiMatKhauBat className={className} /> : null;
}

function NutDoiMatKhauBat({ className }: { className?: string }) {
  const [mo, setMo] = useState(false);
  const [daDoi, setDaDoi] = useState(false);

  useEffect(() => {
    if (!daDoi) return;
    const t = window.setTimeout(() => setDaDoi(false), 5000);
    return () => window.clearTimeout(t);
  }, [daDoi]);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setDaDoi(false);
          setMo(true);
        }}
        className={
          className ??
          "min-h-[44px] px-2 text-[14px] text-xam hover:text-den underline cursor-pointer whitespace-nowrap"
        }
      >
        Đổi mật khẩu
      </button>
      {mo && (
        <HopDoiMatKhau
          onDong={() => setMo(false)}
          onXong={() => {
            setMo(false);
            setDaDoi(true);
          }}
        />
      )}
      {daDoi && (
        <p
          role="status"
          className="fixed z-50 left-1/2 -translate-x-1/2 bottom-6 m-0 px-5 py-3 rounded-full bg-den text-trang text-[15px] font-medium shadow-lg whitespace-nowrap"
        >
          Đã đổi mật khẩu
        </p>
      )}
    </>
  );
}

interface HopProps {
  /** Bỏ trống khi bắt buộc (lần đầu): không có nút Hủy, Esc và bấm nền không đóng. */
  onDong?: () => void;
  onXong: () => void;
  /**
   * #208 lần đầu đăng nhập: phiên vừa đăng nhập (chưa lưu ở máy) + mật khẩu vừa gõ,
   * nên không hỏi lại "Mật khẩu hiện tại".
   */
  lanDau?: { phien: PhienNhanVien; matKhauCu: string };
}

export function HopDoiMatKhau({ onDong, onXong, lanDau }: HopProps) {
  const ma = useId();
  const [giaTri, setGiaTri] = useState(TRONG);
  const [hien, setHien] = useState(false);
  const [loi, setLoi] = useState<{ o: OMatKhau | null; loi: string } | null>(null);
  const [dangLuu, setDangLuu] = useState(false);
  const oDau = useRef<HTMLInputElement>(null);

  useEffect(() => {
    oDau.current?.focus();
    const phim = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDong?.();
    };
    document.addEventListener("keydown", phim);
    return () => document.removeEventListener("keydown", phim);
  }, [onDong]);

  const luu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (dangLuu) return;
    const cu = lanDau ? lanDau.matKhauCu : giaTri.cu;
    const sai = kiemMatKhauMoi(cu, giaTri.moi, giaTri.nhap_lai);
    if (sai) return setLoi(sai);
    setLoi(null);
    setDangLuu(true);
    const kq = lanDau
      ? await datMatKhauLanDau(lanDau.phien, giaTri.moi)
      : await doiMatKhauNhanVien(cu, giaTri.moi);
    setDangLuu(false);
    if (kq.ok) return onXong();
    setLoi({ o: kq.loi.includes("hiện tại") ? "cu" : null, loi: kq.loi });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-den/40 p-3"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onDong?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${ma}-tieu-de`}
        className="w-full max-w-[420px] max-h-[calc(100dvh-24px)] overflow-y-auto rounded-[20px] bg-kem p-5 shadow-xl text-den text-left"
      >
        <h2 id={`${ma}-tieu-de`} className="m-0 text-[20px] font-bold">
          {lanDau ? "Lần đầu đăng nhập: hãy đặt mật khẩu riêng" : "Đổi mật khẩu"}
        </h2>
        <p className="m-0 mt-1 text-[14px] text-xam">Ít nhất 8 ký tự, có cả chữ và số.</p>
        <form onSubmit={luu} noValidate className="mt-4 flex flex-col gap-3">
          {(lanDau ? O.slice(1) : O).map((o, i) => {
            const id = `${ma}-${o.khoa}`;
            const loiO = loi?.o === o.khoa ? loi.loi : null;
            return (
              <div key={o.khoa} className="flex flex-col gap-1">
                <label htmlFor={id} className="text-[14px] font-semibold">
                  {o.nhan}
                </label>
                <input
                  id={id}
                  ref={i === 0 ? oDau : undefined}
                  type={hien ? "text" : "password"}
                  autoComplete={o.tuDien}
                  value={giaTri[o.khoa]}
                  aria-invalid={loiO ? true : undefined}
                  aria-describedby={loiO ? `${id}-loi` : undefined}
                  onChange={(e) => {
                    setGiaTri((g) => ({ ...g, [o.khoa]: e.target.value }));
                    setLoi(null);
                  }}
                  className={`h-[48px] rounded-[14px] border-[1.5px] bg-trang px-3.5 text-[16px] outline-none focus:border-den ${
                    loiO ? "border-loi" : "border-vien"
                  }`}
                />
                {loiO && (
                  <p id={`${id}-loi`} role="alert" className="m-0 text-[13px] text-loi">
                    {loiO}
                  </p>
                )}
              </div>
            );
          })}
          <button
            type="button"
            aria-pressed={hien}
            onClick={() => setHien((h) => !h)}
            className="self-start min-h-[44px] text-[14px] text-xam hover:text-den underline cursor-pointer"
          >
            {hien ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          </button>
          {loi && loi.o === null && (
            <p role="alert" className="m-0 rounded-[12px] bg-loi-nen border border-loi-vien p-3 text-[14px] text-loi">
              {loi.loi}
            </p>
          )}
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={dangLuu}
              className="flex-1 min-h-[48px] rounded-full bg-hong text-den text-[16px] font-semibold cursor-pointer disabled:opacity-50"
            >
              {dangLuu ? "Đang lưu…" : "Lưu"}
            </button>
            {onDong && (
              <button
                type="button"
                onClick={onDong}
                className="flex-1 min-h-[48px] rounded-full bg-trang border border-vien text-den text-[16px] font-semibold cursor-pointer"
              >
                Hủy
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
