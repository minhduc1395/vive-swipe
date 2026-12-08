"use client";

import { useEffect, useState } from "react";
import { dinhDangTien } from "@/lib/dinh-dang";
import { tongDoanhThuCa } from "@/lib/ca/tinh";
import {
  NHAN_CHIP,
  TEN_PHIEU,
  chipCuaPhieu,
  gioPhutVN,
  nguoiDangTruc,
  nhacNho,
  phieuHienHanh,
  type ChipThe,
} from "@/lib/ca/hien-thi";
import type { CaPhieu, LoaiPhieu } from "@/lib/ca/types";
import type { HomNayCa } from "./actions";

const MAU_CHIP: Record<ChipThe, string> = {
  chua_lam: "bg-trang text-xam border border-vien",
  dang_lam: "bg-hong text-den",
  cho_nhan: "bg-vang-nhat text-den border border-soi",
  xong: "bg-be text-den",
  lech: "bg-loi-nen text-loi border border-loi-vien",
};

/** Nền + viền thẻ theo trạng thái (BOD 09/12). Chữ luôn `den` trên nền nhạt: đạt WCAG AA. */
const MAU_THE: Record<ChipThe, string> = {
  chua_lam: "bg-kem border-vien",
  dang_lam: "bg-hong/40 border-moc",
  cho_nhan: "bg-vang-nhat border-soi",
  xong: "bg-oliu-nhat border-oliu",
  lech: "bg-trang border-loi",
};

/** Trạng thái cả thẻ từ các phiếu còn hiệu lực: Lệch > Đang làm > Chờ nhận > Xong > Chưa làm. */
function chipCuaThe(ds: CaPhieu[]): ChipThe {
  const c = ds.map(chipCuaPhieu);
  for (const k of ["lech", "dang_lam", "cho_nhan", "xong"] as ChipThe[]) if (c.includes(k)) return k;
  return "chua_lam";
}

export function Chip({ chip }: { chip: ChipThe }) {
  return (
    <span
      className={`inline-flex items-center h-[28px] px-3 rounded-full text-[13px] font-semibold whitespace-nowrap ${MAU_CHIP[chip]}`}
    >
      {NHAN_CHIP[chip]}
    </span>
  );
}

const LOP_NUT_CHINH =
  "min-h-[48px] px-6 rounded-full bg-den text-trang text-[15px] font-semibold cursor-pointer disabled:opacity-50";
const LOP_NUT_PHU =
  "min-h-[48px] px-6 rounded-full bg-trang border border-vien text-den text-[15px] font-semibold cursor-pointer";

const LOI_TAT: Array<{ m: string; ten: string }> = [
  { m: "dem", ten: "Đếm hàng" },
  { m: "ra-ke", ten: "Lấy ra kệ" },
  { m: "nhan", ten: "Nhận hàng" },
  { m: "loi", ten: "Hàng lỗi" },
];

