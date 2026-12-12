"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { layTokenNhanVien } from "@/lib/nhan-vien/auth";
import { TEN_PHIEU } from "@/lib/ca/hien-thi";
import {
  LOAI_PHIEU,
  type CaMucChecklist,
  type CaVatTu,
  type KieuMucChecklist,
  type KieuVatTu,
  type LoaiPhieu,
} from "@/lib/ca/types";
import { actionLuuGhiChuDauCa } from "../actions";
import { BaoLoi, BaoXong, LOP_NUT_CHINH, LOP_NUT_PHU, LOP_O_NHAP, Quay } from "../lich-su/KhungCa";
import { TaiKhoanNhanVien } from "./TaiKhoanNhanVien";
import {
  actionAnHienChecklist,
  actionAnHienVatTu,
  actionCaiDat,
  actionDoiThuTuChecklist,
  actionDoiThuTuVatTu,
  actionGhiChuNgay,
  actionLuuCauHinhSanPham,
  actionLuuChecklist,
  actionLuuVatTu,
  actionTimCauHinhSanPham,
  actionGuiMailNhacThu,
  type CaiDat,
  type SanPhamCauHinh,
} from "./actions";

const TEN_KIEU: Record<KieuMucChecklist, string> = {
  tich: "Ô tích",
  so: "Số",
  anh: "Ảnh",
  ghi_chu: "Ghi chú",
};
const KIEU_MUC = Object.keys(TEN_KIEU) as KieuMucChecklist[];
const TEN_KIEU_VT: Record<KieuVatTu, string> = { muc: "Đủ / Còn ít / Hết", khac: "Món khác (ô tích + ghi chú)" };

type Bao = (cau: string | null, laLoi?: boolean) => void;

function Khoi({ tieuDe, children }: { tieuDe: string; children: React.ReactNode }) {
  return (
    <section aria-label={tieuDe} className="rounded-[20px] border border-vien p-4 flex flex-col gap-3 min-w-0">
      <h2 className="m-0 text-[18px] font-bold">{tieuDe}</h2>
      {children}
    </section>
  );
}

function NutLenXuong({
  ten,
  onDoi,
  dau,
  cuoi,
}: {
  ten: string;
  onDoi: (h: -1 | 1) => void;
  dau: boolean;
  cuoi: boolean;
}) {
  return (
    <span className="flex gap-1">
      <button type="button" aria-label={`Lên: ${ten}`} disabled={dau} onClick={() => onDoi(-1)} className={`${LOP_NUT_PHU} w-[44px] px-0`}>
        ↑
      </button>
      <button type="button" aria-label={`Xuống: ${ten}`} disabled={cuoi} onClick={() => onDoi(1)} className={`${LOP_NUT_PHU} w-[44px] px-0`}>
        ↓
      </button>
    </span>
  );
}

// ===================== Checklist =====================

