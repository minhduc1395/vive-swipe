"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { layTokenNhanVien } from "@/lib/nhan-vien/auth";
import {
  MENH_GIA_TIEN,
  chenhLechKet,
  giayConSua,
  tienMatTuMenhGia,
  tongDoanhThuCa,
} from "@/lib/ca/tinh";
import {
  MUC_VAT_TU,
  TEN_PHIEU,
  chuanHoaVatTu,
  loiVatTu,
  vatTuCanGhiChu,
  chipCuaPhieu,
  gioPhutVN,
  mocDongHo,
  phieuConSua,
  phutGiay,
  quyDauGoiY,
} from "@/lib/ca/hien-thi";
import { dinhDangTien } from "@/lib/dinh-dang";
import type {
  CaMucChecklist,
  CaPhieu,
  CaTien,
  CaVatTu,
  GiaTriChecklist,
  GiaTriVatTu,
  VatTuPhieu,
} from "@/lib/ca/types";
import {
  actionBaoLech,
  actionGiaoCa,
  actionHoanTatPhieu,
  actionLuuNhapPhieu,
  actionLuuTien,
  actionMucChecklist,
  actionNhanCa,
  type HomNayCa,
  type KetQuaCa,
} from "./actions";
import { Chip } from "./HomNay";
import { DongTong, Khoi, OChu, OSo } from "./ONhap";

interface TienForm {
  tien_mat_pos: number;
  the_pos: number;
  chuyen_khoan_pos: number;
  vi_khac_pos: number;
  hoan_tien_pos: number;
  hoan_tien_mat: number;
  so_hoa_don: number;
  bill_tu: string;
  bill_den: string;
  bill_huy: number;
  ly_do_bill_huy: string;
  quy_dau: number;
  menh_gia: Record<string, number>;
  ly_do_chenh_lech: string;
  tien_nop: number;
}

function tienTuKho(t: CaTien | undefined, quyDau: number): TienForm {
  const menhGia: Record<string, number> = {};
  for (const [k, v] of Object.entries(t?.menh_gia ?? {})) menhGia[k] = v ?? 0;
  return {
    tien_mat_pos: t?.tien_mat_pos ?? 0,
    the_pos: t?.the_pos ?? 0,
    chuyen_khoan_pos: t?.chuyen_khoan_pos ?? 0,
    vi_khac_pos: t?.vi_khac_pos ?? 0,
    hoan_tien_pos: t?.hoan_tien_pos ?? 0,
    hoan_tien_mat: t?.hoan_tien_mat ?? 0,
    so_hoa_don: t?.so_hoa_don ?? 0,
    bill_tu: t?.bill_tu ?? "",
    bill_den: t?.bill_den ?? "",
    bill_huy: t?.bill_huy ?? 0,
    ly_do_bill_huy: t?.ly_do_bill_huy ?? "",
    quy_dau: t?.quy_dau ?? quyDau,
    menh_gia: menhGia,
    ly_do_chenh_lech: t?.ly_do_chenh_lech ?? "",
    tien_nop: t?.tien_nop ?? 0,
  };
}

const khoaNhap = (id: string) => `vive_ca_tien_${id}`;

function docNhapTien(id: string): TienForm | null {
  try {
    const raw = window.localStorage.getItem(khoaNhap(id));
    return raw ? (JSON.parse(raw) as TienForm) : null;
  } catch {
    return null;
  }
}

function mucDaLam(m: CaMucChecklist, v: GiaTriChecklist | undefined): boolean {
  if (m.kieu === "tich" || m.kieu === "anh") return v === true || (typeof v === "string" && v !== "");
  if (m.kieu === "so") return typeof v === "number";
  return typeof v === "string" && v.trim() !== "";
}

/** Đồng hồ "Còn sửa được mm:ss" trong 15 phút sau khi hoàn tất. */
function DongHoSua({ moc, onHet }: { moc: string; onHet: () => void }) {
  const [giay, setGiay] = useState(() => giayConSua(moc));
  useEffect(() => {
    const t = window.setInterval(() => {
      const g = giayConSua(moc);
      setGiay(g);
      if (g <= 0) {
        window.clearInterval(t);
        onHet();
      }
    }, 1000);
    return () => window.clearInterval(t);
  }, [moc, onHet]);
  if (giay <= 0) return null;
  return (
    <p role="timer" className="m-0 rounded-[12px] bg-vang-nhat px-3 py-2 text-[14px] font-medium">
      Còn sửa được <span className="tabular-nums font-semibold">{phutGiay(giay)}</span>
    </p>
  );
}

