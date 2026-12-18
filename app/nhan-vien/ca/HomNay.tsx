"use client";

import { useEffect, useMemo, useState } from "react";
import { dinhDangTien } from "@/lib/dinh-dang";
import { tongDoanhThuCa } from "@/lib/ca/tinh";
import {
  NHAN_CHIP,
  TEN_PHIEU,
  chipCuaPhieu,
  gioPhutVN,
  nhacNho,
  phieuDaHuy,
  phieuHienHanh,
  type ChipThe,
} from "@/lib/ca/hien-thi";
import { laPhieuThu, phieuCungTheGioi } from "@/lib/ca/tai-khoan-thu";
import type { CaPhieu, LoaiPhieu } from "@/lib/ca/types";
import { NHAN_LOAI_THONG_BAO, type CaThongBao } from "@/lib/ca/thong-bao-so-tay";
import type { HomNayCa } from "./actions";
import { ThanhKpi } from "./ThanhKpi";

const MAU_CHIP: Record<ChipThe, string> = {
  chua_lam: "bg-trang text-xam border border-vien",
  dang_lam: "bg-hong text-den",
  cho_nhan: "bg-vang-nhat text-den border border-soi",
  xong: "bg-be text-den",
  lech: "bg-loi-nen text-loi border border-loi-vien",
  huy: "bg-trang text-xam border border-vien line-through",
};

/** Nền + viền thẻ theo trạng thái (BOD 09/12). Chữ luôn `den` trên nền nhạt: đạt WCAG AA. */
const MAU_THE: Record<ChipThe, string> = {
  chua_lam: "bg-kem border-vien",
  dang_lam: "bg-hong/40 border-moc",
  cho_nhan: "bg-vang-nhat border-soi",
  xong: "bg-oliu-nhat border-oliu",
  lech: "bg-trang border-loi",
  huy: "bg-kem border-vien",
};

/** Chip "THỬ": dữ liệu của tài khoản thử (chỉ quản trị và tài khoản thử thấy). */
export function ChipThu() {
  return (
    <span className="inline-flex items-center h-[24px] px-2 rounded-full border border-den text-den text-[12px] font-bold tracking-wide">
      THỬ
    </span>
  );
}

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
  thongBaoNoiBat: CaThongBao[];
  daDocIds: readonly number[];
  onBatDau: (loai: LoaiPhieu) => void;
  onMo: (id: string) => void;
  onMoThongBao: () => void;
}