function DongChecklist({
  m,
  dau,
  cuoi,
  onDoi,
  bao,
}: {
  m: CaMucChecklist;
  dau: boolean;
  cuoi: boolean;
  onDoi: () => Promise<void>;
  bao: Bao;
}) {
  const [noiDung, setNoiDung] = useState(m.noi_dung);
  const [kieu, setKieu] = useState(m.kieu);
  const [batBuoc, setBatBuoc] = useState(m.bat_buoc);
  const daSua = noiDung !== m.noi_dung || kieu !== m.kieu || batBuoc !== m.bat_buoc;

  const chay = async (f: () => Promise<{ ok: boolean; loi?: string }>, cau: string) => {
    const kq = await f();
    if (!kq.ok) return bao(kq.loi ?? "Lỗi", true);
    await onDoi();
    bao(cau);
  };

  return (
    <li
      data-muc-checklist={m.id}
      className={`rounded-[14px] border border-vien p-3 flex flex-col gap-2 ${m.dang_dung ? "" : "opacity-60"}`}
    >
      <input
        type="text"
        value={noiDung}
        maxLength={300}
        onChange={(e) => setNoiDung(e.target.value)}
        aria-label={`Nội dung mục ${m.noi_dung}`}
        className={`${LOP_O_NHAP} w-full`}
      />
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={kieu}
          onChange={(e) => setKieu(e.target.value as KieuMucChecklist)}
          aria-label={`Kiểu mục ${m.noi_dung}`}
          className={LOP_O_NHAP}
        >
          {KIEU_MUC.map((k) => (
            <option key={k} value={k}>
              {TEN_KIEU[k]}
            </option>
          ))}
        </select>
        <label className="min-h-[44px] flex items-center gap-2 text-[14px] cursor-pointer">
          <input type="checkbox" checked={batBuoc} onChange={(e) => setBatBuoc(e.target.checked)} className="w-5 h-5" />
          Bắt buộc
        </label>
        <NutLenXuong
          ten={m.noi_dung}
          dau={dau}
          cuoi={cuoi}
          onDoi={(h) =>
            chay(async () => actionDoiThuTuChecklist(await layTokenNhanVien(), m.id, h), "Đã đổi thứ tự.")
          }
        />
        <button
          type="button"
          onClick={() =>
            chay(
              async () => actionAnHienChecklist(await layTokenNhanVien(), m.id, !m.dang_dung),
              m.dang_dung ? "Đã ẩn mục." : "Đã hiện mục.",
            )
          }
          className={LOP_NUT_PHU}
        >
          {m.dang_dung ? "Ẩn" : "Hiện"}
        </button>
        {daSua && (
          <button
            type="button"
            onClick={() =>
              chay(
                async () =>
                  actionLuuChecklist(await layTokenNhanVien(), {
                    id: m.id,
                    loai_phieu: m.loai_phieu,
                    noi_dung: noiDung,
                    kieu,
                    bat_buoc: batBuoc,
                  }),
                "Đã lưu mục.",
              )
            }
            className={LOP_NUT_CHINH}
          >
            Lưu
          </button>
        )}
        {!m.dang_dung && <span className="text-[13px] text-xam">Đang ẩn</span>}
      </div>
    </li>
  );
}

function ChecklistCaiDat({ ds, tai, bao }: { ds: CaMucChecklist[]; tai: () => Promise<void>; bao: Bao }) {
  const [loai, setLoai] = useState<LoaiPhieu>("mo_ca");
  const [moi, setMoi] = useState("");
  const [kieuMoi, setKieuMoi] = useState<KieuMucChecklist>("tich");
  const [batBuocMoi, setBatBuocMoi] = useState(true);
  const [dangGui, setDangGui] = useState(false);
  const nhom = ds.filter((m) => m.loai_phieu === loai).sort((a, b) => a.thu_tu - b.thu_tu || a.id - b.id);

  const them = async () => {
    setDangGui(true);
    try {
      const kq = await actionLuuChecklist(await layTokenNhanVien(), {
        loai_phieu: loai,
        noi_dung: moi,
        kieu: kieuMoi,
        bat_buoc: batBuocMoi,
      });
      if (!kq.ok) return bao(kq.loi, true);
      setMoi("");
      await tai();
      bao(`Đã thêm mục vào ${TEN_PHIEU[loai]}.`);
    } finally {
      setDangGui(false);
    }
  };

  return (
    <Khoi tieuDe="Checklist">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Loại phiếu">
        {LOAI_PHIEU.map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={l === loai}
            onClick={() => setLoai(l)}
            className={`min-h-[44px] px-4 rounded-full text-[14px] font-semibold border cursor-pointer ${
              l === loai ? "bg-den text-trang border-den" : "bg-trang text-den border-vien"
            }`}
          >
            {TEN_PHIEU[l]}
          </button>
        ))}
      </div>
      <ul className="m-0 p-0 list-none flex flex-col gap-2">
        {nhom.map((m, i) => (
          <DongChecklist
            key={`${m.id}-${m.noi_dung}-${m.kieu}-${m.bat_buoc}`}
            m={m}
            dau={i === 0}
            cuoi={i === nhom.length - 1}
            onDoi={tai}
            bao={bao}
          />
        ))}
      </ul>
      <form
        aria-label="Thêm mục checklist"
        onSubmit={(e) => {
          e.preventDefault();
          void them();
        }}
        className="flex flex-wrap items-center gap-2 rounded-[14px] bg-kem p-3"
      >
        <input
          type="text"
          value={moi}
          maxLength={300}
          onChange={(e) => setMoi(e.target.value)}
          placeholder="Nội dung mục mới"
          aria-label="Nội dung mục mới"
          className={`${LOP_O_NHAP} flex-1 min-w-[200px]`}
        />
        <select
          value={kieuMoi}
          onChange={(e) => setKieuMoi(e.target.value as KieuMucChecklist)}
          aria-label="Kiểu mục mới"
          className={LOP_O_NHAP}
        >
          {KIEU_MUC.map((k) => (
            <option key={k} value={k}>
              {TEN_KIEU[k]}
            </option>
          ))}
        </select>
        <label className="min-h-[44px] flex items-center gap-2 text-[14px] cursor-pointer">
          <input type="checkbox" checked={batBuocMoi} onChange={(e) => setBatBuocMoi(e.target.checked)} className="w-5 h-5" />
          Bắt buộc
        </label>
        <button type="submit" disabled={dangGui || !moi.trim()} className={LOP_NUT_CHINH}>
          Thêm mục
        </button>
      </form>
    </Khoi>
  );
}

