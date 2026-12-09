"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { layTokenNhanVien } from "@/lib/nhan-vien/auth";
import {
  TEN_THU,
  congNgay,
  docBangLichDan,
  lichTuBangDan,
  ngayNgan,
  ngayTrongTuan,
  oLich,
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

/** Lịch trực tuần (#206, chỉ quản trị): lưới T2 → CN × Mở ca / Kết ca, chép tuần trước, dán bảng. */
export function LichTruc({ homNay }: { homNay: string }) {
  const [tuan, setTuan] = useState<LichTuan | null>(null);
  const [luoi, setLuoi] = useState<Luoi>({});
  const [loi, setLoi] = useState<string | null>(null);
  const [bao, setBao] = useState<string | null>(null);
  const [dangGui, setDangGui] = useState(false);
  const [dan, setDan] = useState("");

  const tai = useCallback(async (ngay: string) => {
    const kq = await actionLichTuan(await layTokenNhanVien(), ngay);
    if (!kq.ok) return setLoi(kq.loi);
    setLoi(null);
    setTuan(kq.data);
    setLuoi(luoiTuLich(kq.data.thuHai, kq.data.lich));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void tai(homNay);
  }, [tai, homNay]);

  const xemTruoc = useMemo(
    () => (tuan && dan.trim() ? docBangLichDan(dan, tuan.nhanVien, Number(homNay.slice(0, 4))) : null),
    [dan, tuan, homNay],
  );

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
    void tai(congNgay(tuan.thuHai, so));
  };

  const doiO = (k: string, sua: (o: O) => O) => {
    setBao(null);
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
      await tai(tuan.thuHai);
      setBao(cau);
      return true;
    } finally {
      setDangGui(false);
    }
  };

  const luuDan = async () => {
    if (!xemTruoc || xemTruoc.dong.length === 0) return;
    const ok = await luu(
      xemTruoc.dong.map((d) => d.ngay),
      lichTuBangDan(xemTruoc.dong),
      `Đã lưu ${xemTruoc.dong.length} ngày từ bảng dán.`,
    );
    if (ok) setDan("");
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => doiTuan(-7)} disabled={dangGui} className={LOP_NUT_PHU}>
          ← Tuần trước
        </button>
        <p className="m-0 px-2 text-[15px] font-semibold" data-tuan={tuan.thuHai}>
          Tuần {ngayNgan(ngay[0])} – {ngayNgan(ngay[6])}
        </p>
        <button type="button" onClick={() => doiTuan(7)} disabled={dangGui} className={LOP_NUT_PHU}>
          Tuần sau →
        </button>
        <button type="button" onClick={chepTuanTruoc} disabled={dangGui} className={LOP_NUT_PHU}>
          Chép tuần trước
        </button>
      </div>

      {tuan.nhanVien.length === 0 && (
        <p className="m-0 text-[14px] text-xam">Chưa có nhân viên nào để xếp lịch.</p>
      )}

      <ul className="m-0 p-0 list-none flex flex-col gap-3">
        {ngay.map((n, i) => (
          <li
            key={n}
            data-ngay={n}
            className={`rounded-[20px] border p-4 grid gap-3 grid-cols-1 md:grid-cols-[88px_1fr_1fr] ${
              n === homNay ? "border-den border-[1.5px] bg-kem" : "border-vien"
            }`}
          >
            <div className="text-[15px] font-semibold">
              {TEN_THU[i]} <span className="font-normal text-xam">{ngayNgan(n)}</span>
            </div>
            {VAI.map(({ vai, ten }) => {
              const k = khoa(n, vai);
              const o = luoi[k] ?? { ids: [], ghiChu: "" };
              return (
                <fieldset
                  key={vai}
                  aria-label={`${ten} ${TEN_THU[i]} ${ngayNgan(n)}`}
                  className="m-0 p-0 border-none min-w-0 flex flex-col gap-2"
                >
                  <legend className="p-0 mb-1 text-[14px] font-medium">{ten}</legend>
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
                </fieldset>
              );
            })}
          </li>
        ))}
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
      <button
        type="button"
        disabled={dangGui}
        onClick={() => luu(ngay, lichTuLuoi(tuan.thuHai, luoi), "Đã lưu lịch cả tuần.")}
        className={`${LOP_NUT_CHINH} self-start`}
      >
        {dangGui ? "Đang lưu…" : "Lưu cả tuần"}
      </button>

      <section aria-label="Dán bảng lịch" className="rounded-[20px] border border-vien p-4 flex flex-col gap-3">
        <h2 className="m-0 text-[17px] font-semibold">Dán bảng từ Google Sheet</h2>
        <p className="m-0 text-[14px] text-xam">
          Cột: Ngày | Mở ca | Kết ca. Nhiều tên cách nhau dấu phẩy. Ngày có trong bảng sẽ được thay lịch.
        </p>
        <textarea
          aria-label="Bảng lịch dán"
          rows={5}
          value={dan}
          onChange={(e) => setDan(e.target.value)}
          placeholder={"14/12\tNhư Ý\tLan, Hoa"}
          className="w-full rounded-[12px] border-[1.5px] border-vien bg-trang px-3 py-2.5 text-[16px] text-den outline-none focus:border-den"
        />
        {xemTruoc && (
          <div className="flex flex-col gap-2" data-xem-truoc>
            <h3 className="m-0 text-[15px] font-semibold">Xem trước</h3>
            {xemTruoc.dong.length === 0 ? (
              <p className="m-0 text-[14px] text-loi">Không đọc được dòng nào có ngày.</p>
            ) : (
              <ul className="m-0 p-0 list-none flex flex-col gap-2">
                {xemTruoc.dong.map((d) => (
                  <li key={d.ngay} className="rounded-[14px] bg-kem p-3 text-[14px] flex flex-col gap-1">
                    <span className="font-semibold">{ngayNgan(d.ngay)}</span>
                    {VAI.map(({ vai, ten }) => (
                      <span key={vai}>
                        {ten}:{" "}
                        {d[vai].length === 0 ? (
                          <span className="text-xam">Không có</span>
                        ) : (
                          d[vai].map((t, j) => (
                            <span key={`${t.go}-${j}`}>
                              {j > 0 && ", "}
                              {t.nhanVien ? (
                                t.nhanVien.ten
                              ) : (
                                <span className="text-loi font-semibold" data-ten-la>
                                  {t.go} (tên lạ)
                                </span>
                              )}
                            </span>
                          ))
                        )}
                      </span>
                    ))}
                  </li>
                ))}
              </ul>
            )}
            {xemTruoc.boQua.length > 0 && (
              <p className="m-0 text-[13px] text-xam">Bỏ qua: {xemTruoc.boQua.join("; ")}</p>
            )}
            {xemTruoc.soTenLa > 0 && (
              <p className="m-0 text-[14px] text-loi">
                {xemTruoc.soTenLa} tên lạ sẽ không được lưu. Sửa tên cho khớp rồi dán lại.
              </p>
            )}
            <button
              type="button"
              disabled={dangGui || xemTruoc.dong.length === 0}
              onClick={luuDan}
              className={`${LOP_NUT_CHINH} self-start`}
            >
              Lưu bảng dán
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
