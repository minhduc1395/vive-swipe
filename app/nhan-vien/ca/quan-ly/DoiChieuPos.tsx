"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { layTokenNhanVien } from "@/lib/nhan-vien/auth";
import { locDoiChieuPos } from "@/lib/ca/quan-ly/pos-tinh";
import { BaoLoi, BaoXong, LOP_NUT_CHINH, LOP_NUT_PHU, LOP_O_NHAP, Quay } from "../lich-su/KhungCa";
import {
  actionDoiChieuPos,
  actionTaiLenTonPos,
  actionXuatExcelDoiChieuPos,
  type DoiChieuPosKq,
} from "./actions";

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

function docFileBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === "string" ? reader.result : "";
      const idx = res.indexOf(",");
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error("Không đọc được file."));
    reader.readAsDataURL(file);
  });
}

function dinhDangLucVn(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour12: false,
  }).format(d);
}

const O = "px-3 py-2 text-right tabular-nums whitespace-nowrap";
const OT = "px-3 py-2 text-left whitespace-nowrap";

export function DoiChieuPosMan({ onKhongQuyen }: { onKhongQuyen: () => void }) {
  const [data, setData] = useState<DoiChieuPosKq | null>(null);
  const [kemThu, setKemThu] = useState(false);
  const [chiLech, setChiLech] = useState(false);
  const [thuongHieu, setThuongHieu] = useState("");
  const [tuKhoa, setTuKhoa] = useState("");
  const [loi, setLoi] = useState<string | null>(null);
  const [bao, setBao] = useState<string | null>(null);
  const [dangTai, setDangTai] = useState(false);
  const [dangTaiLen, setDangTaiLen] = useState(false);
  const [dangXuat, setDangXuat] = useState(false);
  const inputFileRef = useRef<HTMLInputElement | null>(null);

  const tai = useCallback(
    async (kt: boolean) => {
      setDangTai(true);
      try {
        const kq = await actionDoiChieuPos(await layTokenNhanVien(), { kemThu: kt });
        if (!kq.ok) {
          if (kq.ma === "khong_quyen") return onKhongQuyen();
          return setLoi(kq.loi);
        }
        setLoi(null);
        setData(kq.data);
      } finally {
        setDangTai(false);
      }
    },
    [onKhongQuyen],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void tai(false);
  }, [tai]);

  const xuLyTaiFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setDangTaiLen(true);
    setLoi(null);
    setBao(null);
    try {
      const base64 = await docFileBase64(file);
      const kq = await actionTaiLenTonPos(await layTokenNhanVien(), {
        tenFile: file.name,
        base64,
        kemThu,
      });
      if (!kq.ok) {
        if (kq.ma === "khong_quyen") return onKhongQuyen();
        return setLoi(kq.loi);
      }
      setData(kq.data);
      const { soKhop, soKhongKhop, soLoi } = kq.data.tomTat;
      setBao(
        `Đã tải ${file.name}: ${soKhop} mã khớp${soKhongKhop > 0 ? `, ${soKhongKhop} mã chưa khớp` : ""}${soLoi > 0 ? `, ${soLoi} dòng lỗi` : ""}.`,
      );
    } catch (err) {
      setLoi(err instanceof Error ? err.message : "Không đọc được file.");
    } finally {
      setDangTaiLen(false);
    }
  };

  const xuat = async () => {
    setDangXuat(true);
    setLoi(null);
    setBao(null);
    try {
      const kq = await actionXuatExcelDoiChieuPos(await layTokenNhanVien(), {
        kemThu,
        chiLech,
        thuongHieu: thuongHieu || undefined,
        tuKhoa: tuKhoa || undefined,
      });
      if (!kq.ok) {
        if (kq.ma === "khong_quyen") return onKhongQuyen();
        return setLoi(kq.loi);
      }
      taiXuong(kq.data.base64, kq.data.tenFile);
      setBao(`Đã xuất ${kq.data.tenFile} (${kq.data.soDong} dòng).`);
    } finally {
      setDangXuat(false);
    }
  };

  const dongHien = useMemo(
    () => (data ? locDoiChieuPos(data.dong, { chiLech, thuongHieu, tuKhoa }) : []),
    [data, chiLech, thuongHieu, tuKhoa],
  );

  if (!data) return loi ? <BaoLoi loi={loi} /> : <Quay />;

  const soMaLech = data.dong.filter((d) => d.lech !== 0).length;
  const tenNguoi = (id: string | null) => (id ? data.ten[id] ?? "Nhân viên" : "—");

  return (
    <div className="flex flex-col gap-4 min-w-0">
      <div className="flex flex-wrap items-center gap-2 px-1">
        <input
          ref={inputFileRef}
          type="file"
          accept=".csv,.xlsx"
          aria-label="Chọn file tồn POS KiotViet"
          onChange={xuLyTaiFile}
          className="sr-only"
        />
        <button
          type="button"
          onClick={() => inputFileRef.current?.click()}
          disabled={dangTaiLen}
          className={LOP_NUT_CHINH}
        >
          {dangTaiLen ? "Đang đọc file…" : "Tải file tồn POS (CSV / XLSX)"}
        </button>
        <button
          type="button"
          onClick={xuat}
          disabled={dangXuat || (data.dong.length === 0 && data.khongKhop.length === 0)}
          className={LOP_NUT_PHU}
        >
          {dangXuat ? "Đang xuất…" : "Xuất Excel"}
        </button>
        <button
          type="button"
          onClick={() => void tai(kemThu)}
          disabled={dangTai}
          className={LOP_NUT_PHU}
        >
          {dangTai ? "Đang tải…" : "Làm mới"}
        </button>
      </div>

      <BaoLoi loi={loi} />
      <BaoXong bao={bao} />

      <div className="rounded-2xl border border-vien bg-kem/40 px-4 py-3 text-[14px] flex flex-wrap items-center justify-between gap-2">
        {data.lo ? (
          <>
            <div>
              Lô POS gần nhất:{" "}
              <strong>{dinhDangLucVn(data.lo.luc)}</strong> · Người tải:{" "}
              <strong>{tenNguoi(data.lo.nguoi)}</strong>
            </div>
            <div className="flex flex-wrap gap-3 tabular-nums">
              <span>Tổng mã: <strong>{data.dong.length}</strong></span>
              <span className={soMaLech > 0 ? "text-red-700 font-semibold" : "text-emerald-700 font-semibold"}>
                Lệch: {soMaLech}
              </span>
              {data.khongKhop.length > 0 && (
                <span className="text-amber-700 font-semibold">
                  Chưa khớp: {data.khongKhop.length}
                </span>
              )}
            </div>
          </>
        ) : (
          <div className="text-xam">
            Chưa có file tồn POS nào được tải lên. Bấm{" "}
            <strong>Tải file tồn POS (CSV / XLSX)</strong> để đối chiếu với tồn kho app.
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-end gap-3 px-1">
        <label className="min-h-[44px] flex items-center gap-2 text-[14px] cursor-pointer">
          <input
            type="checkbox"
            checked={chiLech}
            onChange={(e) => setChiLech(e.target.checked)}
            className="w-5 h-5"
          />
          Chỉ mã lệch
        </label>
        <label className="flex flex-col gap-1 text-[13px] text-xam">
          Thương hiệu
          <select
            value={thuongHieu}
            onChange={(e) => setThuongHieu(e.target.value)}
            className={LOP_O_NHAP}
          >
            <option value="">Tất cả thương hiệu</option>
            {data.thuongHieu.map((th) => (
              <option key={th} value={th}>
                {th}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[13px] text-xam flex-1 min-w-[200px]">
          Tìm tên / barcode
          <input
            type="search"
            value={tuKhoa}
            onChange={(e) => setTuKhoa(e.target.value)}
            placeholder="Tìm tên sản phẩm hoặc mã vạch…"
            className={LOP_O_NHAP}
          />
        </label>
        <label className="min-h-[44px] flex items-center gap-2 text-[14px] cursor-pointer">
          <input
            type="checkbox"
            checked={kemThu}
            onChange={(e) => {
              const kt = e.target.checked;
              setKemThu(kt);
              void tai(kt);
            }}
            className="w-5 h-5"
          />
          Xem cả dữ liệu thử
        </label>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-vien bg-trang">
        <table className="w-full text-[14px] border-collapse">
          <thead className="bg-kem text-xam text-[12px] uppercase">
            <tr>
              <th className={OT}>Tên</th>
              <th className={OT}>Barcode</th>
              <th className={O}>Tồn POS</th>
              <th className={O}>Hệ số</th>
              <th className={O}>POS quy đổi</th>
              <th className={O}>Quầy</th>
              <th className={O}>Kho</th>
              <th className={O}>Tổng app</th>
              <th className={O}>Lệch</th>
              <th className={OT}>Cập nhật gần nhất</th>
            </tr>
          </thead>
          <tbody>
            {dongHien.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-6 text-center text-xam">
                  Không có dòng nào phù hợp bộ lọc.
                </td>
              </tr>
            ) : (
              dongHien.map((d) => {
                const lechMau =
                  d.lech !== 0 ? "text-red-700 font-bold bg-red-50/70" : "text-xam";
                const lechChu = d.lech > 0 ? `+${d.lech}` : String(d.lech);
                return (
                  <tr key={d.san_pham_id} className="border-t border-vien hover:bg-kem/30">
                    <td className="px-3 py-2 text-left min-w-[200px]">
                      <div className="font-medium text-den">{d.ten}</div>
                      <div className="text-[12px] text-xam">{d.thuong_hieu}</div>
                    </td>
                    <td className={`${OT} font-mono text-[13px]`}>
                      {d.barcode ?? d.ma_hang_pos ?? "—"}
                    </td>
                    <td className={O}>{d.ton_pos}</td>
                    <td className={O}>{d.he_so}</td>
                    <td className={`${O} font-medium`}>{d.ton_pos_quy_doi}</td>
                    <td className={O}>{d.quay}</td>
                    <td className={O}>{d.kho}</td>
                    <td className={`${O} font-semibold`}>{d.tong_app}</td>
                    <td className={`${O} ${lechMau}`} data-lech={d.san_pham_id}>
                      {lechChu}
                    </td>
                    <td className={OT}>
                      {d.chua_dem ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[12px] font-medium bg-amber-100 text-amber-800">
                          Chưa đếm
                        </span>
                      ) : (
                        <span className="text-[13px] text-xam">
                          {dinhDangLucVn(d.cap_nhat_luc)} · {tenNguoi(d.cap_nhat_nguoi)}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {data.khongKhop.length > 0 && (
        <section
          aria-label="Mã POS chưa khớp sản phẩm"
          className="rounded-2xl border border-amber-300 bg-amber-50/50 p-4 flex flex-col gap-2"
        >
          <h2 className="text-[15px] font-semibold text-amber-900">
            Mã POS chưa khớp sản phẩm ({data.khongKhop.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            {data.khongKhop.map((kk, idx) => (
              <span
                key={`${kk.ma_hang}-${idx}`}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-trang border border-amber-300 text-[13px]"
              >
                <span className="font-mono font-medium">{kk.ma_hang}</span>
                <span className="text-xam">· tồn {kk.ton}</span>
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