export function HomNay({
  hn,
  dangTao,
  thongBaoNoiBat,
  daDocIds,
  onBatDau,
  onMo,
  onMoThongBao,
}: Props) {
  // #206: thẻ, câu nhắc, quyền chỉ tính trên "thế giới" của người xem (thật / thử)
  const idThu = useMemo(() => new Set(hn.idThu), [hn.idThu]);
  const theGioi = useMemo(
    () => phieuCungTheGioi(hn.phieu, hn.toi.laThu, idThu),
    [hn.phieu, hn.toi.laThu, idThu],
  );
  const laThu = (p: CaPhieu) => laPhieuThu(p, idThu);
  /** Phiếu người xem được ghi: cùng thế giới, hoặc người xem là quản trị. */
  const ghiDuoc = (p: CaPhieu) => hn.toi.vaiTro === "quan_tri" || laThu(p) === hn.toi.laThu;

  // Câu nhắc theo giờ: tính sau khi lên màn (tránh lệch giờ server / máy), cập nhật mỗi phút
  const [nhac, setNhac] = useState<string[]>([]);
  useEffect(() => {
    const tinh = () => setNhac(nhacNho(theGioi));
    tinh();
    const t = window.setInterval(tinh, 60_000);
    return () => window.clearInterval(t);
  }, [theGioi]);

  const ten = (id: string | null) => (id ? (hn.tenNguoi[id] ?? "Nhân viên") : "");
  const tenLich = (ids: string[], ghiChu?: string) =>
    ids.length > 0 ? `${ids.map(ten).join(", ")}${ghiChu ? ` (${ghiChu})` : ""}` : "Không có";

  const dongPhieu = (p: CaPhieu) => {
    const chip = chipCuaPhieu(p);
    const cuaToi = p.nguoi_lap === hn.toi.id;
    const choToiNhan =
      p.trang_thai === "cho_nhan" && !cuaToi && ghiDuoc(p) && hn.quyenNhan.duoc;
    const t = hn.tien[p.id];
    const nhanNut = choToiNhan ? "Nhận ca" : p.trang_thai === "nhap" && cuaToi ? "Làm tiếp" : "Xem";
    return (
      <li
        key={p.id}
        className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[14px] bg-trang p-3"
      >
        <Chip chip={chip} />
        {laThu(p) && <ChipThu />}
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
  const chipThe = (loai: LoaiPhieu): ChipThe => chipCuaThe(phieuHienHanh(theGioi, loai));
  const toiLuot = (["mo_ca", "giao_ca", "ket_ca"] as LoaiPhieu[]).find((l) => chipThe(l) !== "xong");

  const the = (loai: LoaiPhieu) => {
    const ds = phieuHienHanh(theGioi, loai);
    // Phiếu ngoài thế giới của người xem (quản trị thấy phiếu thử, tài khoản thử thấy phiếu thật): chỉ xem
    const dsKhac = phieuHienHanh(
      hn.phieu.filter((p) => !theGioi.includes(p)),
      loai,
    );
    const dsHuy = phieuDaHuy(hn.phieu, loai);
    const chip = chipThe(loai);
    const nhieuLan = loai === "giao_ca";
    const q = hn.quyen[loai];
    // Mở ca, kết ca: 1 phiếu mỗi ngày. Giao ca: nhiều lần, nhưng xong phiếu đang làm đã.
    const conCho = nhieuLan ? !ds.some((p) => p.trang_thai === "nhap") : ds.length === 0;
    const duocBatDau = conCho && q.duoc;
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
        {ds.length + dsKhac.length > 0 && (
          <ul className="m-0 p-0 list-none flex flex-col gap-2">{[...ds, ...dsKhac].map(dongPhieu)}</ul>
        )}
        {dsHuy.length > 0 && (
          <ul aria-label="Phiếu đã huỷ" className="m-0 p-0 list-none flex flex-col gap-1">
            {dsHuy.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-2 text-[13px] text-xam">
                <button
                  type="button"
                  onClick={() => onMo(p.id)}
                  className="min-h-[44px] text-left line-through cursor-pointer"
                  aria-label={`Xem phiếu đã huỷ lúc ${gioPhutVN(p.bat_dau_luc)}`}
                >
                  Đã huỷ · {gioPhutVN(p.bat_dau_luc)} · {ten(p.nguoi_lap)}
                </button>
                {laThu(p) && <ChipThu />}
              </li>
            ))}
          </ul>
        )}
        {conCho && !q.duoc && q.lyDo && (
          <p className="m-0 mt-auto text-[14px] text-xam" data-ly-do-quyen={loai}>
            {q.lyDo}
          </p>
        )}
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
        <p className="m-0 text-[15px] text-xam">{ngayDayDu(hn.ngay)}</p>
      </header>

      <section
        aria-label="Lịch trực hôm nay"
        className="rounded-[20px] bg-kem border border-vien p-4 flex flex-col gap-1 text-[15px]"
      >
        {/* Điện thoại: mỗi vai một dòng cho khỏi gãy chữ; máy tính: một dòng như cũ. */}
        <p className="m-0 flex flex-col md:block" data-lich-truc>
          <span className="font-semibold">Lịch trực hôm nay</span>
          <span className="hidden md:inline"> — </span>
          <span>
            Mở ca: <span className="font-medium">{tenLich(hn.lichTruc.mo_ca, hn.lichGhiChu?.mo_ca)}</span>
          </span>
          <span className="hidden md:inline"> · </span>
          <span>
            Kết ca: <span className="font-medium">{tenLich(hn.lichTruc.ket_ca, hn.lichGhiChu?.ket_ca)}</span>
          </span>
        </p>
        <p className="m-0" data-dang-trong-ca>
          <span className="font-semibold">Đang trong ca:</span>{" "}
          <span className="font-medium">
            {hn.dangTrongCa.id
              ? ten(hn.dangTrongCa.id)
              : hn.dangTrongCa.daKetCa
                ? "Không có (đã kết ca)"
                : "Không có"}
          </span>
          {hn.toi.laThu && (
            <span className="ml-2 align-middle">
              <ChipThu />
            </span>
          )}
        </p>
      </section>

      <ThanhKpi moc={hn.phieu.map((p) => `${p.id}:${p.trang_thai}`).join(",")} />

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

      {thongBaoNoiBat.length > 0 && (
        <section
          aria-label="Thông báo mới"
          className="rounded-[20px] bg-kem border border-moc p-4 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="m-0 text-[15px] font-bold text-den">Thông báo</h2>
            <button
              type="button"
              onClick={onMoThongBao}
              className="min-h-[44px] px-3 text-[13px] font-semibold underline text-den cursor-pointer"
            >
              Xem tất cả
            </button>
          </div>
          <ul className="m-0 p-0 list-none flex flex-col gap-1.5">
            {thongBaoNoiBat.map((tb) => {
              const chuaDoc = !daDocIds.includes(tb.id);
              return (
                <li key={tb.id} className="flex items-center gap-2 text-[14px]">
                  {chuaDoc && (
                    <span
                      aria-label="Chưa đọc"
                      className="inline-block w-2 h-2 rounded-full bg-bat-buoc shrink-0"
                    />
                  )}
                  <span className="rounded-full bg-trang border border-vien px-2 py-0.5 text-[11px] font-semibold">
                    {NHAN_LOAI_THONG_BAO[tb.loai]}
                  </span>
                  <button
                    type="button"
                    onClick={onMoThongBao}
                    className="text-left font-medium text-den hover:underline cursor-pointer"
                  >
                    {tb.tieu_de}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
