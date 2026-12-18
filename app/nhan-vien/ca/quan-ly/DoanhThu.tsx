"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { layTokenNhanVien } from "@/lib/nhan-vien/auth";
import { dinhDangTienGio } from "@/lib/dinh-dang";
import { linkAnhDrive } from "@/lib/ca/anh";
import { ngayNgan } from "@/lib/ca/lich-truc";
import { TEN_TRANG_THAI_DOANH_THU, type TongDoanhThu } from "@/lib/ca/quan-ly/tinh";
import { ChipThu } from "../HomNay";
import { BaoLoi, BaoXong, LOP_NUT_CHINH, LOP_NUT_PHU, LOP_O_NHAP, Quay } from "../lich-su/KhungCa";
import { actionDoanhThu, actionXuatExcelDoanhThu, type DoanhThu, type LocDoanhThu } from "./actions";

function taiXuong(base64: string, tenFile: string): void {
  const nhiPhan = atob(base64);
  const bytes = new Uint8Array(nhiPhan.length);
  for (let i = 0; i < nhiPhan.length; i++) bytes[i] = nhiPhan.charCodeAt(i);
  const url = URL.createObjectURL(
    new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = tenFile;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const tien = (x: number) => dinhDangTienGio(x);
const O = "px-3 py-2 text-right tabular-nums whitespace-nowrap";
const OT = "px-3 py-2 text-left whitespace-nowrap";

function OTong({ t, nhan, cuoiNgay }: { t: TongDoanhThu; nhan: string; cuoiNgay?: number }) {
  return (
    <>
      <td className={`${OT} font-semibold`} colSpan={4}>
        {nhan} · {t.soPhieu} phiếu
      </td>
      <td className={O}>{tien(t.tienMatPos)}</td>
      <td className={O}>{tien(t.the)}</td>
      <td className={O}>{tien(t.chuyenKhoan)}</td>
      <td className={O}>{tien(t.viKhac)}</td>
      <td className={O}>{tien(t.hoanTien)}</td>
      <td className={`${O} font-bold`}>{tien(t.tongDoanhThu)}</td>
      <td className={O}>{cuoiNgay === undefined ? "" : tien(cuoiNgay)}</td>
      <td className={OT} colSpan={2} />
    </>
  );
}

export function DoanhThuMan({ onKhongQuyen }: { onKhongQuyen: () => void }) {
  const [loc, setLoc] = useState<LocDoanhThu>({});
  const [dt, setDt] = useState<DoanhThu | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [bao, setBao] = useState<string | null>(null);
  const [dangTai, setDangTai] = useState(false);
  const [dangXuat, setDangXuat] = useState(false);

  const tai = useCallback(
    async (l: LocDoanhThu) => {
      setDangTai(true);
      try {
        const kq = await actionDoanhThu(await layTokenNhanVien(), l);
        if (!kq.ok) {
          if (kq.ma === "khong_quyen") return onKhongQuyen();
          return setLoi(kq.loi);
        }
        setLoi(null);
        setDt(kq.data);
        setLoc({ tu: kq.data.tu, den: kq.data.den, kemThu: kq.data.kemThu });
      } finally {
        setDangTai(false);
      }
    },
    [onKhongQuyen],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void tai({});
  }, [tai]);

  const xuat = async () => {
    setDangXuat(true);
    setBao(null);
    try {
      const kq = await actionXuatExcelDoanhThu(await layTokenNhanVien(), loc);
      if (!kq.ok) return setLoi(kq.loi);
      taiXuong(kq.data.base64, kq.data.tenFile);
      setBao(`Đã xuất ${kq.data.tenFile} (${kq.data.soPhieu} phiếu).`);
    } finally {
      setDangXuat(false);
    }
  };

  if (!dt) return loi ? <BaoLoi loi={loi} /> : <Quay />;
  const ten = (id: string | null) => (id ? dt.ten[id] ?? "Nhân viên" : "—");
  const ngayCo = dt.theoNgay.map((n) => n.ngay);

  return (
    <div className="flex flex-col gap-4 min-w-0">
      <form
        aria-label="Chọn khoảng ngày"
        onSubmit={(e) => {
          e.preventDefault();
          void tai(loc);
        }}
        className="grid grid-cols-2 items-end gap-2 px-1 md:flex md:flex-wrap"
      >
        <label className="min-w-0 flex flex-col gap-1 text-[13px] text-xam">
          Từ ngày
          <input
            type="date"
            value={loc.tu ?? ""}
            onChange={(e) => setLoc((l) => ({ ...l, tu: e.target.value }))}
            className={`${LOP_O_NHAP} w-full min-w-0 md:w-auto`}
          />
        </label>
        <label className="min-w-0 flex flex-col gap-1 text-[13px] text-xam">
          Đến ngày
          <input
            type="date"
            value={loc.den ?? ""}
            onChange={(e) => setLoc((l) => ({ ...l, den: e.target.value }))}
            className={`${LOP_O_NHAP} w-full min-w-0 md:w-auto`}
          />
        </label>
        <label className="col-span-2 min-h-[44px] flex items-center gap-2 text-[14px] cursor-pointer">
          <input
            type="checkbox"
            checked={loc.kemThu === true}
            onChange={(e) => {
              const l = { ...loc, kemThu: e.target.checked };
              setLoc(l);
              void tai(l);
            }}
            className="w-5 h-5"
          />
          Xem cả dữ liệu thử
        </label>
        <button type="submit" disabled={dangTai} className={LOP_NUT_PHU}>
          {dangTai ? "Đang tải…" : "Xem"}
        </button>
        <button type="button" onClick={xuat} disabled={dangXuat} className={LOP_NUT_CHINH}>
          {dangXuat ? "Đang xuất…" : "Xuất Excel"}
        </button>
      </form>
      <BaoLoi loi={loi} />
      <BaoXong bao={bao} />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 px-1" data-tong-khoang>
        <div className="rounded-[14px] bg-kem p-3">
          <p className="m-0 text-[13px] text-xam">Tổng doanh thu</p>
          <p className="m-0 text-[20px] font-bold" data-tong-doanh-thu>
            {tien(dt.tong.tongDoanhThu)}
          </p>
        </div>
        <div className="rounded-[14px] bg-kem p-3">
          <p className="m-0 text-[13px] text-xam">Số phiếu</p>
          <p className="m-0 text-[20px] font-bold">{dt.tong.soPhieu}</p>
        </div>
        <div className="rounded-[14px] bg-kem p-3">
          <p className="m-0 text-[13px] text-xam">Tiền mặt POS</p>
          <p className="m-0 text-[20px] font-bold">{tien(dt.tong.tienMatPos)}</p>
        </div>
        <div className="rounded-[14px] bg-kem p-3">
          <p className="m-0 text-[13px] text-xam">Thẻ + CK + Ví</p>
          <p className="m-0 text-[20px] font-bold">
            {tien(dt.tong.the + dt.tong.chuyenKhoan + dt.tong.viKhac)}
          </p>
        </div>
      </div>

      {dt.dong.length === 0 ? (
        <p className="m-0 px-1 text-[15px] text-xam">Chưa có phiếu Giao ca / Kết ca trong khoảng này.</p>
      ) : (
        <div className="w-full overflow-x-auto rounded-[14px] border border-vien" data-bang-doanh-thu>
          <table className="min-w-[1400px] w-full border-collapse text-[14px]">
            <thead className="bg-be">
              <tr>
                {[
                  "Ngày",
                  "Loại",
                  "Người bàn giao",
                  "Người nhận",
                  "Tiền mặt POS",
                  "Thẻ",
                  "Chuyển khoản",
                  "Ví/khác",
                  "Hoàn tiền",
                  "Tổng doanh thu",
                  "Tổng tiền mặt hiện có",
                  "Hoá đơn đỏ cần xuất",
                  "Trạng thái",
                ].map((c, i) => (
                  <th key={c} scope="col" className={`${i < 4 || i > 10 ? OT : O} font-semibold`}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ngayCo.map((n) => {
                const tongNgay = dt.theoNgay.find((x) => x.ngay === n)!;
                return (
                  <Fragment key={n}>
                    {dt.dong
                      .filter((d) => d.ngay === n)
                      .map((d) => (
                        <tr key={d.phieuId} className="border-t border-vien align-top">
                          <td className={OT}>{ngayNgan(d.ngay)}</td>
                          <td className={OT}>{d.loai === "ket_ca" ? "Kết ca" : "Giao ca"}</td>
                          <td className={OT}>
                            {ten(d.nguoiBanGiao)} {d.laThu && <ChipThu />}
                          </td>
                          <td className={OT}>{d.loai === "giao_ca" ? ten(d.nguoiNhan) : "—"}</td>
                          <td className={O}>{tien(d.tienMatPos)}</td>
                          <td className={O}>{tien(d.the)}</td>
                          <td className={O}>{tien(d.chuyenKhoan)}</td>
                          <td className={O}>{tien(d.viKhac)}</td>
                          <td className={O}>{tien(d.hoanTien)}</td>
                          <td className={`${O} font-semibold`}>{tien(d.tongDoanhThu)}</td>
                          <td className={O}>{tien(d.tienMatHienCo)}</td>
                          <td className="px-3 py-2 min-w-[160px] break-words">{d.hoaDonDo || "—"}</td>
                          <td className="px-3 py-2 min-w-[160px]">
                            <span className={d.trangThai === "lech" ? "font-semibold text-loi" : ""}>
                              {TEN_TRANG_THAI_DOANH_THU[d.trangThai]}
                            </span>
                            {d.ghiChuLech && <span className="block text-[13px] text-xam">{d.ghiChuLech}</span>}
                            {d.anh.map((a, i) => {
                              const l = linkAnhDrive(a);
                              return l ? (
                                <a key={a} href={l} target="_blank" rel="noreferrer" className="mr-2 underline text-[13px]">
                                  Ảnh {i + 1}
                                </a>
                              ) : null;
                            })}
                          </td>
                        </tr>
                      ))}
                    <tr className="border-t border-vien bg-kem" data-tong-ngay={n}>
                      <OTong t={tongNgay} nhan={`Cộng ${ngayNgan(n)}`} cuoiNgay={tongNgay.tienMatCuoiNgay} />
                    </tr>
                  </Fragment>
                );
              })}
              <tr className="border-t-[1.5px] border-den bg-be">
                <OTong t={dt.tong} nhan="Tổng khoảng" />
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
