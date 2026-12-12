"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { SAN_PHAM } from "@/lib/data";
import type { SanPham } from "@/lib/data/types";
import { chuanHoaNgay } from "@/lib/deals/hien-thi";
import { layPhienNhanVienLocal, type PhienNhanVien } from "@/lib/nhan-vien/auth";
import {
  KHOA_BAN_LUU,
  TEN_DONG,
  THU_TU_DONG,
  banLuuTu,
  docBanLuu,
  giaiDoan,
  ngayNgan,
  nhomKhuyenMai,
  soKhacBiet,
  type BanLuuKhuyenMai,
  type DongDoi,
  type TheKhuyenMai,
} from "@/lib/nhan-vien/khuyen-mai";
import { taiDealKhuyenMai, type DealTai } from "@/lib/nhan-vien/tai-khuyen-mai";
import { taiSanPhamTuSupabase } from "@/lib/supabase/du-lieu";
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

function The({ t, doi, moi }: { t: TheKhuyenMai; doi: DongDoi[] | undefined; moi: boolean }) {
  const dongDoi = new Map((doi ?? []).map((d) => [d.truong, d]));
  return (
    <li
      data-the-km={t.id}
      aria-label={t.ten}
      className={`rounded-[18px] border p-4 flex flex-col gap-2 bg-trang ${
        moi || dongDoi.size > 0 ? "border-moc border-2" : "border-vien"
      }`}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <NhanChip chu={t.kieu} lop="bg-kem text-den border border-vien" />
        {moi && <NhanChip chu="Mới" lop="bg-den text-trang" data-nhan-moi="" />}
        {dongDoi.size > 0 && <NhanChip chu="Đã đổi" lop="bg-vang-nhat text-den border border-soi" data-nhan-doi="" />}
        {t.hetQua && <NhanChip chu="Hết quà" lop="bg-loi-nen text-loi border border-loi-vien" />}
        {t.sapHet && <NhanChip chu={`Sắp hết · ${ngayNgan(t.ketThuc)}`} lop="bg-hong text-den" />}
        {t.moiBatDau && !moi && <NhanChip chu="Vừa bắt đầu" lop="bg-oliu-nhat text-den" />}
      </div>
      <h3 className="m-0 text-[17px] font-bold leading-snug">{t.ten}</h3>
      <dl className="m-0 grid grid-cols-[84px_1fr] gap-x-3 gap-y-1.5 text-[14px] leading-snug">
        {THU_TU_DONG.map((k) => {
          const gt = t.dong[k];
          const d = dongDoi.get(k);
          if (!gt && !d) return null;
          return (
            <div key={k} className="contents" data-dong={k}>
              <dt className="text-xam">{TEN_DONG[k]}</dt>
              <dd
                className={`m-0 ${k === "gia" || k === "qua" ? "font-semibold" : ""} ${
                  k === "dieuKien" ? "text-[13px] text-xam" : ""
                } ${
                  d ? "rounded-[8px] bg-vang-nhat px-1.5 -mx-1.5" : ""
                }`}
              >
                {gt || "(bỏ)"}
                {d && d.truoc && (
                  <span className="block text-[13px] font-normal text-xam" data-truoc>
                    Trước: <span className="line-through">{d.truoc}</span>
                  </span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </li>
  );
}

function ManKhuyenMai() {
  const [tai, setTai] = useState<DealTai | null>(null);
  const [luc, setLuc] = useState<Date | null>(null);
  const [daNam, setDaNam] = useState<BanLuuKhuyenMai | null>(null);
  const [homNay, setHomNay] = useState(() => chuanHoaNgay(new Date()));

  // Sản phẩm chỉ có trên Supabase (vd RUEM, JEEARA) cũng cần tên + nhãn; lỗi thì dùng bản tĩnh
  const [sanPham, setSanPham] = useState<readonly SanPham[]>(SAN_PHAM);

  const taiLai = useCallback(async () => {
    const [kq, sp] = await Promise.all([taiDealKhuyenMai(), taiSanPhamTuSupabase()]);
    setSanPham(sp);
    setTai(kq);
    setLuc(new Date());
    setHomNay(chuanHoaNgay(new Date()));
  }, []);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDaNam(docBanLuu(window.localStorage.getItem(KHOA_BAN_LUU)));
    } catch {
      /* máy chặn localStorage */
    }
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

  const nhom = useMemo(() => (tai ? nhomKhuyenMai(tai.deals, sanPham, homNay) : []), [tai, sanPham, homNay]);
  const khac = useMemo(() => soKhacBiet(nhom, daNam), [nhom, daNam]);
  const soThe = nhom.reduce((s, n) => s + n.the.length, 0);
  const dot = giaiDoan(nhom);

  // Lần đầu mở trên máy này: lấy luôn bản hiện tại làm mốc để lần sau so khác biệt
  useEffect(() => {
    if (!tai || daNam !== null || soThe === 0) return;
    const ban = banLuuTu(nhom);
    try {
      window.localStorage.setItem(KHOA_BAN_LUU, JSON.stringify(ban));
    } catch {
      /* bỏ qua */
    }
  }, [tai, daNam, nhom, soThe]);

  const daNamHet = () => {
    const ban = banLuuTu(nhom);
    try {
      window.localStorage.setItem(KHOA_BAN_LUU, JSON.stringify(ban));
    } catch {
      /* bỏ qua */
    }
    setDaNam(ban);
  };

  return (
    <div className="w-full max-w-[1280px] mx-auto flex flex-col gap-4 text-den">
      <TabNhanVien dangChon="khuyen_mai" />
      <div className="w-full max-w-[960px] mx-auto flex flex-col gap-4 pb-10">
        <header className="flex flex-col gap-1 px-1">
          <h1 className="m-0 text-[24px] font-bold">Khuyến mãi hôm nay · {ngayNgan(homNay)}</h1>
          {tai && (
            <p className="m-0 text-[14px] text-xam" data-tom-tat>
              {soThe} chương trình{dot.length > 0 && ` · Đợt ${dot.join(", ")}`}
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
            {khac.tong > 0 && (
              <section
                aria-label="Thay đổi so với lần trước"
                className="rounded-[18px] bg-vang-nhat border border-soi p-4 flex flex-col gap-2"
              >
                <h2 className="m-0 text-[16px] font-bold">Có {khac.tong} thay đổi so với lần bạn xem trước</h2>
                <ul className="m-0 pl-5 text-[14px] flex flex-col gap-0.5">
                  {[...khac.moi].map((id) => (
                    <li key={`m-${id}`}>
                      Mới: {nhom.flatMap((n) => n.the).find((t) => t.id === id)?.ten ?? id}
                    </li>
                  ))}
                  {[...khac.doi.entries()].map(([id, ds]) => (
                    <li key={`d-${id}`}>
                      Đổi {ds.map((d) => TEN_DONG[d.truong].toLowerCase()).join(", ")}:{" "}
                      {nhom.flatMap((n) => n.the).find((t) => t.id === id)?.ten ?? id}
                    </li>
                  ))}
                  {khac.daHet.map((d) => (
                    <li key={`h-${d.id}`} data-da-het>
                      Đã kết thúc: {d.ten}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={daNamHet}
                  className="self-start min-h-[44px] px-5 rounded-full bg-den text-trang text-[15px] font-semibold cursor-pointer"
                >
                  Đã nắm
                </button>
              </section>
            )}

            {soThe === 0 ? (
              <p className="m-0 text-[15px] px-1">Hôm nay chưa có khuyến mãi nào đang chạy.</p>
            ) : (
              nhom.map((n) => (
                <section key={n.nhan} aria-label={n.nhan} className="flex flex-col gap-2">
                  <h2 className="m-0 px-1 text-[18px] font-bold">
                    {n.nhan} <span className="text-[14px] font-normal text-xam">· {n.the.length}</span>
                  </h2>
                  <ul className="m-0 p-0 list-none grid gap-3 md:grid-cols-2">
                    {n.the.map((t) => (
                      <The key={t.id} t={t} doi={khac.doi.get(t.id)} moi={khac.moi.has(t.id)} />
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