// ===================== Vật tư =====================

function DongVatTu({
  v,
  dau,
  cuoi,
  onDoi,
  bao,
}: {
  v: CaVatTu;
  dau: boolean;
  cuoi: boolean;
  onDoi: () => Promise<void>;
  bao: Bao;
}) {
  const [ten, setTen] = useState(v.ten);
  const [donVi, setDonVi] = useState(v.don_vi ?? "");
  const [ghiChu, setGhiChu] = useState(v.ghi_chu_khi_thieu);
  const [kieu, setKieu] = useState<KieuVatTu>(v.kieu);
  const daSua = ten !== v.ten || donVi !== (v.don_vi ?? "") || ghiChu !== v.ghi_chu_khi_thieu || kieu !== v.kieu;

  const chay = async (f: () => Promise<{ ok: boolean; loi?: string }>, cau: string) => {
    const kq = await f();
    if (!kq.ok) return bao(kq.loi ?? "Lỗi", true);
    await onDoi();
    bao(cau);
  };

  return (
    <li data-vat-tu-cai-dat={v.id} className={`rounded-[14px] border border-vien p-3 flex flex-col gap-2 ${v.dang_dung ? "" : "opacity-60"}`}>
      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          value={ten}
          maxLength={100}
          onChange={(e) => setTen(e.target.value)}
          aria-label={`Tên vật tư ${v.ten}`}
          className={`${LOP_O_NHAP} flex-1 min-w-[160px]`}
        />
        <input
          type="text"
          value={donVi}
          maxLength={30}
          onChange={(e) => setDonVi(e.target.value)}
          placeholder="Đơn vị"
          aria-label={`Đơn vị ${v.ten}`}
          className={`${LOP_O_NHAP} w-[110px]`}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select value={kieu} onChange={(e) => setKieu(e.target.value as KieuVatTu)} aria-label={`Kiểu ${v.ten}`} className={LOP_O_NHAP}>
          {(Object.keys(TEN_KIEU_VT) as KieuVatTu[]).map((k) => (
            <option key={k} value={k}>
              {TEN_KIEU_VT[k]}
            </option>
          ))}
        </select>
        <label className="min-h-[44px] flex items-center gap-2 text-[14px] cursor-pointer">
          <input type="checkbox" checked={ghiChu} onChange={(e) => setGhiChu(e.target.checked)} className="w-5 h-5" />
          Ghi chú khi thiếu
        </label>
        <NutLenXuong
          ten={v.ten}
          dau={dau}
          cuoi={cuoi}
          onDoi={(h) => chay(async () => actionDoiThuTuVatTu(await layTokenNhanVien(), v.id, h), "Đã đổi thứ tự.")}
        />
        <button
          type="button"
          onClick={() =>
            chay(
              async () => actionAnHienVatTu(await layTokenNhanVien(), v.id, !v.dang_dung),
              v.dang_dung ? "Đã ẩn vật tư." : "Đã hiện vật tư.",
            )
          }
          className={LOP_NUT_PHU}
        >
          {v.dang_dung ? "Ẩn" : "Hiện"}
        </button>
        {daSua && (
          <button
            type="button"
            onClick={() =>
              chay(
                async () =>
                  actionLuuVatTu(await layTokenNhanVien(), {
                    id: v.id,
                    ten,
                    don_vi: donVi || null,
                    ghi_chu_khi_thieu: ghiChu,
                    kieu,
                  }),
                "Đã lưu vật tư.",
              )
            }
            className={LOP_NUT_CHINH}
          >
            Lưu
          </button>
        )}
      </div>
    </li>
  );
}

