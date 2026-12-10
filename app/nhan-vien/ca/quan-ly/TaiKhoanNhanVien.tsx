"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { kiemMatKhauDatLai, layTokenNhanVien } from "@/lib/nhan-vien/auth";
import { LOP_NUT_CHINH, LOP_NUT_PHU, LOP_O_NHAP } from "../lich-su/KhungCa";
import {
  actionDanhSachTaiKhoanNhanVien,
  actionDatLaiMatKhauNhanVien,
  type TaiKhoanNhanVienMuc,
} from "./actions";

const TEN_VAI_TRO: Record<string, string> = {
  quan_tri: "Quản trị",
  kho: "Kho",
  nhan_vien: "Nhân viên",
};

export function TaiKhoanNhanVien({
  onKhongQuyen,
  bao,
}: {
  onKhongQuyen: () => void;
  bao: (cau: string | null, laLoi?: boolean) => void;
}) {
  const ma = useId();
  const [ds, setDs] = useState<TaiKhoanNhanVienMuc[] | null>(null);
  const [dangChon, setDangChon] = useState<TaiKhoanNhanVienMuc | null>(null);
  const [matKhauMoi, setMatKhauMoi] = useState("");
  const [nhapLai, setNhapLai] = useState("");
  const [hien, setHien] = useState(false);
  const [loiHop, setLoiHop] = useState<string | null>(null);
  const [dangLuu, setDangLuu] = useState(false);

  const tai = useCallback(async () => {
    const kq = await actionDanhSachTaiKhoanNhanVien(await layTokenNhanVien());
    if (!kq.ok) {
      if (kq.ma === "khong_quyen") return onKhongQuyen();
      return bao(kq.loi, true);
    }
    setDs(kq.data);
  }, [onKhongQuyen, bao]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void tai();
  }, [tai]);

  const moHop = (nv: TaiKhoanNhanVienMuc) => {
    setDangChon(nv);
    setMatKhauMoi("");
    setNhapLai("");
    setHien(false);
    setLoiHop(null);
  };

  const dongHop = () => {
    if (dangLuu) return;
    setDangChon(null);
    setMatKhauMoi("");
    setNhapLai("");
    setLoiHop(null);
  };

  const xacNhan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dangChon || dangLuu) return;
    const sai = kiemMatKhauDatLai(matKhauMoi, nhapLai);
    if (sai) return setLoiHop(sai.loi);

    setLoiHop(null);
    setDangLuu(true);
    const kq = await actionDatLaiMatKhauNhanVien(await layTokenNhanVien(), {
      nhanVienId: dangChon.id,
      matKhauMoi,
      nhapLai,
    });
    setDangLuu(false);
    if (!kq.ok) {
      if (kq.ma === "khong_quyen") return onKhongQuyen();
      return setLoiHop(kq.loi);
    }
    setDangChon(null);
    setMatKhauMoi("");
    setNhapLai("");
    bao(`Đã đặt lại mật khẩu cho ${kq.data.ten}`);
  };

  if (!ds) {
    return <p className="m-0 text-[14px] text-xam">Đang tải danh sách nhân viên…</p>;
  }

  return (
    <div className="flex flex-col gap-3 min-w-0">
      <p className="m-0 text-[14px] text-xam">
        Đặt mật khẩu tạm cho nhân viên quên mật khẩu rồi nhắn riêng cho họ. Tài khoản của chính bạn đổi ở nút Đổi mật khẩu.
      </p>
      <div className="flex flex-col divide-y divide-vien rounded-[16px] border border-vien bg-trang">
        {ds.map((nv) => (
          <div
            key={nv.id}
            data-tai-khoan={nv.id}
            className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
          >
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-semibold text-den truncate">
                {nv.ten}{" "}
                <span className="text-[12px] font-medium text-xam">
                  · {TEN_VAI_TRO[nv.vai_tro] ?? nv.vai_tro}
                </span>
              </div>
              {nv.email && <div className="text-[13px] text-xam truncate">{nv.email}</div>}
            </div>
            {nv.la_toi ? (
              <span className="text-[13px] text-xam">Tài khoản của bạn</span>
            ) : (
              <button
                type="button"
                onClick={() => moHop(nv)}
                className={LOP_NUT_PHU}
              >
                Đặt lại mật khẩu
              </button>
            )}
          </div>
        ))}
      </div>

      {dangChon && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-den/40 p-3"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) dongHop();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${ma}-td`}
            className="w-full max-w-[420px] rounded-[20px] bg-kem p-5 shadow-xl text-den text-left"
          >
            <h3 id={`${ma}-td`} className="m-0 text-[18px] font-bold">
              Đặt lại mật khẩu · {dangChon.ten}
            </h3>
            <p className="m-0 mt-1 text-[13px] text-xam">
              Ít nhất 8 ký tự, có cả chữ và số.
            </p>
            <form onSubmit={xacNhan} noValidate className="mt-4 flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label htmlFor={`${ma}-moi`} className="text-[14px] font-semibold">
                  Mật khẩu tạm mới
                </label>
                <input
                  id={`${ma}-moi`}
                  type={hien ? "text" : "password"}
                  autoComplete="new-password"
                  value={matKhauMoi}
                  onChange={(e) => {
                    setMatKhauMoi(e.target.value);
                    setLoiHop(null);
                  }}
                  className={LOP_O_NHAP}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor={`${ma}-lap`} className="text-[14px] font-semibold">
                  Nhập lại mật khẩu mới
                </label>
                <input
                  id={`${ma}-lap`}
                  type={hien ? "text" : "password"}
                  autoComplete="new-password"
                  value={nhapLai}
                  onChange={(e) => {
                    setNhapLai(e.target.value);
                    setLoiHop(null);
                  }}
                  className={LOP_O_NHAP}
                />
              </div>
              <button
                type="button"
                aria-pressed={hien}
                onClick={() => setHien((v) => !v)}
                className="self-start min-h-[44px] text-[14px] text-xam hover:text-den underline cursor-pointer"
              >
                {hien ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              </button>
              {loiHop && (
                <p role="alert" className="m-0 rounded-[12px] bg-loi-nen border border-loi-vien p-3 text-[14px] text-loi">
                  {loiHop}
                </p>
              )}
              <div className="flex gap-2 pt-1">
                <button type="submit" disabled={dangLuu} className={`${LOP_NUT_CHINH} flex-1`}>
                  {dangLuu ? "Đang lưu…" : "Xác nhận đặt lại"}
                </button>
                <button type="button" onClick={dongHop} className={`${LOP_NUT_PHU} flex-1`}>
                  Hủy
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