function ngayDayDu(ngay: string): string {
  const [y, m, d] = ngay.split("-").map(Number);
  const thu = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"][
    new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  ];
  return `${thu}, ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
}

interface Props {
  hn: HomNayCa;
  dangTao: boolean;
  onBatDau: (loai: LoaiPhieu) => void;
  onMo: (id: string) => void;
  /** Mở màn nhập (`dem`, `ra-ke`, `nhan`, `loi`). */
  onMoMan: (m: string) => void;
}

export function HomNay({ hn, dangTao, onBatDau, onMo, onMoMan }: Props) {
  // Câu nhắc theo giờ: tính sau khi lên màn (tránh lệch giờ server / máy), cập nhật mỗi phút
  const [nhac, setNhac] = useState<string[]>([]);
  useEffect(() => {
    const tinh = () => setNhac(nhacNho(hn.phieu));
    tinh();
    const t = window.setInterval(tinh, 60_000);
    return () => window.clearInterval(t);
  }, [hn.phieu]);

  const ten = (id: string | null) => (id ? (hn.tenNguoi[id] ?? "Nhân viên") : "");
  const dangTruc = nguoiDangTruc(hn.phieu);

  const dongPhieu = (p: CaPhieu) => {
    const chip = chipCuaPhieu(p);
    const cuaToi = p.nguoi_lap === hn.toi.id;
    const choToiNhan = p.trang_thai === "cho_nhan" && !cuaToi;
    const t = hn.tien[p.id];
    const nhanNut = choToiNhan ? "Nhận ca" : p.trang_thai === "nhap" && cuaToi ? "Làm tiếp" : "Xem";
    return (
      <li
        key={p.id}
        className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[14px] bg-trang p-3"
      >
        <Chip chip={chip} />
        <div className="flex-1 min-w-[150px] text-[14px] leading-snug">
          <div className="font-medium">
            {gioPhutVN(p.hoan_tat_luc ?? p.bat_dau_luc)} · {ten(p.nguoi_lap)}
            {p.nguoi_nhan && ` → ${ten(p.nguoi_nhan)}`}
          </div>
          {p.loai !== "mo_ca" && t && p.trang_thai !== "nhap" && (
            <div className="text-xam">Doanh thu ca: {dinhDangTien(tongDoanhThuCa(t))}đ</div>
          )}
          {p.trang_thai === "bao_lech" && p.ly_do_lech && (
            <div className="text-loi">
              Sai sót: {p.ly_do_lech}
              {p.anh.length > 0 && ` (${p.anh.length} ảnh)`}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => onMo(p.id)}
          className={choToiNhan ? LOP_NUT_CHINH : LOP_NUT_PHU}
          aria-label={`${nhanNut} phiếu ${TEN_PHIEU[p.loai].toLowerCase()} lúc ${gioPhutVN(p.bat_dau_luc)}`}
        >
          {nhanNut}
        </button>
      </li>
    );
  };

  // Thẻ tới lượt: thẻ đầu tiên (Mở ca → Giao ca → Kết ca) chưa xong trong ngày
  const chipThe = (loai: LoaiPhieu): ChipThe => chipCuaThe(phieuHienHanh(hn.phieu, loai));
  const toiLuot = (["mo_ca", "giao_ca", "ket_ca"] as LoaiPhieu[]).find((l) => chipThe(l) !== "xong");

  const the = (loai: LoaiPhieu) => {
    const ds = phieuHienHanh(hn.phieu, loai);
    const chip = chipThe(loai);
    const nhieuLan = loai === "giao_ca";
    // Mở ca, kết ca: 1 phiếu mỗi ngày. Giao ca: nhiều lần, nhưng xong phiếu đang làm đã.
    const duocBatDau = nhieuLan
      ? !ds.some((p) => p.trang_thai === "nhap" && p.nguoi_lap === hn.toi.id)
      : ds.length === 0;
    return (
      <section
        aria-label={TEN_PHIEU[loai]}
        data-the-ca={loai}
        data-trang-thai={chip}
        className={`h-full min-w-0 rounded-[20px] p-4 md:p-5 flex flex-col gap-3 ${MAU_THE[chip]} ${
          toiLuot === loai ? `border-[3px] ${chip === "chua_lam" ? "!border-oliu" : ""}` : "border-[1.5px]"
        }`}
      >
        <div className="flex items-center gap-3">
          <h2 className="m-0 text-[19px] font-semibold flex-1">
            {chip === "xong" && <span aria-hidden="true">✓ </span>}
            {TEN_PHIEU[loai]}
          </h2>
          {ds.length === 0 && <Chip chip="chua_lam" />}
        </div>
        {ds.length > 0 && <ul className="m-0 p-0 list-none flex flex-col gap-2">{ds.map(dongPhieu)}</ul>}
        {duocBatDau && (
          <button
            type="button"
            disabled={dangTao}
            onClick={() => onBatDau(loai)}
            className={`${LOP_NUT_CHINH} self-start mt-auto`}
          >
            {nhieuLan && ds.length > 0 ? "Giao ca lần nữa" : `Bắt đầu ${TEN_PHIEU[loai].toLowerCase()}`}
          </button>
        )}
      </section>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-1 px-1">
        <h1 className="m-0 text-[24px] font-bold">Hôm nay</h1>
        <p className="m-0 text-[15px] text-xam">
          {ngayDayDu(hn.ngay)} · Đang trực:{" "}
          <span className="text-den font-medium">{dangTruc ? ten(dangTruc) : "chưa có"}</span>
        </p>
      </header>

      {nhac.map((c) => (
        <p
          key={c}
          role="status"
          className="m-0 rounded-[14px] bg-loi-nen border border-loi-vien p-3 text-[15px] font-medium text-loi"
        >
          {c}
        </p>
      ))}

      <section aria-label="Ghi chú đầu ca" className="rounded-[20px] border border-vien p-4 flex flex-col gap-1">
        <h2 className="m-0 text-[15px] font-semibold">Ghi chú đầu ca</h2>
        <p className="m-0 text-[15px] whitespace-pre-line">
          {hn.ghiChuDauCa || <span className="text-xam">Chưa có ghi chú cho hôm nay.</span>}
        </p>
        {hn.soDonGiuHangCho !== null && (
          <p className="m-0 mt-1 text-[14px] text-xam">
            Đơn giữ hàng đang chờ: <span className="text-den font-semibold">{hn.soDonGiuHangCho}</span>
          </p>
        )}
      </section>

      <div className="grid gap-4 grid-cols-1 auto-rows-fr md:grid-cols-3">
        {the("mo_ca")}
        {the("giao_ca")}
        {the("ket_ca")}
      </div>

      <section aria-label="Lối tắt" className="flex flex-col gap-2 px-1">
        <h2 className="m-0 text-[15px] font-semibold">Lối tắt</h2>
        <div className="flex flex-wrap gap-2">
          {LOI_TAT.map((n) => (
            <button
              key={n.m}
              type="button"
              onClick={() => onMoMan(n.m)}
              className="min-h-[44px] px-4 rounded-full border border-vien bg-trang text-den text-[14px] font-semibold cursor-pointer"
            >
              {n.ten}
            </button>
          ))}
          <span
            aria-disabled="true"
            className="min-h-[44px] px-4 rounded-full border border-vien bg-trang text-xam text-[14px] flex items-center gap-2"
          >
            Lịch sử
            <span className="text-[12px]">sắp có</span>
          </span>
        </div>
      </section>
    </div>
  );
}
