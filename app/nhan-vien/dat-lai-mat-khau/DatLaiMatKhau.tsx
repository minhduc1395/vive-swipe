"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { datLaiMatKhau, kiemMatKhauDatLai, nhanPhienDatLai } from "@/lib/nhan-vien/auth";
import { FormQuenMatKhau } from "../DangNhapNhanVien";

type TrangThai = "dang_kiem" | "hop_le" | "het_han" | "xong";

const LOP_O =
  "h-[48px] rounded-[14px] border-[1.5px] bg-trang px-3.5 text-[16px] text-den outline-none focus:border-den";

/** #208: trang mở từ link "Quên mật khẩu" trong email. Đặt mật khẩu mới rồi về app Ca. */
export function DatLaiMatKhau() {
  const router = useRouter();
  const [trangThai, setTrangThai] = useState<TrangThai>("dang_kiem");
  const [moi, setMoi] = useState("");
  const [nhapLai, setNhapLai] = useState("");
  const [hien, setHien] = useState(false);
  const [loi, setLoi] = useState<{ o: "moi" | "nhap_lai" | null; loi: string } | null>(null);
  const [dangLuu, setDangLuu] = useState(false);

  useEffect(() => {
    let huy = false;
    const { hash, search, pathname } = window.location;
    (async () => {
      const ok = await nhanPhienDatLai(hash, search);
      if (huy) return;
      // Xoá token khỏi thanh địa chỉ và lịch sử trình duyệt
      window.history.replaceState(null, "", pathname);
      setTrangThai(ok ? "hop_le" : "het_han");
    })();
    return () => {
      huy = true;
    };
  }, []);

  const luu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (dangLuu) return;
    const sai = kiemMatKhauDatLai(moi, nhapLai);
    if (sai) return setLoi(sai);
    setLoi(null);
    setDangLuu(true);
    const kq = await datLaiMatKhau(moi);
    setDangLuu(false);
    if (!kq.ok) return setLoi({ o: null, loi: kq.loi });
    setTrangThai("xong");
    router.replace("/nhan-vien/ca");
  };

  const o = (khoa: "moi" | "nhap_lai", nhan: string, giaTri: string, dat: (c: string) => void) => {
    const loiO = loi?.o === khoa ? loi.loi : null;
    return (
      <div className="flex flex-col gap-1">
        <label htmlFor={`dat-lai-${khoa}`} className="text-[14px] font-semibold">
          {nhan}
        </label>
        <input
          id={`dat-lai-${khoa}`}
          type={hien ? "text" : "password"}
          autoComplete="new-password"
          value={giaTri}
          aria-invalid={loiO ? true : undefined}
          aria-describedby={loiO ? `dat-lai-${khoa}-loi` : undefined}
          onChange={(e) => {
            dat(e.target.value);
            setLoi(null);
          }}
          className={`${LOP_O} ${loiO ? "border-loi" : "border-vien"}`}
        />
        {loiO && (
          <p id={`dat-lai-${khoa}-loi`} role="alert" className="m-0 text-[13px] text-loi">
            {loiO}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="w-full max-w-[420px] mx-auto my-8 rounded-[24px] bg-kem p-6 text-den flex flex-col gap-3">
      <h1 className="m-0 text-[22px] font-bold">Đặt lại mật khẩu</h1>

      {trangThai === "dang_kiem" && <p className="m-0 text-[15px] text-xam">Đang kiểm tra link…</p>}

      {trangThai === "het_han" && (
        <>
          <p role="alert" className="m-0 rounded-[14px] bg-loi-nen border border-loi-vien p-3 text-[15px] text-loi">
            Link đã hết hạn hoặc không đúng. Nhập email để nhận link mới.
          </p>
          <FormQuenMatKhau />
          <a
            href="/nhan-vien/ca"
            className="self-center min-h-[44px] px-3 inline-flex items-center text-[14px] text-xam hover:text-den underline"
          >
            ← Về trang đăng nhập
          </a>
        </>
      )}

      {trangThai === "hop_le" && (
        <form onSubmit={luu} noValidate className="flex flex-col gap-3">
          <p className="m-0 text-[14px] text-xam">Ít nhất 8 ký tự, có cả chữ và số.</p>
          {o("moi", "Mật khẩu mới", moi, setMoi)}
          {o("nhap_lai", "Nhập lại mật khẩu mới", nhapLai, setNhapLai)}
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
          <button
            type="submit"
            disabled={dangLuu}
            className="min-h-[50px] rounded-full bg-den text-trang text-[16px] font-semibold cursor-pointer disabled:opacity-50"
          >
            {dangLuu ? "Đang lưu…" : "Lưu mật khẩu mới"}
          </button>
        </form>
      )}

      {trangThai === "xong" && (
        <p role="status" className="m-0 rounded-[14px] bg-oliu-nhat p-3 text-[15px] font-medium">
          Đã đặt mật khẩu mới. Đang vào app…
        </p>
      )}
    </div>
  );
}
