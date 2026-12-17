"use client";

import { useEffect, useState } from "react";
import { layTokenNhanVien } from "@/lib/nhan-vien/auth";
import { dinhDangTien } from "@/lib/dinh-dang";
import { GIO_CONG_CA_DAT, GIO_CONG_MOI_MOC, MOC_KPI, phanTram } from "@/lib/ca/kpi";
import { actionKpiCa, type DongKpi } from "./actions";

/** "4,5tr", "9tr", "13,5tr". */
function trieu(soTien: number): string {
  const tr = soTien / 1_000_000;
  return `${Number.isInteger(tr) ? tr : tr.toFixed(1).replace(".", ",")}tr`;
}

export function ThanhKpiNguoi({ d }: { d: DongKpi }) {
  const pctDoanhThu = phanTram(d.tong, d.mocTiep);
  return (
    <div className="flex flex-col gap-2 [&+&]:border-t [&+&]:border-vien [&+&]:pt-4" data-kpi-nguoi={d.id}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-[16px] font-semibold">{d.laToi ? "Của bạn" : d.ten}</span>
        <span className="text-[15px]">
          Doanh thu: <span className="font-bold" data-kpi-tong>{dinhDangTien(d.tong)}đ</span>
        </span>
        {d.homNay > 0 && (
          <span className="text-[13px] text-xanh-dam font-semibold">+{dinhDangTien(d.homNay)}đ hôm nay</span>
        )}
      </div>

      {/* Thanh KPI (nền, tới mốc kế tiếp) + doanh thu hiện tại (màu cam) */}
      <div className="relative pt-1 pb-7">
        <div
          role="progressbar"
          aria-label={`Doanh thu ${d.laToi ? "của bạn" : `của ${d.ten}`} so với mốc ${dinhDangTien(d.mocTiep)}đ`}
          aria-valuemin={0}
          aria-valuemax={d.mocTiep}
          aria-valuenow={d.tong}
          className="relative h-5 rounded-full bg-be border border-oliu overflow-hidden"
        >
          <div className="absolute inset-y-0 left-0 rounded-full bg-cam" style={{ width: `${pctDoanhThu}%` }} />
        </div>
        {/* Mốc đã vượt: vạch + nhãn; đạt trong hôm nay có ngôi sao */}
        {d.mocDaDat.map((m) => {
          const pct = phanTram(m.soTien, d.mocTiep);
          return (
            <div
              key={m.soTien}
              className="absolute top-0 flex flex-col items-center -translate-x-1/2"
              style={{ left: `${pct}%` }}
              data-kpi-moc-dat={m.soTien}
              data-kpi-sao={m.homNay ? "1" : undefined}
            >
              <span className="block w-[3px] h-7 bg-den rounded-full" aria-hidden="true" />
              <span className="text-[12px] font-semibold whitespace-nowrap">
                {m.homNay && <span className="text-cam" aria-label="đạt hôm nay">★ </span>}✓ {trieu(m.soTien)}
              </span>
            </div>
          );
        })}
        <span className="absolute right-0 bottom-0 text-[12px] font-semibold text-xam whitespace-nowrap">
          Mốc {trieu(d.mocTiep)}
        </span>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[14px]">
        <span>
          Mốc tiếp theo: <span className="font-semibold">{dinhDangTien(d.mocTiep)}đ</span> (còn{" "}
          {dinhDangTien(d.conThieu)}đ)
        </span>
        <span data-kpi-bonus>
          Bonus hiện tại: <span className="font-bold">{d.tongGioCong} giờ công</span>
          {d.tongGioCong > 0 && (
            <span className="text-xam">
              {" "}
              ({d.gioCongMoc} giờ cộng dồn
              {d.soCaDat > 0 && ` + ${d.gioCongCa} giờ từ ${d.soCaDat} ca ≥ ${trieu(MOC_KPI)}`})
            </span>
          )}
        </span>
      </div>
    </div>
  );
}

/** Thanh KPI doanh thu cộng dồn (BOD 17/12). `moc` đổi (phiếu mới đóng) thì tải lại. */
export function ThanhKpi({ moc }: { moc: unknown }) {
  const [ds, setDs] = useState<DongKpi[] | null>(null);
  useEffect(() => {
    let huy = false;
    void (async () => {
      const kq = await actionKpiCa(await layTokenNhanVien());
      if (!huy && kq.ok) setDs(kq.data);
    })();
    return () => {
      huy = true;
    };
  }, [moc]);

  if (!ds || ds.length === 0) return null;
  return (
    <section
      aria-label="KPI doanh thu"
      data-kpi
      className="rounded-[20px] bg-trang border border-vien p-4 flex flex-col gap-4"
    >
      <div className="flex flex-col gap-0.5">
        <h2 className="m-0 text-[17px] font-bold">KPI doanh thu</h2>
        <p className="m-0 text-[13px] text-xam">
          Cộng dồn từ 13/12 · mỗi {dinhDangTien(MOC_KPI)}đ = {GIO_CONG_MOI_MOC} giờ công · ca ≥{" "}
          {trieu(MOC_KPI)} = {GIO_CONG_CA_DAT} giờ công · cập nhật khi giao ca, kết ca
        </p>
      </div>
      {ds.map((d) => (
        <ThanhKpiNguoi key={d.id} d={d} />
      ))}
    </section>
  );
}
