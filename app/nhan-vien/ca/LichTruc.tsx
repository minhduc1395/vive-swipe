"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { layTokenNhanVien } from "@/lib/nhan-vien/auth";
import {
  TEN_THU,
  congNgay,
  ngayNgan,
  ngayTrongTuan,
  oLich,
  thuHaiCuaTuan,
} from "@/lib/ca/lich-truc";
import type { CaLichTruc, VaiLichTruc } from "@/lib/ca/types";
import { actionLichTuan, actionLuuLichTruc, type LichTuan } from "./actions";

const VAI: Array<{ vai: VaiLichTruc; ten: string }> = [
  { vai: "mo_ca", ten: "Mở ca" },
  { vai: "ket_ca", ten: "Kết ca" },
];

const LOP_NUT_CHINH =
  "min-h-[48px] px-6 rounded-full bg-den text-trang text-[15px] font-semibold cursor-pointer disabled:opacity-50";
const LOP_NUT_PHU =
  "min-h-[44px] px-4 rounded-full bg-trang border border-vien text-den text-[14px] font-semibold cursor-pointer disabled:opacity-50";

/** 1 ô lịch (ngày + vai): người được chọn và ghi chú. */
interface O {
  ids: string[];
  ghiChu: string;
}
type Luoi = Record<string, O>;
const khoa = (ngay: string, vai: VaiLichTruc) => `${ngay}|${vai}`;

function luoiTuLich(thuHai: string, lich: readonly CaLichTruc[]): Luoi {
  const l: Luoi = {};
  for (const ngay of ngayTrongTuan(thuHai)) for (const { vai } of VAI) l[khoa(ngay, vai)] = oLich(lich, ngay, vai);
  return l;
}

function lichTuLuoi(thuHai: string, luoi: Luoi): CaLichTruc[] {
  const kq: CaLichTruc[] = [];
  for (const ngay of ngayTrongTuan(thuHai))
    for (const { vai } of VAI) {
      const o = luoi[khoa(ngay, vai)];
      for (const id of o?.ids ?? [])
        kq.push({ ngay, vai, nhan_vien_id: id, ghi_chu: o.ghiChu.trim() || null });
    }
  return kq;
}

type NhanVienLich = LichTuan["nhanVien"];

/** Tên những người được chọn, cách nhau bằng dấu phẩy ("" nếu không ai). */
function tenNguoi(nhanVien: NhanVienLich, ids: readonly string[]): string {
  return nhanVien
    .filter((nv) => ids.includes(nv.id))
    .map((nv) => nv.ten)
    .join(", ");
}

/** Ô lịch chỉ xem: tên người trực (ghi chú). */
function XemO({ o, nhanVien }: { o: O; nhanVien: NhanVienLich }) {
  return (
    <div className="text-[14px] text-den">
      <span className="font-medium">{tenNguoi(nhanVien, o.ids) || "Không có"}</span>
      {o.ghiChu && <span className="text-xam"> ({o.ghiChu})</span>}
    </div>
  );
}

/**
 * Lịch trực tuần (#206, chỉ quản trị): lưới T2 → CN × Mở ca / Kết ca, chép tuần trước.
 * #207: lịch chỉ để mọi người biết ai trực, không cấp quyền; bỏ ô dán bảng Google Sheet.
 */
