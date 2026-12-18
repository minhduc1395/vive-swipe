"use client";

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { chuanHoaNgay } from "@/lib/deals/hien-thi";
import { layPhienNhanVienLocal, type PhienNhanVien } from "@/lib/nhan-vien/auth";
import {
  TEN_DONG,
  THU_TU_DONG,
  ngayNgan,
  nhomKhuyenMai,
  type TheKhuyenMai,
} from "@/lib/nhan-vien/khuyen-mai";
import { taiDealKhuyenMai, type DealTai } from "@/lib/nhan-vien/tai-khuyen-mai";
import { DangNhapNhanVien } from "../DangNhapNhanVien";
import { TabNhanVien } from "../TabNhanVien";

const PHUT_TAI_LAI = 5;

function gioPhut(d: Date): string {
  return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh" });
}

export function KhuyenMaiClient() {
  const [phien, setPhien] = useState<PhienNhanVien | null>(null);
  const [daKiemTra, setDaKiemTra] = useState(false);
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setPhien(layPhienNhanVienLocal());
    setDaKiemTra(true);
    /* eslint-enable react-hooks/set-state-in-effect */
    const doi = () => setPhien(layPhienNhanVienLocal());
    window.addEventListener("vive_staff_auth_changed", doi);
    return () => window.removeEventListener("vive_staff_auth_changed", doi);
  }, []);
  if (!daKiemTra) return <p className="m-0 text-[15px] text-xam">Đang tải…</p>;
  if (!phien) return <DangNhapNhanVien onDangNhapThanhCong={(p) => setPhien(p)} />;
  return <ManKhuyenMai />;
}