const LOP_NUT_CHINH =
  "min-h-[52px] px-7 rounded-full bg-den text-trang text-[16px] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed";
const LOP_NUT_PHU =
  "min-h-[48px] px-6 rounded-full bg-trang border border-vien text-den text-[15px] font-semibold cursor-pointer disabled:opacity-50";

interface Props {
  phieu: CaPhieu;
  hn: HomNayCa;
  onVe: () => void;
  /** Tải lại dữ liệu Hôm nay sau khi phiếu đổi. */
  onDoi: () => Promise<void>;
  /** Lập phiếu mới thay phiếu đã khóa. */
  onLapLai: () => void;
  /** Bước 02 phiếu Mở ca (#194 gắn màn đếm): số sản phẩm đã đếm; chưa có màn đếm thì bỏ trống. */
  soDaDem?: number;
  /** Bước 02: mở màn đếm hàng. Chưa truyền thì nút "Bắt đầu đếm" tạm khóa, ghi "Sắp có". */
  onBatDauDem?: () => void;
  /** Bước 02: nội dung thêm dưới dòng đếm (vd tóm tắt các dòng đã đếm). */
  khoiDem?: React.ReactNode;
  /** Màn đếm đang mở (nút đổi thành "Thu gọn"). */
  dangDem?: boolean;
}

/** Khối 1 bước của phiếu Mở ca: số to ("01"), tiêu đề, chip trạng thái. */
function KhoiBuoc({
  so,
  tieuDe,
  xong,
  children,
}: {
  so: string;
  tieuDe: string;
  xong: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-label={`${so} · ${tieuDe}`}
      className="rounded-[20px] bg-kem p-4 md:p-5 flex flex-col gap-3"
    >
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="text-[32px] leading-none font-bold text-oliu tabular-nums">
          {so}
        </span>
        <h2 className="m-0 flex-1 text-[17px] font-semibold text-den">{tieuDe}</h2>
        <Chip chip={xong ? "xong" : "chua_lam"} />
      </div>
      {children}
    </section>
  );
}