function VatTuCaiDat({ ds, tai, bao }: { ds: CaVatTu[]; tai: () => Promise<void>; bao: Bao }) {
  const [ten, setTen] = useState("");
  const [donVi, setDonVi] = useState("");
  const sx = [...ds].sort((a, b) => a.thu_tu - b.thu_tu || a.id - b.id);
  const them = async () => {
    const kq = await actionLuuVatTu(await layTokenNhanVien(), {
      ten,
      don_vi: donVi || null,
      ghi_chu_khi_thieu: false,
      kieu: "muc",
    });
    if (!kq.ok) return bao(kq.loi, true);
    setTen("");
    setDonVi("");
    await tai();
    bao("Đã thêm vật tư.");
  };
  return (
    <Khoi tieuDe="Vật tư">
      <ul className="m-0 p-0 list-none flex flex-col gap-2">
        {sx.map((v, i) => (
          <DongVatTu
            key={`${v.id}-${v.ten}-${v.don_vi}-${v.kieu}-${v.ghi_chu_khi_thieu}`}
            v={v}
            dau={i === 0}
            cuoi={i === sx.length - 1}
            onDoi={tai}
            bao={bao}
          />
        ))}
      </ul>
      <form
        aria-label="Thêm vật tư"
        onSubmit={(e) => {
          e.preventDefault();
          void them();
        }}
        className="flex flex-wrap items-center gap-2 rounded-[14px] bg-kem p-3"
      >
        <input
          type="text"
          value={ten}
          maxLength={100}
          onChange={(e) => setTen(e.target.value)}
          placeholder="Tên vật tư mới"
          aria-label="Tên vật tư mới"
          className={`${LOP_O_NHAP} flex-1 min-w-[160px]`}
        />
        <input
          type="text"
          value={donVi}
          maxLength={30}
          onChange={(e) => setDonVi(e.target.value)}
          placeholder="Đơn vị"
          aria-label="Đơn vị vật tư mới"
          className={`${LOP_O_NHAP} w-[110px]`}
        />
        <button type="submit" disabled={!ten.trim()} className={LOP_NUT_CHINH}>
          Thêm vật tư
        </button>
      </form>
    </Khoi>
  );
}

// ===================== Sản phẩm =====================

function DongSanPham({ sp, bao }: { sp: SanPhamCauHinh; bao: Bao }) {
  const [soKe, setSoKe] = useState(sp.cauHinh.so_chuan_ke === null ? "" : String(sp.cauHinh.so_chuan_ke));
  const [heSo, setHeSo] = useState(String(sp.cauHinh.so_cai_moi_don_vi_pos));
  const [chuLuc, setChuLuc] = useState(sp.cauHinh.nhom_chu_luc);
  const [ghiChu, setGhiChu] = useState(sp.cauHinh.ghi_chu ?? "");
  const [dangGui, setDangGui] = useState(false);

  const luu = async () => {
    const so = soKe.trim() === "" ? null : Number(soKe);
    const hs = Number(heSo);
    if ((so !== null && (!Number.isInteger(so) || so < 0)) || !Number.isInteger(hs) || hs < 1)
      return bao("Số chuẩn kệ là số nguyên ≥ 0, hệ số quy đổi là số nguyên ≥ 1", true);
    setDangGui(true);
    try {
      const kq = await actionLuuCauHinhSanPham(await layTokenNhanVien(), {
        san_pham_id: sp.id,
        so_chuan_ke: so,
        so_cai_moi_don_vi_pos: hs,
        nhom_chu_luc: chuLuc,
        ghi_chu: ghiChu || null,
      });
      if (!kq.ok) return bao(kq.loi, true);
      bao(`Đã lưu cấu hình ${sp.ten}.`);
    } finally {
      setDangGui(false);
    }
  };

  return (
    <li data-san-pham-cau-hinh={sp.id} className="rounded-[14px] border border-vien p-3 flex flex-col gap-2">
      <p className="m-0 text-[14px]">
        <b>{sp.nhan}</b> · {sp.ten}
        {sp.quy_cach && <span className="text-xam"> · {sp.quy_cach}</span>}
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-[13px] text-xam">
          Số chuẩn kệ
          <input
            type="text"
            inputMode="numeric"
            value={soKe}
            onChange={(e) => setSoKe(e.target.value.replace(/\D/g, ""))}
            className={`${LOP_O_NHAP} w-[110px] h-[48px]`}
          />
        </label>
        <label className="flex flex-col gap-1 text-[13px] text-xam">
          Cái / 1 đơn vị POS
          <input
            type="text"
            inputMode="numeric"
            value={heSo}
            onChange={(e) => setHeSo(e.target.value.replace(/\D/g, ""))}
            className={`${LOP_O_NHAP} w-[110px] h-[48px]`}
          />
        </label>
        {sp.goiYQuyDoi && String(sp.goiYQuyDoi) !== heSo && (
          <button type="button" onClick={() => setHeSo(String(sp.goiYQuyDoi))} className={LOP_NUT_PHU}>
            Gợi ý: {sp.goiYQuyDoi}
          </button>
        )}
        <label className="min-h-[44px] flex items-center gap-2 text-[14px] cursor-pointer">
          <input type="checkbox" checked={chuLuc} onChange={(e) => setChuLuc(e.target.checked)} className="w-5 h-5" />
          Nhóm chủ lực
        </label>
      </div>
      <input
        type="text"
        value={ghiChu}
        maxLength={500}
        onChange={(e) => setGhiChu(e.target.value)}
        placeholder="Ghi chú"
        aria-label={`Ghi chú ${sp.ten}`}
        className={`${LOP_O_NHAP} w-full`}
      />
      <button type="button" onClick={luu} disabled={dangGui} className={`${LOP_NUT_CHINH} self-start`}>
        Lưu
      </button>
    </li>
  );
}