function NhanChip({ chu, lop, ...p }: { chu: string; lop: string } & Record<`data-${string}`, string>) {
  return (
    <span {...p} className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${lop}`}>
      {chu}
    </span>
  );
}

/** Ô mã POS: tách riêng, nền nhạt, chữ đều để dễ nhận ra khi nhập. */
function OMaPos({ ma }: { ma: string }) {
  return (
    <span
      data-ma-pos
      title="Mã nhập trên POS"
      className="inline-flex items-center rounded-[8px] bg-oliu-nhat border border-vien px-2 py-0.5 font-mono text-[13px] font-semibold tracking-wide text-den whitespace-nowrap"
    >
      {ma}
    </span>
  );
}

/**
 * 1 khuyến mãi (BOD 12/12): đóng thì chỉ tên + tóm tắt (giá, mua gì tặng gì) + mã POS; bấm mới mở
 * chi tiết theo mẫu cố định.
 */
function The({ t }: { t: TheKhuyenMai }) {
  const [mo, setMo] = useState(false);
  const idChiTiet = useId();
  return (
    <li
      data-the-km={t.id}
      aria-label={t.ten}
      className="rounded-[14px] border border-vien bg-trang"
    >
      <button
        type="button"
        aria-expanded={mo}
        aria-controls={idChiTiet}
        onClick={() => setMo((m) => !m)}
        className="w-full min-h-[56px] flex items-start gap-2 px-3 py-2.5 text-left cursor-pointer"
      >
        <span className="flex-1 min-w-0 flex flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <span className="text-[15px] font-semibold leading-snug">{t.ten}</span>
            {t.hetQua && <NhanChip chu="Hết quà" lop="bg-loi-nen text-loi border border-loi-vien" />}
            {t.sapHet && <NhanChip chu={`Hết ${ngayNgan(t.ketThuc)}`} lop="bg-hong text-den" />}
          </span>
          {t.tomTat && (
            <span data-tom-tat-km className="text-[14px] text-xam leading-snug line-clamp-2">
              {t.tomTat}
            </span>
          )}
        </span>
        {t.dong.maPos && <OMaPos ma={t.dong.maPos} />}
        <span aria-hidden className={`mt-0.5 text-[14px] text-xam transition-transform ${mo ? "rotate-180" : ""}`}>
          ▾
        </span>
      </button>
      {mo && (
        <div id={idChiTiet} className="px-3 pb-3 flex flex-col gap-2" data-chi-tiet-km>
          <div className="flex flex-wrap items-center gap-1.5">
            <NhanChip chu={t.kieu} lop="bg-kem text-den border border-vien" />
            {t.moiBatDau && <NhanChip chu="Vừa bắt đầu" lop="bg-oliu-nhat text-den" />}
          </div>
          <dl className="m-0 grid grid-cols-[84px_1fr] gap-x-3 gap-y-1.5 text-[14px] leading-snug">
            {THU_TU_DONG.map((k) => {
              const gt = t.dong[k];
              if (!gt) return null;
              return (
                <div key={k} className="contents" data-dong={k}>
                  <dt className="text-xam">{TEN_DONG[k]}</dt>
                  <dd
                    className={`m-0 ${k === "gia" || k === "qua" ? "font-semibold" : ""} ${
                      k === "dieuKien" ? "text-[13px] text-xam" : ""
                    }`}
                  >
                    {k === "maPos" ? <OMaPos ma={gt} /> : gt}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      )}
    </li>
  );
}

function ManKhuyenMai() {
  const [tai, setTai] = useState<DealTai | null>(null);
  const [luc, setLuc] = useState<Date | null>(null);
  const [homNay, setHomNay] = useState(() => chuanHoaNgay(new Date()));

  const taiLai = useCallback(async () => {
    const kq = await taiDealKhuyenMai();
    setTai(kq);
    setLuc(new Date());
    setHomNay(chuanHoaNgay(new Date()));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void taiLai();
    const t = window.setInterval(() => void taiLai(), PHUT_TAI_LAI * 60_000);
    const khiHien = () => {
      if (document.visibilityState === "visible") void taiLai();
    };
    document.addEventListener("visibilitychange", khiHien);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", khiHien);
    };
  }, [taiLai]);

  const nhom = useMemo(() => (tai ? nhomKhuyenMai(tai.deals, tai.sanPham, homNay) : []), [tai, homNay]);
  const soThe = nhom.reduce((s, n) => s + n.the.length, 0);

  return (
    <div className="w-full max-w-[1280px] mx-auto flex flex-col gap-4 text-den">
      <TabNhanVien dangChon="khuyen_mai" />
      <div className="w-full max-w-[960px] flex flex-col gap-4 pb-24 md:pb-10">
        <header className="flex flex-col gap-1 px-1">
          <h1 className="m-0 text-[24px] font-bold">Khuyến mãi hôm nay · {ngayNgan(homNay)}</h1>
          {tai && (
            <p className="m-0 text-[14px] text-xam" data-tom-tat>
              {soThe} chương trình
              {luc && ` · Cập nhật ${gioPhut(luc)}`}
            </p>
          )}
          {tai?.nguon === "tinh" && (
            <p className="m-0 text-[13px] text-xam" data-du-phong>
              Chưa tải được dữ liệu mới, đang hiện bản dự phòng.
            </p>
          )}
        </header>

        {!tai ? (
          <p className="m-0 text-[15px] text-xam px-1">Đang tải khuyến mãi…</p>
        ) : (
          <>
            {soThe === 0 ? (
              <p className="m-0 text-[15px] px-1">Hôm nay chưa có khuyến mãi nào đang chạy.</p>
            ) : (
              nhom.map((n) => (
                <section key={n.nhan} aria-label={n.nhan} className="flex flex-col gap-2">
                  <h2 className="m-0 px-1 text-[18px] font-bold">
                    {n.nhan} <span className="text-[14px] font-normal text-xam">· {n.the.length}</span>
                  </h2>
                  <ul className="m-0 p-0 list-none grid gap-2 md:grid-cols-2 md:items-start">
                    {n.the.map((t) => (
                      <The key={t.id} t={t} />
                    ))}
                  </ul>
                </section>
              ))
            )}
          </>
        )}
      </div>
    </div>
  );
}
