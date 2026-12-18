"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { layTokenNhanVien } from "@/lib/nhan-vien/auth";
import { chuanHoaTimKiem } from "@/lib/dinh-dang";
import { donViDem, timSanPhamNhap, type CheDoNhap } from "@/lib/ca/nhap-hang";
import { CAU_CHI_NGUOI_TRONG_CA } from "@/lib/ca/quyen";
import {
  daDemTrongNgay,
  demCuaNguoiKhacTrongCa,
  lanDemTaiNoi,
  tonCua,
  type TonHangSp,
} from "@/lib/ca/ton-hang";
import { useSanPhamCa } from "./san-pham-ca";
import { AnhSp, NhapHang } from "./NhapHang";
import { DemTonRieng, XemDem, gioNgay } from "./DemTon";
import { actionTonHang, type TonHangCa } from "./actions";


export type ViecTon = "dem-quay" | "kiem-kho" | "ra-ke" | "nhan" | "loi";

/**
 * Việc đang tạm khoá (BOD 12/12): "Nhận hàng" vẫn hiện nút nhưng không bấm được, chờ hoàn thiện.
 * Mở lại: bỏ "nhan" khỏi danh sách này.
 */
export const VIEC_TAM_KHOA: readonly ViecTon[] = ["nhan"];

const VIEC: Array<{ viec: ViecTon; ten: string }> = [
  { viec: "dem-quay", ten: "Đếm quầy" },
  { viec: "kiem-kho", ten: "Kiểm kê kho" },
  { viec: "ra-ke", ten: "Lấy ra kệ" },
  { viec: "nhan", ten: "Nhận hàng" },
  { viec: "loi", ten: "Hàng lỗi" },
];

const CHE_DO_VIEC: Partial<Record<ViecTon, CheDoNhap>> = {
  "ra-ke": { bang: "ca_xuat_nhap_kho", noi: "ra_ke" },
  nhan: { bang: "ca_xuat_nhap_kho", noi: "nhap_kho" },
  loi: { bang: "ca_hang_loi", noi: "hong_tai_quay" },
};

/** Tải tồn hàng (#207). Dùng ở màn Tồn hàng và ở phiếu ca (Đếm quầy gắn phiếu). */
export function useTonHang(kemThu = false) {
  const [data, setData] = useState<TonHangCa | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const tai = useCallback(async () => {
    const kq = await actionTonHang(await layTokenNhanVien(), kemThu);
    if (kq.ok) {
      setData(kq.data);
      setLoi(null);
    } else setLoi(kq.loi);
  }, [kemThu]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void tai();
  }, [tai]);
  const ton = useMemo(
    () => new Map<string, TonHangSp>((data?.ton ?? []).map((t) => [t.san_pham_id, t])),
    [data],
  );
  return { data, ton, loi, tai };
}

function OSoTon({ nhan, so, o }: { nhan: string; so: number; o: string }) {
  return (
    <div className="flex flex-col items-center rounded-[12px] bg-kem px-2 py-1.5 min-w-[64px]">
      <span className="text-[12px] text-xam">{nhan}</span>
      <span
        data-o={o}
        className={`text-[18px] font-bold tabular-nums ${so < 0 ? "text-loi" : "text-den"}`}
      >
        {so}
      </span>
    </div>
  );
}

interface Props {
  toi: { id: string; vaiTro: string };
  idThu?: string[];
  /** Mở thẳng 1 việc (từ lối tắt Hôm nay). */
  viecDau?: ViecTon | null;
}

/**
 * Màn "Tồn hàng" (#207, BOD 09/12): kho chung mọi staff xem; chỉ người đang trong ca (và quản
 * trị) đếm / lấy ra kệ / nhận hàng / báo hàng lỗi. Quầy theo đếm ca, Kho theo kiểm kê.
 */
