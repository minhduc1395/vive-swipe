"use client";

import { useCallback, useEffect, useState } from "react";
import { layTokenNhanVien, type PhienNhanVien } from "@/lib/nhan-vien/auth";
import { TEN_PHIEU, gioPhutVN } from "@/lib/ca/hien-thi";
import { ngayNgan } from "@/lib/ca/lich-truc";
import { TEN_CHE_DO_DEM, TEN_CHIEU, TEN_LOAI_LOI } from "@/lib/ca/nhap-hang";
import { LOAI_LICH_SU, TEN_LOAI_LICH_SU, type LoaiLichSu, type MucLichSu } from "@/lib/ca/quan-ly/tinh";
import { gomLichSu, type NhomLichSu } from "@/lib/ca/quan-ly/gom-lich-su";
import { LOP_MAU, TEN_MAU, THU_TU_MAU, mauLichSu } from "@/lib/ca/quan-ly/mau-lich-su";
import type { CheDoDem, ChieuXuatNhap, LoaiHangLoi, LoaiPhieu } from "@/lib/ca/types";
import { ChipThu } from "../HomNay";
import { actionLichSu, type LichSu, type LocLichSu } from "./actions";
import { BaoLoi, KhungCa, LOP_NUT_PHU, LOP_O_NHAP, Quay } from "./KhungCa";
import { NhatKySua, TEN_TRANG_THAI, XemPhieu } from "./XemPhieu";

function kieuMuc(m: MucLichSu): string {
  switch (m.loai) {
    case "phieu":
      return TEN_PHIEU[m.kieu as LoaiPhieu] ?? m.kieu;
    case "dem":
      return `Đếm ${TEN_CHE_DO_DEM[m.kieu as CheDoDem] ?? m.kieu}`;
    case "ra_ke":
    case "nhan":
      return TEN_CHIEU[m.kieu as ChieuXuatNhap] ?? m.kieu;
    case "loi":
      return `Hàng lỗi · ${TEN_LOAI_LOI[m.kieu as LoaiHangLoi] ?? m.kieu}`;
  }
}