function SanPhamCaiDat({ bao }: { bao: Bao }) {
  const [q, setQ] = useState("");
  const [ds, setDs] = useState<SanPhamCauHinh[]>([]);
  const tim = async () => {
    const kq = await actionTimCauHinhSanPham(await layTokenNhanVien(), q);
    if (!kq.ok) return bao(kq.loi, true);
    setDs(kq.data);
    if (kq.data.length === 0) bao("Không tìm thấy sản phẩm.");
  };
  return (
    <Khoi tieuDe="Sản phẩm">
      <form
        aria-label="Tìm sản phẩm"
        onSubmit={(e) => {
          e.preventDefault();
          void tim();
        }}
        className="flex flex-wrap gap-2"
      >
        <input
          type="search"
          value={q}
          maxLength={100}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Gõ tên nhãn hoặc sản phẩm"
          aria-label="Tìm sản phẩm"
          className={`${LOP_O_NHAP} flex-1 min-w-[200px]`}
        />
        <button type="submit" disabled={q.trim().length < 2} className={LOP_NUT_PHU}>
          Tìm
        </button>
      </form>
      <ul className="m-0 p-0 list-none flex flex-col gap-2">
        {ds.map((sp) => (
          <DongSanPham key={sp.id} sp={sp} bao={bao} />
        ))}
      </ul>
    </Khoi>
  );
}

// ===================== Ghi chú đầu ca =====================

function GhiChuDauCa({ homNay, bao }: { homNay: string; bao: Bao }) {
  const [ngay, setNgay] = useState(homNay);
  const [ghiChu, setGhiChu] = useState<string | null>(null);
  const [dangGui, setDangGui] = useState(false);

  useEffect(() => {
    let huy = false;
    void (async () => {
      const kq = await actionGhiChuNgay(await layTokenNhanVien(), ngay);
      if (!huy && kq.ok) setGhiChu(kq.data.ghiChu ?? "");
    })();
    return () => {
      huy = true;
    };
  }, [ngay]);

  const luu = async () => {
    setDangGui(true);
    try {
      const kq = await actionLuuGhiChuDauCa(await layTokenNhanVien(), ghiChu || null, ngay);
      if (!kq.ok) return bao(kq.loi, true);
      bao("Đã lưu ghi chú đầu ca.");
    } finally {
      setDangGui(false);
    }
  };

  return (
    <Khoi tieuDe="Ghi chú đầu ca">
      <label className="flex flex-col gap-1 text-[13px] text-xam self-start">
        Ngày
        <input
          type="date"
          value={ngay}
          onChange={(e) => {
            setGhiChu(null);
            setNgay(e.target.value);
          }}
          className={LOP_O_NHAP}
        />
      </label>
      <textarea
        value={ghiChu ?? ""}
        disabled={ghiChu === null}
        maxLength={4000}
        rows={4}
        onChange={(e) => setGhiChu(e.target.value)}
        aria-label="Ghi chú đầu ca"
        placeholder="KM đang chạy, việc giao hôm nay…"
        className="w-full rounded-[12px] border-[1.5px] border-vien bg-trang p-3 text-[16px] outline-none focus:border-den"
      />
      <button type="button" onClick={luu} disabled={dangGui || ghiChu === null} className={`${LOP_NUT_CHINH} self-start`}>
        Lưu ghi chú
      </button>
    </Khoi>
  );
}