export function LichTruc({ homNay, chiXem = false }: { homNay: string; chiXem?: boolean }) {
  const [tuan, setTuan] = useState<LichTuan | null>(null);
  const [luoi, setLuoi] = useState<Luoi>({});
  const [loi, setLoi] = useState<string | null>(null);
  const [bao, setBao] = useState<string | null>(null);
  const [dangGui, setDangGui] = useState(false);
  // Lịch dự kiến tuần sau, hiện ngay dưới tuần này (chỉ xem).
  const [tuanSau, setTuanSau] = useState<LichTuan | null>(null);
  const thuHaiNay = thuHaiCuaTuan(homNay);
  const laTuanNay = tuan?.thuHai === thuHaiNay;

  // Lưới đang có chỗ sửa chưa lưu (của tuần `daSua.current`): lần tải về muộn của cùng tuần
  // không được ghi đè lên (vd effect chạy 2 lần ở dev, mạng chậm).
  const daSua = useRef<string | null>(null);
  const tai = useCallback(async (ngay: string, ghiDe = false) => {
    const kq = await actionLichTuan(await layTokenNhanVien(), ngay);
    if (!kq.ok) return setLoi(kq.loi);
    setLoi(null);
    if (!ghiDe && daSua.current === kq.data.thuHai) return;
    daSua.current = null;
    setTuan(kq.data);
    setLuoi(luoiTuLich(kq.data.thuHai, kq.data.lich));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void tai(homNay);
  }, [tai, homNay]);

  useEffect(() => {
    if (!laTuanNay) return;
    let huy = false;
    void (async () => {
      const kq = await actionLichTuan(await layTokenNhanVien(), congNgay(thuHaiNay, 7));
      if (!huy && kq.ok) setTuanSau(kq.data);
    })();
    return () => {
      huy = true;
    };
  }, [laTuanNay, thuHaiNay, tuan]);

  if (!tuan)
    return loi ? (
      <p role="alert" className="m-0 rounded-[14px] bg-loi-nen border border-loi-vien p-3 text-[14px] text-loi">
        {loi}
      </p>
    ) : (
      <p className="m-0 text-[15px] text-xam">Đang tải lịch…</p>
    );

  const ngay = ngayTrongTuan(tuan.thuHai);
  const doiTuan = (so: number) => {
    setBao(null);
    daSua.current = null;
    void tai(congNgay(tuan.thuHai, so));
  };

  const doiO = (k: string, sua: (o: O) => O) => {
    setBao(null);
    if (tuan) daSua.current = tuan.thuHai;
    setLuoi((l) => ({ ...l, [k]: sua(l[k] ?? { ids: [], ghiChu: "" }) }));
  };

  const chepTuanTruoc = async () => {
    setLoi(null);
    setDangGui(true);
    try {
      const kq = await actionLichTuan(await layTokenNhanVien(), congNgay(tuan.thuHai, -7));
      if (!kq.ok) return setLoi(kq.loi);
      const hopLe = new Set(tuan.nhanVien.map((x) => x.id));
      const chep = kq.data.lich
        .filter((l) => hopLe.has(l.nhan_vien_id))
        .map((l) => ({ ...l, ngay: congNgay(l.ngay, 7) }));
      daSua.current = tuan.thuHai;
      setLuoi(luoiTuLich(tuan.thuHai, chep));
      setBao("Đã chép lịch tuần trước. Bấm Lưu cả tuần để giữ.");
    } finally {
      setDangGui(false);
    }
  };

  const luu = async (dsNgay: string[], lich: CaLichTruc[], cau: string) => {
    setLoi(null);
    setBao(null);
    setDangGui(true);
    try {
      const kq = await actionLuuLichTruc(await layTokenNhanVien(), dsNgay, lich);
      if (!kq.ok) return setLoi(kq.loi);
      await tai(tuan.thuHai, true);
      setBao(cau);
    } finally {
      setDangGui(false);
    }
  };

  /** Hai ô Mở ca / Kết ca của 1 ngày (sửa được nếu là quản trị). */
  const oNgay = (n: string, i: number) =>
    VAI.map(({ vai, ten }) => {
      const k = khoa(n, vai);
      const o = luoi[k] ?? { ids: [], ghiChu: "" };
      return (
        <fieldset
          key={vai}
          aria-label={`${ten} ${TEN_THU[i]} ${ngayNgan(n)}`}
          className="m-0 p-0 border-none min-w-0 flex flex-col gap-2"
        >
          <legend className="p-0 mb-1 text-[14px] font-medium">{ten}</legend>
          {chiXem ? (
            <XemO o={o} nhanVien={tuan.nhanVien} />
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {tuan.nhanVien.map((nv) => {
                  const chon = o.ids.includes(nv.id);
                  return (
                    <button
                      key={nv.id}
                      type="button"
                      aria-pressed={chon}
                      onClick={() =>
                        doiO(k, (cu) => ({
                          ...cu,
                          ids: chon ? cu.ids.filter((x) => x !== nv.id) : [...cu.ids, nv.id],
                        }))
                      }
                      className={`min-h-[44px] px-3 rounded-full text-[14px] font-medium cursor-pointer border ${
                        chon ? "bg-den text-trang border-den" : "bg-trang text-den border-vien"
                      }`}
                    >
                      {nv.ten}
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                maxLength={200}
                value={o.ghiChu}
                onChange={(e) => doiO(k, (cu) => ({ ...cu, ghiChu: e.target.value }))}
                placeholder="Ghi chú"
                aria-label={`Ghi chú ${ten.toLowerCase()} ${TEN_THU[i]}`}
                className="h-[44px] w-full rounded-[12px] border-[1.5px] border-vien bg-trang px-3 text-[16px] text-den outline-none focus:border-den"
              />
            </>
          )}
        </fieldset>
      );
    });

  /** Tóm tắt 1 dòng của ngày đã qua: "Mở: A · Kết: B". */
  const tomTat = (n: string) => {
    const [mo, ket] = VAI.map(({ vai }) => tenNguoi(tuan.nhanVien, luoi[khoa(n, vai)]?.ids ?? []));
    return mo || ket ? `Mở: ${mo || "–"} · Kết: ${ket || "–"}` : "Không có lịch";
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 items-center gap-2 md:flex md:flex-wrap">
        <button type="button" onClick={() => doiTuan(-7)} disabled={dangGui} className={LOP_NUT_PHU}>
          ← Tuần trước
        </button>
        <p className="m-0 col-span-2 order-first px-1 text-[15px] font-semibold md:order-none md:px-2" data-tuan={tuan.thuHai}>
          Tuần {ngayNgan(ngay[0])} – {ngayNgan(ngay[6])}
        </p>
        <button type="button" onClick={() => doiTuan(7)} disabled={dangGui} className={LOP_NUT_PHU}>
          Tuần sau →
        </button>
        {!chiXem && (
          <button type="button" onClick={chepTuanTruoc} disabled={dangGui} className={`${LOP_NUT_PHU} col-span-2`}>
            Chép tuần trước
          </button>
        )}
      </div>

      {tuan.nhanVien.length === 0 && (
        <p className="m-0 text-[14px] text-xam">Chưa có nhân viên nào để xếp lịch.</p>
      )}

      <ul className="m-0 p-0 list-none flex flex-col gap-3">
        {ngay.map((n, i) =>
          n < homNay ? (
            // Ngày đã qua: 1 dòng gọn, bấm để xem chi tiết.
            <li key={n} data-ngay={n} data-da-qua="" className="rounded-[20px] border border-vien">
              <details className="group">
                <summary className="flex min-h-[48px] cursor-pointer list-none items-center gap-3 px-4 [&::-webkit-details-marker]:hidden">
                  <span className="shrink-0 text-[15px] font-semibold">
                    {TEN_THU[i]} <span className="font-normal text-xam">{ngayNgan(n)}</span>
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[14px] text-xam">{tomTat(n)}</span>
                  <span aria-hidden className="shrink-0 text-xam transition-transform group-open:rotate-90">
                    ›
                  </span>
                </summary>
                <div className="grid grid-cols-1 gap-3 px-4 pb-4 md:grid-cols-2">{oNgay(n, i)}</div>
              </details>
            </li>
          ) : (
            <li
              key={n}
              data-ngay={n}
              className={`rounded-[20px] border p-4 grid gap-3 ${chiXem ? "grid-cols-2" : "grid-cols-1"} md:grid-cols-[88px_1fr_1fr] ${
                n === homNay ? "border-den border-[1.5px] bg-kem" : "border-vien"
              }`}
            >
              <div className={`${chiXem ? "col-span-2" : ""} text-[15px] font-semibold md:col-span-1`}>
                {TEN_THU[i]} <span className="font-normal text-xam">{ngayNgan(n)}</span>
              </div>
              {oNgay(n, i)}
            </li>
          ),
        )}
      </ul>

      {loi && (
        <p role="alert" className="m-0 rounded-[14px] bg-loi-nen border border-loi-vien p-3 text-[14px] text-loi">
          {loi}
        </p>
      )}
      {bao && (
        <p role="status" className="m-0 rounded-[14px] bg-oliu-nhat border border-oliu p-3 text-[14px] font-medium">
          {bao}
        </p>
      )}
      {!chiXem && (
        <button
          type="button"
          disabled={dangGui}
          onClick={() => luu(ngay, lichTuLuoi(tuan.thuHai, luoi), "Đã lưu lịch cả tuần.")}
          className={`${LOP_NUT_CHINH} self-start`}
        >
          {dangGui ? "Đang lưu…" : "Lưu cả tuần"}
        </button>
      )}

      {laTuanNay && tuanSau?.thuHai === congNgay(thuHaiNay, 7) && (
        <TuanSau tuan={tuanSau} onXep={chiXem ? undefined : () => doiTuan(7)} />
      )}
    </div>
  );
}

/** Lịch dự kiến tuần sau (chỉ xem), để biết trước ai trực những ngày tới. */
function TuanSau({ tuan, onXep }: { tuan: LichTuan; onXep?: () => void }) {
  const ngay = ngayTrongTuan(tuan.thuHai);
  return (
    <section aria-label="Lịch tuần sau" data-tuan-sau={tuan.thuHai} className="flex flex-col gap-3 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-[17px] font-semibold">
          Tuần sau <span className="font-normal text-xam">{ngayNgan(ngay[0])} – {ngayNgan(ngay[6])}</span>
        </h2>
        {onXep && (
          <button type="button" onClick={onXep} className={LOP_NUT_PHU}>
            Xếp lịch
          </button>
        )}
      </div>
      {tuan.lich.length === 0 ? (
        <p className="m-0 text-[14px] text-xam">Chưa xếp lịch.</p>
      ) : (
        <ul className="m-0 p-0 list-none flex flex-col gap-3">
          {ngay.map((n, i) => (
            <li
              key={n}
              data-ngay-du-kien={n}
              className="rounded-[20px] border border-vien p-4 grid gap-3 grid-cols-1 md:grid-cols-[88px_1fr_1fr]"
            >
              <div className="text-[15px] font-semibold">
                {TEN_THU[i]} <span className="font-normal text-xam">{ngayNgan(n)}</span>
              </div>
              {VAI.map(({ vai, ten }) => (
                <div key={vai} className="min-w-0 flex flex-col gap-1">
                  <p className="m-0 text-[14px] font-medium">{ten}</p>
                  <XemO o={oLich(tuan.lich, n, vai)} nhanVien={tuan.nhanVien} />
                </div>
              ))}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