export function PhieuCa({
  phieu,
  hn,
  onVe,
  onDoi,
  onLapLai,
  soDaDem,
  onBatDauDem,
  khoiDem,
  dangDem,
}: Props) {
  const coTien = phieu.loai !== "mo_ca";
  const tenPhieu = TEN_PHIEU[phieu.loai];
  const cuaToi = phieu.nguoi_lap === hn.toi.id;
  const laNhap = phieu.trang_thai === "nhap";

  const [, setNhip] = useState(0);
  const conSua = phieuConSua(phieu, hn.toi.id);
  const moc = cuaToi ? mocDongHo(phieu) : null;

  const [muc, setMuc] = useState<CaMucChecklist[] | null>(null);
  const [checklist, setChecklist] = useState<Record<string, GiaTriChecklist>>(phieu.checklist);
  const [vatTu, setVatTu] = useState<VatTuPhieu>(() => chuanHoaVatTu(phieu.vat_tu));
  const [ghiChu, setGhiChu] = useState(phieu.ghi_chu ?? "");
  const [tien, setTien] = useState<TienForm>(() => {
    const daLuu = hn.tien[phieu.id];
    if (!daLuu && laNhap && cuaToi) {
      const nhap = docNhapTien(phieu.id);
      if (nhap) return nhap;
    }
    return tienTuKho(daLuu, coTien ? quyDauGoiY(hn.phieu, hn.tien, phieu.id) : 0);
  });
  const [loi, setLoi] = useState<string | null>(null);
  const [baoXong, setBaoXong] = useState<string | null>(null);
  const [dangGui, setDangGui] = useState(false);
  const [moBaoLech, setMoBaoLech] = useState(false);
  const [lyDoLech, setLyDoLech] = useState("");

  useEffect(() => {
    let huy = false;
    (async () => {
      const kq = await actionMucChecklist(await layTokenNhanVien(), phieu.loai);
      if (huy) return;
      if (kq.ok) setMuc(kq.data);
      else setLoi(kq.loi);
    })();
    return () => {
      huy = true;
    };
  }, [phieu.loai]);

  // Tự lưu nháp: checklist, vật tư, ghi chú lên server; tiền giữ ở máy cho tới khi hoàn tất
  // (server chỉ nhận tiền khi lệch két đã có lý do).
  const daDoi = useRef(false);
  useEffect(() => {
    if (!laNhap || !cuaToi || !daDoi.current) return;
    const t = window.setTimeout(async () => {
      await actionLuuNhapPhieu(await layTokenNhanVien(), phieu.id, {
        checklist,
        vat_tu: vatTu,
        ghi_chu: ghiChu,
      });
    }, 900);
    return () => window.clearTimeout(t);
  }, [checklist, vatTu, ghiChu, laNhap, cuaToi, phieu.id]);
  useEffect(() => {
    if (!laNhap || !cuaToi || !daDoi.current) return;
    try {
      window.localStorage.setItem(khoaNhap(phieu.id), JSON.stringify(tien));
    } catch {
      /* máy đầy bộ nhớ: bỏ qua nháp */
    }
  }, [tien, laNhap, cuaToi, phieu.id]);

  const doi = () => {
    daDoi.current = true;
    setBaoXong(null);
  };
  const datTien = <K extends keyof TienForm>(k: K, v: TienForm[K]) => {
    doi();
    setTien((t) => ({ ...t, [k]: v }));
  };
  const datMuc = (id: number, v: GiaTriChecklist) => {
    doi();
    setChecklist((c) => ({ ...c, [String(id)]: v }));
  };

  const datVatTu = (vt: CaVatTu, sua: GiaTriVatTu) => {
    doi();
    setVatTu((c) => ({ ...c, [String(vt.id)]: { ...c[String(vt.id)], ...sua } }));
  };
  const coVatTu = phieu.loai !== "giao_ca" && hn.vatTu.length > 0;
  const loiVT = coVatTu ? loiVatTu(hn.vatTu, vatTu) : null;

  const tinh = useMemo(() => {
    const tienMatThuc = tienMatTuMenhGia(tien.menh_gia);
    const lech =
      chenhLechKet({
        tien_mat_thuc: tienMatThuc,
        quy_dau: tien.quy_dau,
        tien_mat_pos: tien.tien_mat_pos,
        hoan_tien_mat: tien.hoan_tien_mat,
      }) ?? 0;
    return {
      doanhThu: tongDoanhThuCa(tien),
      tienMatThuc,
      tienMatSo: tien.quy_dau + tien.tien_mat_pos - tien.hoan_tien_mat,
      lech,
      quyBanGiao: tienMatThuc - tien.tien_nop,
    };
  }, [tien]);

  const thieu = (muc ?? []).filter((m) => m.bat_buoc && !mucDaLam(m, checklist[String(m.id)]));
  const duMuc = muc !== null && thieu.length === 0;

  /** Kiểm ở máy trước khi gửi (server kiểm lại). */
  const kiemTien = (): string | null => {
    if (!coTien) return null;
    if (tien.hoan_tien_mat > tien.hoan_tien_pos) return "Hoàn tiền mặt không lớn hơn tổng hoàn tiền";
    if (tien.bill_huy > 0 && !tien.ly_do_bill_huy.trim()) return "Hủy bill cần ghi lý do";
    if (tinh.lech !== 0 && !tien.ly_do_chenh_lech.trim()) return "Két lệch, cần ghi lý do chênh lệch";
    if (tien.tien_nop > tinh.tienMatThuc) return "Tiền nộp không lớn hơn tiền mặt đếm được";
    return null;
  };

  const gui = async () => {
    if (dangGui) return;
    setLoi(null);
    setBaoXong(null);
    const loiTruoc = loiVT ?? kiemTien();
    if (loiTruoc) return setLoi(loiTruoc);
    setDangGui(true);
    try {
      const token = await layTokenNhanVien();
      const buoc: Array<() => Promise<KetQuaCa<unknown>>> = [
        () =>
          actionLuuNhapPhieu(token, phieu.id, { checklist, vat_tu: vatTu, ghi_chu: ghiChu }),
      ];
      if (coTien) {
        buoc.push(() =>
          actionLuuTien(token, phieu.id, {
            tien_mat_pos: tien.tien_mat_pos,
            the_pos: tien.the_pos,
            chuyen_khoan_pos: tien.chuyen_khoan_pos,
            vi_khac_pos: tien.vi_khac_pos,
            hoan_tien_pos: tien.hoan_tien_pos,
            hoan_tien_mat: tien.hoan_tien_mat,
            so_hoa_don: tien.so_hoa_don,
            bill_tu: tien.bill_tu,
            bill_den: tien.bill_den,
            bill_huy: tien.bill_huy,
            ly_do_bill_huy: tien.ly_do_bill_huy,
            quy_dau: tien.quy_dau,
            menh_gia: tien.menh_gia,
            ly_do_chenh_lech: tien.ly_do_chenh_lech,
            tien_nop: tien.tien_nop,
            quy_ban_giao: tinh.quyBanGiao,
          }),
        );
      } else {
        buoc.push(() => actionLuuTien(token, phieu.id, { quy_dau: tien.quy_dau }));
      }
      if (laNhap) {
        buoc.push(() =>
          phieu.loai === "giao_ca"
            ? actionGiaoCa(token, phieu.id)
            : actionHoanTatPhieu(token, phieu.id),
        );
      }
      for (const b of buoc) {
        const kq = await b();
        if (!kq.ok) {
          setLoi(kq.loi);
          if (kq.ma === "qua_15_phut") await onDoi();
          return;
        }
      }
      try {
        window.localStorage.removeItem(khoaNhap(phieu.id));
      } catch {
        /* bỏ qua */
      }
      daDoi.current = false;
      await onDoi();
      setBaoXong(
        laNhap
          ? phieu.loai === "giao_ca"
            ? "Đã giao ca. Chờ người nhận đăng nhập và bấm Nhận ca."
            : `Đã hoàn tất ${tenPhieu.toLowerCase()}.`
          : "Đã lưu sửa.",
      );
    } finally {
      setDangGui(false);
    }
  };

  const nhan = async (lech: boolean) => {
    if (dangGui) return;
    setLoi(null);
    if (lech && !lyDoLech.trim()) return setLoi("Báo lệch cần ghi lý do");
    setDangGui(true);
    const token = await layTokenNhanVien();
    const kq = lech
      ? await actionBaoLech(token, phieu.id, lyDoLech)
      : await actionNhanCa(token, phieu.id);
    setDangGui(false);
    if (!kq.ok) return setLoi(kq.loi);
    setMoBaoLech(false);
    await onDoi();
    setBaoXong(lech ? "Đã báo lệch. Quản lý sẽ xem lại." : "Đã nhận ca.");
  };

  const choToiNhan = phieu.trang_thai === "cho_nhan" && !cuaToi;
  const ten = (id: string | null) => (id ? (hn.tenNguoi[id] ?? "Nhân viên") : "");
  const p = phieu.id.slice(0, 8);

  /** Bước 02 (mở ca) / khối Đếm hàng (giao ca, kết ca): nút mở màn đếm + tóm tắt. */
  const noiDungDem = (
    <>
      <div className="flex flex-wrap items-center gap-3 rounded-[14px] bg-trang p-3">
        <div className="flex-1 min-w-[150px] text-[15px]">
          <div className="font-medium">Đếm hàng trên quầy</div>
          {soDaDem !== undefined && (
            <div className="text-[14px] text-xam">Đã đếm {soDaDem} sản phẩm</div>
          )}
        </div>
        <button
          type="button"
          disabled={!onBatDauDem}
          onClick={onBatDauDem}
          aria-expanded={onBatDauDem ? Boolean(dangDem) : undefined}
          className={LOP_NUT_PHU}
        >
          {dangDem ? "Thu gọn" : "Bắt đầu đếm"}
        </button>
        {!onBatDauDem && <span className="text-[13px] text-xam">Sắp có</span>}
      </div>
      {khoiDem}
    </>
  );

  const dsChecklist =
      muc === null ? (
        <p className="m-0 text-[14px] text-xam">Đang tải…</p>
      ) : (
        <ul className="m-0 p-0 list-none flex flex-col gap-2">
          {muc.map((m) => {
            const id = `muc-${p}-${m.id}`;
            const v = checklist[String(m.id)];
            if (m.kieu === "ghi_chu") {
              return (
                <li key={m.id} className="rounded-[14px] bg-trang p-3">
                  <OChu
                    id={id}
                    nhan={m.noi_dung}
                    nhieuDong
                    batBuoc={m.bat_buoc}
                    giaTri={typeof v === "string" ? v : ""}
                    onDoi={(c) => datMuc(m.id, c)}
                  />
                </li>
              );
            }
            if (m.kieu === "so") {
              return (
                <li key={m.id} className="rounded-[14px] bg-trang p-3">
                  <OSo
                    id={id}
                    nhan={m.noi_dung + (m.bat_buoc ? " *" : "")}
                    hauTo=""
                    giaTri={typeof v === "number" ? v : 0}
                    onDoi={(so) => datMuc(m.id, so)}
                  />
                </li>
              );
            }
            return (
              <li key={m.id}>
                <label
                  htmlFor={id}
                  className="flex items-center gap-3 min-h-[52px] rounded-[14px] bg-trang px-3 py-2 cursor-pointer"
                >
                  <input
                    id={id}
                    type="checkbox"
                    checked={v === true}
                    onChange={(e) => datMuc(m.id, e.target.checked)}
                    className="w-6 h-6 shrink-0 accent-den"
                  />
                  <span className="text-[15px] leading-snug flex-1">
                    {m.noi_dung}
                    {m.bat_buoc && <span className="text-bat-buoc"> *</span>}
                    {m.kieu === "anh" && (
                      <span className="block text-[12px] text-xam">
                        Tải ảnh lên app: sắp có. Tạm chụp bằng máy, tích khi đã chụp.
                      </span>
                    )}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      );

  const dsVatTu = (
    <ul className="m-0 p-0 list-none grid gap-2 md:grid-cols-2 md:items-start">
      {hn.vatTu.map((vt) => {
        const gt = vatTu[String(vt.id)];
        const oGhiChu = vatTuCanGhiChu(vt, gt) && (
          <OChu
            id={`vt-ghi-chu-${p}-${vt.id}`}
            nhan={vt.kieu === "khac" ? "Ghi món nào sắp hết" : "Loại nào sắp hết?"}
            batBuoc
            giaTri={gt?.ghi_chu ?? ""}
            onDoi={(c) => datVatTu(vt, { ghi_chu: c })}
          />
        );
        if (vt.kieu === "khac") {
          return (
            <li key={vt.id} className="flex flex-col gap-2 rounded-[14px] bg-trang p-2 pl-3">
              <label
                htmlFor={`vt-khac-${p}-${vt.id}`}
                className="flex items-center gap-3 min-h-[44px] cursor-pointer"
              >
                <input
                  id={`vt-khac-${p}-${vt.id}`}
                  type="checkbox"
                  data-vat-tu="khac"
                  checked={gt?.co === true}
                  onChange={(e) => datVatTu(vt, { co: e.target.checked })}
                  className="w-6 h-6 shrink-0 accent-den"
                />
                <span className="text-[15px]">Có món khác sắp hết</span>
              </label>
              {oGhiChu}
            </li>
          );
        }
        return (
          <li key={vt.id} className="flex flex-col gap-2 rounded-[14px] bg-trang p-2 pl-3">
            <div className="flex items-center gap-2">
              <span className="flex-1 text-[15px]">{vt.ten}</span>
              <div role="group" aria-label={vt.ten} className="flex gap-1">
                {MUC_VAT_TU.map((mv) => {
                  const chon = gt?.muc === mv.so;
                  return (
                    <button
                      key={mv.so}
                      type="button"
                      aria-pressed={chon}
                      onClick={() => datVatTu(vt, { muc: mv.so })}
                      className={`min-h-[44px] min-w-[60px] px-2 rounded-[10px] text-[14px] font-medium border cursor-pointer ${
                        chon
                          ? mv.so === 2
                            ? "bg-be border-be text-den"
                            : mv.so === 1
                              ? "bg-vang-nhat border-soi text-den"
                              : "bg-loi-nen border-loi-vien text-loi"
                          : "bg-trang border-vien text-xam"
                      }`}
                    >
                      {mv.nhan}
                    </button>
                  );
                })}
              </div>
            </div>
            {oGhiChu}
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-2 px-1">
        <button
          type="button"
          onClick={onVe}
          className="self-start min-h-[44px] pr-3 text-[15px] text-xam hover:text-den cursor-pointer"
        >
          ← Hôm nay
        </button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="m-0 text-[24px] font-bold">{tenPhieu}</h1>
          <Chip chip={chipCuaPhieu(phieu)} />
        </div>
        <p className="m-0 text-[14px] text-xam">
          {ten(phieu.nguoi_lap)} · bắt đầu {gioPhutVN(phieu.bat_dau_luc)}
          {phieu.hoan_tat_luc &&
            ` · ${phieu.loai === "giao_ca" ? "giao" : "xong"} ${gioPhutVN(phieu.hoan_tat_luc)}`}
          {phieu.nguoi_nhan &&
            phieu.nhan_luc &&
            ` · ${ten(phieu.nguoi_nhan)} ${phieu.trang_thai === "bao_lech" ? "báo lệch" : "nhận"} ${gioPhutVN(phieu.nhan_luc)}`}
        </p>
        {phieu.trang_thai === "bao_lech" && phieu.ly_do_lech && (
          <p className="m-0 rounded-[12px] bg-loi-nen border border-loi-vien px-3 py-2 text-[14px] text-loi">
            Lý do lệch: {phieu.ly_do_lech}
          </p>
        )}
        {moc && conSua && <DongHoSua moc={moc} onHet={() => setNhip((n) => n + 1)} />}
        {!laNhap && cuaToi && !conSua && (
          <p className="m-0 rounded-[12px] bg-kem px-3 py-2 text-[14px] text-xam">
            {phieu.loai === "giao_ca" && phieu.trang_thai !== "cho_nhan"
              ? "Phiếu đã có người nhận, chỉ xem."
              : "Đã quá 15 phút, phiếu chỉ xem."}
          </p>
        )}
      </header>

      <fieldset disabled={!conSua || dangGui} className="m-0 p-0 border-none min-w-0 flex flex-col gap-4">
        {phieu.loai === "mo_ca" ? (
          <>
            <KhoiBuoc so="01" tieuDe="Checklist" xong={duMuc && !loiVT}>
              {dsChecklist}
              {coVatTu && (
                <div className="flex flex-col gap-2 pt-1">
                  <h3 className="m-0 text-[15px] font-semibold text-den">Vật tư</h3>
                  {dsVatTu}
                </div>
              )}
            </KhoiBuoc>
            <KhoiBuoc so="02" tieuDe="Kiểm tra số lượng sản phẩm" xong={(soDaDem ?? 0) > 0}>
              {noiDungDem}
            </KhoiBuoc>
            <KhoiBuoc so="03" tieuDe="Nhập quỹ đầu ca" xong={!laNhap || tien.quy_dau > 0}>
              <OSo
                id={`quy-dau-${p}`}
                nhan="Quỹ tiền mặt đầu ca"
                giaTri={tien.quy_dau}
                onDoi={(so) => datTien("quy_dau", so)}
                goiY="Đếm tiền lẻ trong két lúc mở quầy."
              />
            </KhoiBuoc>
          </>
        ) : (
          <>
            <Khoi tieuDe="Checklist">{dsChecklist}</Khoi>
            {coVatTu && <Khoi tieuDe="Vật tư">{dsVatTu}</Khoi>}
            {onBatDauDem && <Khoi tieuDe="Đếm hàng">{noiDungDem}</Khoi>}
          </>
        )}

        {coTien && (
          <div className="grid gap-4 md:grid-cols-2 md:items-start">
            <Khoi tieuDe="Theo POS">
              <p className="m-0 text-[13px] text-xam">
                Chép số từ báo cáo POS của ca này (từ lần giao ca gần nhất).
              </p>
              <OSo id={`pos-tm-${p}`} nhan="Tiền mặt" giaTri={tien.tien_mat_pos} onDoi={(s) => datTien("tien_mat_pos", s)} />
              <OSo id={`pos-the-${p}`} nhan="Thẻ" giaTri={tien.the_pos} onDoi={(s) => datTien("the_pos", s)} />
              <OSo id={`pos-ck-${p}`} nhan="Chuyển khoản / QR" giaTri={tien.chuyen_khoan_pos} onDoi={(s) => datTien("chuyen_khoan_pos", s)} />
              <OSo id={`pos-vi-${p}`} nhan="Ví / khác" giaTri={tien.vi_khac_pos} onDoi={(s) => datTien("vi_khac_pos", s)} />
              <OSo id={`pos-hoan-${p}`} nhan="Hoàn tiền (tổng)" giaTri={tien.hoan_tien_pos} onDoi={(s) => datTien("hoan_tien_pos", s)} />
              <OSo
                id={`pos-hoan-tm-${p}`}
                nhan="Trong đó hoàn bằng tiền mặt"
                giaTri={tien.hoan_tien_mat}
                onDoi={(s) => datTien("hoan_tien_mat", s)}
              />
              <DongTong nhan="Tổng doanh thu ca" soTien={tinh.doanhThu} nhanManh />
              <div className="grid grid-cols-3 gap-2">
                <OSo id={`pos-hd-${p}`} nhan="Số hóa đơn" hauTo="" giaTri={tien.so_hoa_don} onDoi={(s) => datTien("so_hoa_don", s)} />
                <OChu id={`pos-tu-${p}`} nhan="Bill từ" giaTri={tien.bill_tu} onDoi={(c) => datTien("bill_tu", c)} />
                <OChu id={`pos-den-${p}`} nhan="Bill đến" giaTri={tien.bill_den} onDoi={(c) => datTien("bill_den", c)} />
              </div>
              <OSo id={`pos-huy-${p}`} nhan="Số bill hủy" hauTo="" giaTri={tien.bill_huy} onDoi={(s) => datTien("bill_huy", s)} />
              {tien.bill_huy > 0 && (
                <OChu
                  id={`pos-ly-do-huy-${p}`}
                  nhan="Lý do hủy bill"
                  batBuoc
                  nhieuDong
                  giaTri={tien.ly_do_bill_huy}
                  onDoi={(c) => datTien("ly_do_bill_huy", c)}
                />
              )}
            </Khoi>

            <Khoi tieuDe="Đếm két">
              <OSo
                id={`quy-dau-${p}`}
                nhan="Quỹ đầu ca"
                giaTri={tien.quy_dau}
                onDoi={(s) => datTien("quy_dau", s)}
                goiY="Lấy từ quỹ bàn giao lần trước hoặc quỹ lúc mở ca."
              />
              <div className="flex flex-col gap-2">
                <span className="text-[14px] font-medium">Số tờ theo mệnh giá</span>
                {MENH_GIA_TIEN.map((mg) => {
                  const soTo = tien.menh_gia[String(mg)] ?? 0;
                  return (
                    <div key={mg} className="flex items-center gap-2">
                      <label htmlFor={`mg-${p}-${mg}`} className="w-[86px] text-[15px] tabular-nums">
                        {dinhDangTien(mg)}
                      </label>
                      <span className="text-xam" aria-hidden="true">×</span>
                      <input
                        id={`mg-${p}-${mg}`}
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        aria-label={`Số tờ ${dinhDangTien(mg)}`}
                        value={soTo === 0 ? "" : String(soTo)}
                        placeholder="0"
                        onChange={(e) =>
                          datTien("menh_gia", {
                            ...tien.menh_gia,
                            [String(mg)]: Number(e.target.value.replace(/\D/g, "").slice(0, 5)) || 0,
                          })
                        }
                        className="w-[76px] h-[48px] rounded-[12px] border-[1.5px] border-vien bg-trang px-2 text-[17px] text-center tabular-nums outline-none focus:border-den disabled:text-xam"
                      />
                      <span className="flex-1 text-right text-[15px] text-xam tabular-nums">
                        {dinhDangTien(mg * soTo)}đ
                      </span>
                    </div>
                  );
                })}
                <OSo
                  id={`mg-${p}-khac`}
                  nhan="Tiền lẻ khác"
                  giaTri={tien.menh_gia.khac ?? 0}
                  onDoi={(s) => datTien("menh_gia", { ...tien.menh_gia, khac: s })}
                />
              </div>
              <DongTong nhan="Tiền mặt thực đếm" soTien={tinh.tienMatThuc} nhanManh />
              <DongTong nhan="Tiền mặt theo sổ (quỹ đầu + POS − hoàn)" soTien={tinh.tienMatSo} />
              <DongTong nhan="Chênh lệch" soTien={tinh.lech} canhBao={tinh.lech !== 0} />
              {tinh.lech !== 0 && (
                <OChu
                  id={`ly-do-lech-${p}`}
                  nhan="Lý do chênh lệch"
                  batBuoc
                  nhieuDong
                  giaTri={tien.ly_do_chenh_lech}
                  onDoi={(c) => datTien("ly_do_chenh_lech", c)}
                />
              )}
              <OSo id={`nop-${p}`} nhan="Tiền nộp" giaTri={tien.tien_nop} onDoi={(s) => datTien("tien_nop", s)} />
              <DongTong
                nhan={phieu.loai === "ket_ca" ? "Quỹ để lại" : "Quỹ bàn giao"}
                soTien={Math.max(0, tinh.quyBanGiao)}
              />
            </Khoi>
          </div>
        )}

        <Khoi tieuDe={phieu.loai === "ket_ca" ? "Ghi chú cho sáng mai" : "Ghi chú"}>
          {phieu.loai === "giao_ca" && hn.soDonGiuHangCho !== null && (
            <p className="m-0 text-[14px]">
              Đơn giữ hàng đang chờ: <span className="font-semibold">{hn.soDonGiuHangCho}</span>
            </p>
          )}
          <OChu
            id={`ghi-chu-${p}`}
            nhan="Ghi chú"
            nhieuDong
            giaTri={ghiChu}
            onDoi={(c) => {
              doi();
              setGhiChu(c);
            }}
          />
        </Khoi>
      </fieldset>

      {loi && (
        <p role="alert" className="m-0 rounded-[14px] bg-loi-nen border border-loi-vien p-3 text-[15px] text-loi">
          {loi}
        </p>
      )}
      {baoXong && (
        <p role="status" className="m-0 rounded-[14px] bg-be p-3 text-[15px] font-medium">
          {baoXong}
        </p>
      )}

      {conSua && (
        <div className="flex flex-col gap-2">
          {laNhap && !duMuc && muc !== null && (
            <p className="m-0 text-[14px] text-xam">
              Còn {thieu.length} mục bắt buộc chưa làm.
            </p>
          )}
          <button type="button" onClick={gui} disabled={dangGui || !duMuc} className={LOP_NUT_CHINH}>
            {dangGui
              ? "Đang lưu…"
              : !laNhap
                ? "Lưu sửa"
                : phieu.loai === "giao_ca"
                  ? "Giao ca"
                  : `Hoàn tất ${tenPhieu.toLowerCase()}`}
          </button>
        </div>
      )}

      {choToiNhan && (
        <section aria-label="Nhận ca" className="rounded-[20px] border border-vien p-4 flex flex-col gap-3">
          <p className="m-0 text-[15px]">
            Kiểm két và quầy theo phiếu trên. Đúng thì nhận ca, sai thì báo lệch.
          </p>
          {moBaoLech && (
            <OChu
              id={`bao-lech-${p}`}
              nhan="Lý do báo lệch"
              batBuoc
              nhieuDong
              giaTri={lyDoLech}
              onDoi={setLyDoLech}
            />
          )}
          <div className="flex flex-wrap gap-2">
            {!moBaoLech ? (
              <>
                <button type="button" disabled={dangGui} onClick={() => nhan(false)} className={LOP_NUT_CHINH}>
                  Nhận ca
                </button>
                <button type="button" disabled={dangGui} onClick={() => setMoBaoLech(true)} className={LOP_NUT_PHU}>
                  Báo lệch
                </button>
              </>
            ) : (
              <>
                <button type="button" disabled={dangGui} onClick={() => nhan(true)} className={LOP_NUT_CHINH}>
                  Gửi báo lệch
                </button>
                <button
                  type="button"
                  disabled={dangGui}
                  onClick={() => {
                    setMoBaoLech(false);
                    setLoi(null);
                  }}
                  className={LOP_NUT_PHU}
                >
                  Thôi
                </button>
              </>
            )}
          </div>
        </section>
      )}

      {!laNhap && !conSua && cuaToi && (phieu.loai !== "giao_ca" || phieu.trang_thai === "bao_lech") && (
        <button type="button" onClick={onLapLai} className={`${LOP_NUT_PHU} self-start`}>
          Lập phiếu mới thay phiếu này
        </button>
      )}
    </div>
  );
}