// ===================== Màn Cài đặt =====================

export function CaiDatMan({ onKhongQuyen }: { onKhongQuyen: () => void }) {
  const [cd, setCd] = useState<CaiDat | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [bao, setBao] = useState<string | null>(null);

  const tai = useCallback(async () => {
    const kq = await actionCaiDat(await layTokenNhanVien());
    if (!kq.ok) {
      if (kq.ma === "khong_quyen") return onKhongQuyen();
      return setLoi(kq.loi);
    }
    setCd(kq.data);
  }, [onKhongQuyen]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void tai();
  }, [tai]);

  const baoCau: Bao = (cau, laLoi) => {
    if (laLoi) {
      setLoi(cau);
      setBao(null);
    } else {
      setBao(cau);
      setLoi(null);
    }
  };

  if (!cd) return loi ? <BaoLoi loi={loi} /> : <Quay />;

  return (
    <div className="flex flex-col gap-4 min-w-0">
      <div className="sticky top-2 z-10 flex flex-col gap-2">
        <BaoLoi loi={loi} />
        <BaoXong bao={bao} />
      </div>
      <ChecklistCaiDat ds={cd.checklist} tai={tai} bao={baoCau} />
      <VatTuCaiDat ds={cd.vatTu} tai={tai} bao={baoCau} />
      <SanPhamCaiDat bao={baoCau} />
      <GhiChuDauCa homNay={cd.homNay} bao={baoCau} />
      <Khoi tieuDe="Tài khoản nhân viên">
        <TaiKhoanNhanVien onKhongQuyen={onKhongQuyen} bao={baoCau} />
      </Khoi>
      <Khoi tieuDe="Email nhắc đóng ca">
        <GuiMailThu bao={baoCau} />
      </Khoi>
      <Khoi tieuDe="Lịch trực">
        <p className="m-0 text-[14px] text-xam">Xếp lịch mở ca / kết ca theo tuần.</p>
        <Link href="/nhan-vien/ca?m=lich" className={`${LOP_NUT_PHU} self-start inline-flex items-center`}>
          Mở lịch trực
        </Link>
      </Khoi>
    </div>
  );
}

/** BOD 12/12: gửi 1 mail nhắc mẫu tới chính mình để kiểm khoá Resend trên máy chủ. */
function GuiMailThu({ bao }: { bao: Bao }) {
  const [dangGui, setDangGui] = useState(false);
  const gui = async () => {
    setDangGui(true);
    const kq = await actionGuiMailNhacThu(await layTokenNhanVien());
    setDangGui(false);
    if (!kq.ok) return bao(kq.loi, true);
    bao(
      kq.data.dev
        ? `Máy chủ chưa có khoá Resend: chưa gửi thật (chỉ lưu bản xem trước).`
        : `Đã gửi mail thử tới ${kq.data.to}. Kiểm tra hộp thư (cả mục Spam).`,
      kq.data.dev,
    );
  };
  return (
    <>
      <p className="m-0 text-[14px] text-xam">
        21:15 hệ thống tự nhắc người chưa đóng ca. Bấm để gửi 1 mail mẫu tới email của bạn (không gửi ai khác).
      </p>
      <button type="button" onClick={gui} disabled={dangGui} className={`${LOP_NUT_PHU} self-start`}>
        {dangGui ? "Đang gửi…" : "Gửi mail nhắc thử cho tôi"}
      </button>
    </>
  );
}