function DongLichSu({
  m,
  ls,
  onMoPhieu,
  trongNhom = false,
}: {
  m: MucLichSu;
  ls: LichSu;
  onMoPhieu: (id: string) => void;
  /** Dòng con trong nhóm đã mở: nền trắng để tách khỏi nền nhóm. */
  trongNhom?: boolean;
}) {
  const mau = mauLichSu(m);
  const [moNhatKy, setMoNhatKy] = useState(false);
  const gach = m.biThay || m.daHuy;
  const noiDung = (
    <>
      <span className="font-semibold">{kieuMuc(m)}</span>
      {m.sanPhamId && (
        <>
          {" · "}
          {ls.tenSp[m.sanPhamId] ?? m.sanPhamId} · <b>{m.soLuong}</b>
        </>
      )}
      {m.trangThai && <> · {TEN_TRANG_THAI[m.trangThai] ?? m.trangThai}</>}
    </>
  );
  return (
    <li
      data-lich-su={m.loai}
      data-bi-thay={gach ? "1" : undefined}
      data-mau={mau}
      className={`rounded-[14px] border border-vien border-l-[6px] ${LOP_MAU[mau].vien} ${
        trongNhom ? "bg-trang" : LOP_MAU[mau].nen
      } p-3 flex flex-col gap-1 text-[14px]`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xam tabular-nums">{gioPhutVN(m.luc)}</span>
        <span className={gach ? "line-through text-xam" : ""}>{noiDung}</span>
        {m.laThu && <ChipThu />}
        {m.biThay && <span className="text-[12px] text-xam">(đã có bản mới)</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-xam">
        <span>{ls.ten[m.nguoi] ?? "Nhân viên"}</span>
        {m.ghiChu && <span className="break-words min-w-0">· {m.ghiChu}</span>}
        {m.loai === "loi" &&
          m.anh.map((a) =>
            ls.linkAnh[a] ? (
              <a key={a} href={ls.linkAnh[a]} target="_blank" rel="noreferrer" className="underline text-den">
                Xem ảnh
              </a>
            ) : null,
          )}
      </div>
      {m.thieu && m.thieu.length > 0 && (
        <p data-lich-su-thieu className="m-0 text-[13px] text-loi">
          {m.thieu.join(" · ")}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {m.loai === "phieu" && (
          <button type="button" onClick={() => onMoPhieu(m.id)} className={LOP_NUT_PHU}>
            Xem phiếu
          </button>
        )}
        {ls.laQuanTri && m.loai !== "phieu" && (
          <button type="button" onClick={() => setMoNhatKy((x) => !x)} className={LOP_NUT_PHU}>
            {moNhatKy ? "Ẩn nhật ký sửa" : "Nhật ký sửa"}
          </button>
        )}
      </div>
      {moNhatKy && m.bang !== "ca_phieu" && <NhatKySua bang={m.bang} id={m.id} />}
    </li>
  );
}

/** Nhóm cùng người + loại + ngày (BOD 12/12): thu gọn 1 dòng, bấm mở chi tiết. */
function DongNhom({
  nhom,
  ls,
  onMoPhieu,
}: {
  nhom: NhomLichSu;
  ls: LichSu;
  onMoPhieu: (id: string) => void;
}) {
  const [mo, setMo] = useState(false);
  const m0 = nhom.muc[0];
  const soDong = nhom.muc.length;
  const gioDau = gioPhutVN(nhom.dau);
  const gioCuoi = gioPhutVN(nhom.cuoi);
  const soLuong =
    nhom.soSanPham === soDong
      ? `${soDong} sản phẩm`
      : nhom.soSanPham > 0
        ? `${soDong} dòng · ${nhom.soSanPham} sản phẩm`
        : `${soDong} dòng`;
  return (
    <li
      data-nhom-lich-su={m0.loai}
      data-mau={mauLichSu(m0)}
      className={`rounded-[14px] border border-vien border-l-[6px] ${LOP_MAU[mauLichSu(m0)].vien} ${
        LOP_MAU[mauLichSu(m0)].nen
      } flex flex-col text-[14px]`}
    >
      <button
        type="button"
        aria-expanded={mo}
        onClick={() => setMo((x) => !x)}
        className="min-h-[44px] w-full p-3 flex flex-col gap-1 text-left rounded-[14px]"
      >
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-xam tabular-nums">{gioDau === gioCuoi ? gioDau : `${gioDau}–${gioCuoi}`}</span>
          <span>
            <span className="font-semibold">{kieuMuc(m0)}</span> · <b data-so-dong>{soLuong}</b>
          </span>
          {m0.laThu && <ChipThu />}
        </span>
        <span className="flex flex-wrap items-center gap-2 text-[13px] text-xam w-full">
          <span>{ls.ten[m0.nguoi] ?? "Nhân viên"}</span>
          {nhom.soBiThay > 0 && <span>· {nhom.soBiThay} dòng đã có bản mới</span>}
          <span className="ml-auto font-semibold text-den">{mo ? "Thu gọn" : "Xem chi tiết"}</span>
        </span>
      </button>
      {mo && (
        <ul aria-label={`Chi tiết ${kieuMuc(m0)}`} className="m-0 px-3 pb-3 list-none flex flex-col gap-2">
          {nhom.muc.map((m) => (
            <DongLichSu key={`${m.bang}-${m.id}`} m={m} ls={ls} onMoPhieu={onMoPhieu} trongNhom />
          ))}
        </ul>
      )}
    </li>
  );
}

/** Chú thích màu: chỉ các loại có trong danh sách đang xem. */
function ChuThichMau({ muc }: { muc: readonly MucLichSu[] }) {
  const coMat = new Set(muc.map(mauLichSu));
  const ds = THU_TU_MAU.filter((x) => coMat.has(x));
  if (ds.length === 0) return null;
  return (
    <ul aria-label="Chú thích màu" className="m-0 px-1 p-0 list-none flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-xam">
      {ds.map((x) => (
        <li key={x} className="flex items-center gap-1.5">
          <span aria-hidden className={`inline-block w-3 h-3 rounded-full ${LOP_MAU[x].cham}`} />
          {TEN_MAU[x]}
        </li>
      ))}
    </ul>
  );
}

function ManLichSu({ phien }: { phien: PhienNhanVien }) {
  const laQuanTriMay = phien.vaiTro === "quan_tri";
  const [loc, setLoc] = useState<LocLichSu>({});
  const [ls, setLs] = useState<LichSu | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [dangTai, setDangTai] = useState(false);
  const [phieuMo, setPhieuMo] = useState<string | null>(null);

  const tai = useCallback(async (l: LocLichSu) => {
    setDangTai(true);
    try {
      const kq = await actionLichSu(await layTokenNhanVien(), l);
      if (!kq.ok) return setLoi(kq.loi);
      setLoi(null);
      setLs(kq.data);
    } finally {
      setDangTai(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void tai({});
  }, [tai]);

  if (!ls) return loi ? <BaoLoi loi={loi} /> : <Quay />;

  const theoNgay = new Map<string, MucLichSu[]>();
  for (const m of ls.muc) {
    const ds = theoNgay.get(m.ngay) ?? [];
    ds.push(m);
    theoNgay.set(m.ngay, ds);
  }
  const ngay = [...theoNgay.keys()].sort((a, b) => b.localeCompare(a));
  const moPhieu = (id: string) => {
    setPhieuMo(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="flex flex-col gap-4 min-w-0">
      {ls.laQuanTri && laQuanTriMay ? (
        <form
          aria-label="Lọc lịch sử"
          onSubmit={(e) => {
            e.preventDefault();
            void tai(loc);
          }}
          className="grid grid-cols-2 items-end gap-2 md:flex md:flex-wrap"
        >
          <label className="min-w-0 flex flex-col gap-1 text-[13px] text-xam">
            Từ ngày
            <input
              type="date"
              value={loc.tu ?? ls.tu}
              onChange={(e) => setLoc((l) => ({ ...l, tu: e.target.value }))}
              className={`${LOP_O_NHAP} w-full min-w-0 md:w-auto`}
            />
          </label>
          <label className="min-w-0 flex flex-col gap-1 text-[13px] text-xam">
            Đến ngày
            <input
              type="date"
              value={loc.den ?? ls.den}
              onChange={(e) => setLoc((l) => ({ ...l, den: e.target.value }))}
              className={`${LOP_O_NHAP} w-full min-w-0 md:w-auto`}
            />
          </label>
          <label className="min-w-0 flex flex-col gap-1 text-[13px] text-xam">
            Người
            <select
              value={loc.nguoi ?? ""}
              onChange={(e) => setLoc((l) => ({ ...l, nguoi: e.target.value }))}
              className={`${LOP_O_NHAP} w-full min-w-0 md:w-auto`}
            >
              <option value="">Tất cả</option>
              {ls.nhanVien.map((nv) => (
                <option key={nv.id} value={nv.id}>
                  {nv.ten}
                  {nv.laThu ? " (THỬ)" : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0 flex flex-col gap-1 text-[13px] text-xam">
            Loại
            <select
              value={loc.loai ?? ""}
              onChange={(e) => setLoc((l) => ({ ...l, loai: e.target.value as LoaiLichSu | "" }))}
              className={`${LOP_O_NHAP} w-full min-w-0 md:w-auto`}
            >
              <option value="">Tất cả</option>
              {LOAI_LICH_SU.map((x) => (
                <option key={x} value={x}>
                  {TEN_LOAI_LICH_SU[x]}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={dangTai} className={`${LOP_NUT_PHU} col-span-2 md:col-span-1`}>
            {dangTai ? "Đang lọc…" : "Lọc"}
          </button>
        </form>
      ) : (
        <p className="m-0 px-1 text-[14px] text-xam" data-khoang-staff>
          7 ngày gần nhất ({ngayNgan(ls.tu)} – {ngayNgan(ls.den)}). Chỉ xem.
        </p>
      )}
      <BaoLoi loi={loi} />

      {phieuMo && <XemPhieu id={phieuMo} laQuanTri={ls.laQuanTri} toiId={ls.toiId} onDong={() => setPhieuMo(null)} />}

      {ngay.length > 0 && <ChuThichMau muc={ls.muc} />}

      {ngay.length === 0 ? (
        <p className="m-0 px-1 text-[15px] text-xam">Không có gì trong khoảng này.</p>
      ) : (
        ngay.map((n) => (
          <section key={n} aria-label={`Ngày ${ngayNgan(n)}`} className="flex flex-col gap-2">
            <h2 className="m-0 px-1 text-[16px] font-semibold">{ngayNgan(n)}</h2>
            <ul className="m-0 p-0 list-none flex flex-col gap-2">
              {gomLichSu(theoNgay.get(n)!).map((d) =>
                d.loai === "nhom" ? (
                  <DongNhom key={d.nhom.khoa} nhom={d.nhom} ls={ls} onMoPhieu={moPhieu} />
                ) : (
                  <DongLichSu key={`${d.muc.bang}-${d.muc.id}`} m={d.muc} ls={ls} onMoPhieu={moPhieu} />
                ),
              )}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

export function LichSuClient() {
  return <KhungCa tieuDe="Lịch sử" mucDuoi="lich-su">{(phien) => <ManLichSu phien={phien} />}</KhungCa>;
}