export function TonHang({ toi, idThu, viecDau }: Props) {
  const { sanPham: SAN_PHAM, spTheoId: SP_THEO_ID } = useSanPhamCa();
  const laQuanTri = toi.vaiTro === "quan_tri";
  const [kemThu, setKemThu] = useState(false);
  const { data, ton, loi, tai } = useTonHang(kemThu);
  // Link cũ `?m=nhan` không mở được việc đang tạm khoá
  const [viec, setViec] = useState<ViecTon | null>(
    viecDau && !VIEC_TAM_KHOA.includes(viecDau) ? viecDau : null,
  );
  const [q, setQ] = useState("");
  const [nhan, setNhan] = useState("");
  const [chuaDemHomNay, setChuaDemHomNay] = useState(false);

  const dsNhan = useMemo(
    () =>
      [...new Set((data?.ton ?? []).map((t) => SP_THEO_ID.get(t.san_pham_id)?.thuong_hieu ?? "Khác"))].sort(
        (a, b) => a.localeCompare(b, "vi"),
      ),
    [data, SP_THEO_ID],
  );

  const dong = useMemo(() => {
    if (!data) return [];
    const chuoi = chuanHoaTimKiem(q).trim();
    let ds: TonHangSp[] = data.ton;
    // Ô tìm: lọc bảng + thêm mã khác chưa có dòng nào (0 · Chưa đếm)
    if (chuoi.length >= 2) {
      const khop = new Set(timSanPhamNhap(SAN_PHAM, q).map((sp) => sp.id));
      ds = ds.filter((t) => {
        const sp = SP_THEO_ID.get(t.san_pham_id);
        const noi = chuanHoaTimKiem(
          [sp?.thuong_hieu ?? "", sp?.ten_hien_thi ?? "", sp?.barcode ?? "", t.san_pham_id].join(" "),
        );
        return khop.has(t.san_pham_id) || chuoi.split(/\s+/).every((tu) => noi.includes(tu));
      });
      for (const id of khop) if (!ton.has(id)) ds = [...ds, tonCua(ton, id)];
    }
    if (nhan) ds = ds.filter((t) => (SP_THEO_ID.get(t.san_pham_id)?.thuong_hieu ?? "Khác") === nhan);
    if (chuaDemHomNay) ds = ds.filter((t) => !daDemTrongNgay(t, data.ngay));
    const ten = (t: TonHangSp) => SP_THEO_ID.get(t.san_pham_id);
    return [...ds].sort(
      (a, b) =>
        (ten(a)?.thuong_hieu ?? "").localeCompare(ten(b)?.thuong_hieu ?? "", "vi") ||
        (ten(a)?.ten_hien_thi ?? a.san_pham_id).localeCompare(ten(b)?.ten_hien_thi ?? b.san_pham_id, "vi"),
    );
  }, [data, ton, q, nhan, chuaDemHomNay, SAN_PHAM, SP_THEO_ID]);

  if (!data)
    return loi ? (
      <p role="alert" className="m-0 rounded-[14px] bg-loi-nen border border-loi-vien p-3 text-[14px] text-loi">
        {loi}
      </p>
    ) : (
      <p className="m-0 text-[15px] text-xam">Đang tải tồn hàng…</p>
    );

  const duocSua = data.quyen.duoc;
  const tenTrongCa = data.dangTrongCa.id
    ? (data.tenNguoi[data.dangTrongCa.id] ?? "Nhân viên")
    : data.dangTrongCa.daKetCa
      ? "Không có (đã kết ca)"
      : "Không có";
  const cheDo = viec ? CHE_DO_VIEC[viec] : undefined;

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-[20px] bg-kem border border-vien p-4 flex flex-col gap-1 text-[15px]">
        <p className="m-0" data-dang-trong-ca>
          <span className="font-semibold">Đang trong ca:</span> <span className="font-medium">{tenTrongCa}</span>
        </p>
        {!duocSua && (
          <p className="m-0 text-[14px] text-xam" data-chi-doc>
            {CAU_CHI_NGUOI_TRONG_CA}.
          </p>
        )}
      </section>

      {duocSua && (
        <div role="group" aria-label="Việc tồn hàng" className="grid grid-cols-2 gap-2 md:flex md:flex-wrap">
          {VIEC.map((v) => {
            const khoa = VIEC_TAM_KHOA.includes(v.viec);
            return (
              <button
                key={v.viec}
                type="button"
                aria-pressed={viec === v.viec}
                disabled={khoa}
                title={khoa ? "Tạm khoá, sẽ mở sau" : undefined}
                data-tam-khoa={khoa || undefined}
                onClick={() => setViec((c) => (c === v.viec ? null : v.viec))}
                className={`min-h-[48px] px-3 md:px-5 rounded-full text-[15px] font-semibold border inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  khoa
                    ? "bg-trang border-vien text-xam cursor-not-allowed"
                    : viec === v.viec
                      ? "bg-hong border-hong text-den cursor-pointer"
                      : "bg-trang border-vien text-den cursor-pointer"
                }`}
              >
                {v.ten}
                {khoa && <span className="text-[12px] font-medium">sắp có</span>}
              </button>
            );
          })}
        </div>
      )}

      {!duocSua && (
        <div role="group" aria-label="Việc tồn hàng" className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={viec === "dem-quay"}
            onClick={() => setViec((c) => (c === "dem-quay" ? null : "dem-quay"))}
            data-nut-xem-dem
            className={`min-h-[48px] px-5 rounded-full text-[15px] font-semibold cursor-pointer border ${
              viec === "dem-quay" ? "bg-hong border-hong text-den" : "bg-trang border-vien text-den"
            }`}
          >
            Xem đếm quầy
          </button>
        </div>
      )}

      {!duocSua && viec === "dem-quay" && (
        <section
          aria-label="Xem đếm quầy"
          className="rounded-[20px] border border-vien p-3 md:p-4 flex flex-col gap-3"
        >
          <h2 className="m-0 text-[18px] font-semibold">Xem đếm quầy</h2>
          <XemDem noi="quay" ton={ton} ngay={data.ngay} tenNguoi={data.tenNguoi} />
        </section>
      )}

      {duocSua && viec && (
        <section
          aria-label={VIEC.find((v) => v.viec === viec)?.ten}
          className="rounded-[20px] border border-vien p-3 md:p-4 flex flex-col gap-3"
        >
          <h2 className="m-0 text-[18px] font-semibold">{VIEC.find((v) => v.viec === viec)?.ten}</h2>
          {viec === "dem-quay" || viec === "kiem-kho" ? (
            <DemTonRieng
              key={viec}
              toiId={toi.id}
              ngay={data.ngay}
              noi={viec === "dem-quay" ? "quay" : "kho"}
              ton={ton}
              chiXem={
                viec === "dem-quay"
                  ? (id) =>
                      demCuaNguoiKhacTrongCa(
                        lanDemTaiNoi(tonCua(ton, id), "quay"),
                        toi.id,
                        data.batDauCa,
                        laQuanTri,
                      )
                  : undefined
              }
              tenNguoi={data.tenNguoi}
              onDaLuu={tai}
            />
          ) : (
            cheDo && (
              <NhapHang key={viec} cheDo={cheDo} toi={toi} idThu={idThu} ton={ton} onDaLuu={() => void tai()} />
            )
          )}
        </section>
      )}

      <section aria-label="Bảng tồn hàng" className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-end">
          <label className="flex flex-col gap-1 text-[14px] font-medium md:flex-1 md:min-w-[240px]">
            Tìm mã
            <input
              type="search"
              autoComplete="off"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tên, nhãn hoặc barcode"
              className="h-[48px] w-full rounded-[12px] border-[1.5px] border-vien bg-trang px-3 text-[16px] font-normal outline-none focus:border-den"
            />
          </label>
          <label className="flex flex-col gap-1 text-[14px] font-medium">
            Lọc theo nhãn
            <select
              value={nhan}
              onChange={(e) => setNhan(e.target.value)}
              className="h-[48px] rounded-[12px] border-[1.5px] border-vien bg-trang px-3 text-[16px] font-normal outline-none focus:border-den"
            >
              <option value="">Mọi nhãn</option>
              {dsNhan.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 min-h-[48px] text-[14px] cursor-pointer">
            <input
              type="checkbox"
              checked={chuaDemHomNay}
              onChange={(e) => setChuaDemHomNay(e.target.checked)}
              className="w-5 h-5 accent-den"
            />
            Chỉ mã chưa đếm hôm nay
          </label>
          {laQuanTri && (data.coDuLieuThu || kemThu) && (
            <label className="flex items-center gap-2 min-h-[48px] text-[14px] cursor-pointer">
              <input
                type="checkbox"
                checked={kemThu}
                onChange={(e) => setKemThu(e.target.checked)}
                className="w-5 h-5 accent-den"
              />
              Tính cả dữ liệu thử
            </label>
          )}
        </div>

        {dong.length === 0 ? (
          <p className="m-0 text-[14px] text-xam">
            {data.ton.length === 0 ? "Chưa có mã nào được đếm hay nhập." : "Không có mã khớp bộ lọc."}
          </p>
        ) : (
          <ul aria-label="Tồn từng mã" className="m-0 p-0 list-none flex flex-col gap-2">
            {dong.map((t) => {
              const sp = SP_THEO_ID.get(t.san_pham_id);
              const ten = sp?.ten_hien_thi ?? t.san_pham_id;
              return (
                <li
                  key={t.san_pham_id}
                  aria-label={ten}
                  data-sp={t.san_pham_id}
                  className="grid grid-cols-[44px_1fr] md:grid-cols-[44px_1fr_auto] items-center gap-x-3 gap-y-2 rounded-[14px] bg-trang border border-vien p-3"
                >
                  <AnhSp sp={sp} co={44} />
                  <div className="min-w-0 text-[14px] leading-snug">
                    <div className="text-[15px] font-medium">{ten}</div>
                    <div className="text-xam">
                      {sp?.thuong_hieu ?? "—"} · {sp ? donViDem(sp) : "sp"}
                    </div>
                    <div className="text-[13px] text-xam">
                      {t.capNhat
                        ? `Cập nhật ${gioNgay(t.capNhat.luc)} · ${data.tenNguoi[t.capNhat.nguoi] ?? "Nhân viên"}`
                        : "Chưa có dòng nào"}
                      {t.chuaDem && (
                        <span className="ml-2 inline-flex items-center h-[22px] px-2 rounded-full bg-vang-nhat border border-soi text-den text-[12px] font-semibold">
                          Chưa đếm
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="col-span-2 md:col-span-1 flex gap-2">
                    <OSoTon nhan="Quầy" so={t.quay} o="quay" />
                    <OSoTon nhan="Kho" so={t.kho} o="kho" />
                    <OSoTon nhan="Tổng" so={t.tong} o="tong" />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
