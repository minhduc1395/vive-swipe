"use client";

import { dinhDangTien } from "@/lib/dinh-dang";

function chiSo(chuoi: string): number {
  const so = chuoi.replace(/\D/g, "").slice(0, 12);
  return so ? Number(so) : 0;
}

interface OSoProps {
  id: string;
  nhan: string;
  giaTri: number;
  onDoi: (so: number) => void;
  /** Hậu tố sau ô, mặc định "đ". */
  hauTo?: string;
  goiY?: string;
}

/** Ô nhập số nguyên (tiền, số tờ, số bill): bàn phím số, tự chấm hàng nghìn, cao 48px. */
export function OSo({ id, nhan, giaTri, onDoi, hauTo = "đ", goiY }: OSoProps) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[14px] font-medium text-den">
        {nhan}
      </label>
      <div className="flex items-center h-[48px] rounded-[12px] border-[1.5px] border-vien bg-trang focus-within:border-den px-3 gap-2">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={giaTri === 0 ? "" : dinhDangTien(giaTri)}
          placeholder="0"
          onChange={(e) => onDoi(chiSo(e.target.value))}
          className="flex-1 min-w-0 h-full border-none outline-none bg-transparent text-[17px] text-den text-right tabular-nums disabled:text-xam"
        />
        {hauTo && <span className="text-[14px] text-xam shrink-0">{hauTo}</span>}
      </div>
      {goiY && <p className="m-0 text-[12px] text-xam">{goiY}</p>}
    </div>
  );
}

interface OChuProps {
  id: string;
  nhan: string;
  giaTri: string;
  onDoi: (chu: string) => void;
  nhieuDong?: boolean;
  batBuoc?: boolean;
  goiY?: string;
}

/** Ô chữ ngắn hoặc ghi chú nhiều dòng. */
export function OChu({ id, nhan, giaTri, onDoi, nhieuDong, batBuoc, goiY }: OChuProps) {
  const lop =
    "w-full rounded-[12px] border-[1.5px] border-vien bg-trang px-3 text-[16px] text-den outline-none focus:border-den disabled:text-xam";
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[14px] font-medium text-den">
        {nhan}
        {batBuoc && <span className="text-bat-buoc"> *</span>}
      </label>
      {nhieuDong ? (
        <textarea
          id={id}
          rows={3}
          maxLength={2000}
          value={giaTri}
          placeholder={goiY}
          onChange={(e) => onDoi(e.target.value)}
          className={`${lop} py-2.5 min-h-[88px]`}
        />
      ) : (
        <input
          id={id}
          type="text"
          maxLength={50}
          value={giaTri}
          placeholder={goiY}
          onChange={(e) => onDoi(e.target.value)}
          className={`${lop} h-[48px]`}
        />
      )}
    </div>
  );
}

/** Khối có tiêu đề trong phiếu. */
export function Khoi({ tieuDe, children }: { tieuDe: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[20px] bg-kem p-4 md:p-5 flex flex-col gap-3">
      <h2 className="m-0 text-[17px] font-semibold text-den">{tieuDe}</h2>
      {children}
    </section>
  );
}

/** Dòng tổng (app tự tính). */
export function DongTong({
  nhan,
  soTien,
  nhanManh,
  canhBao,
}: {
  nhan: string;
  soTien: number;
  nhanManh?: boolean;
  canhBao?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-[12px] px-3 min-h-[48px] ${
        canhBao ? "bg-loi-nen text-loi" : nhanManh ? "bg-be text-den" : "bg-trang text-den"
      }`}
    >
      <span className="text-[14px] font-medium">{nhan}</span>
      <span className="text-[18px] font-semibold tabular-nums">{dinhDangTien(soTien)}đ</span>
    </div>
  );
}
