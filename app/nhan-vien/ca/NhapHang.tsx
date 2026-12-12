"use client";

import { useSanPhamCa } from "./san-pham-ca";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { anhKhoMediaTheoMa, duongDanAnh } from "@/lib/anh";
import { layTokenNhanVien } from "@/lib/nhan-vien/auth";
import { giayConSua } from "@/lib/ca/tinh";
import { linkAnhDrive } from "@/lib/ca/anh";
import { nenAnh } from "@/lib/ca/nen-anh";
import { gioPhutVN, phutGiay } from "@/lib/ca/hien-thi";
import { dongDeTinh } from "@/lib/ca/tai-khoan-thu";
import { ChipThu } from "./HomNay";
import {
  TEN_LOAI_LOI,
  danhSachDaNhap,
  docSoLuong,
  dongConSua,
  dongCuaMan,
  donViDem,
  lanNhapCuoi,
  nhacDonVi,
  soSanPhamDaDem,
  tenNoiNhap,
  timSanPhamNhap,
  type CheDoNhap,
  type DongNhapToiThieu,
} from "@/lib/ca/nhap-hang";
import { HANG_LOI_CAN_ANH, LOAI_HANG_LOI, type BangDong } from "@/lib/ca/types";
import { raKeVuotKho, tonCua, type TonHangSp } from "@/lib/ca/ton-hang";
import type { SanPham } from "@/lib/data/types";
import {
  actionDongHomNay,
  actionTenNguoi,
  actionNhapLanMoi,
  actionSuaDong,
  actionTaiAnhCa,
  actionThemDong,
  actionUrlAnhCa,
  type KetQuaCa,
} from "./actions";

type Dong = DongNhapToiThieu & { anh_path?: string | null; so_hoa_don?: string | null; ghi_chu?: string | null };


const LOP_NUT_CHINH =
  "min-h-[52px] px-6 rounded-full bg-den text-trang text-[16px] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed";
const LOP_NUT_PHU =
  "min-h-[48px] px-5 rounded-full bg-trang border border-vien text-den text-[15px] font-semibold cursor-pointer disabled:opacity-50";
const LOP_CHIP = "min-h-[44px] px-4 rounded-full text-[15px] font-semibold cursor-pointer border";

/** Nén ảnh bằng canvas thành JPEG ≤ 300 KB (giảm cỡ / chất lượng tới khi vừa). */
/** Ảnh thẻ: kho media theo barcode (như trang khách), thiếu thì ảnh trong data; lỗi thì ô trống. */
function nguonAnh(sp: Pick<SanPham, "anh" | "barcode">): string | null {
  const theoMa = sp.barcode ? anhKhoMediaTheoMa(sp.barcode) : null;
  return duongDanAnh(theoMa ?? sp.anh, "nho");
}

export function AnhSp({ sp, co }: { sp: Pick<SanPham, "anh" | "barcode"> | undefined; co: number }) {
  const [hong, setHong] = useState(false);
  const src = sp ? nguonAnh(sp) : null;
  return src && !hong ? (
    <Image
      src={src}
      alt=""
      width={co}
      height={co}
      onError={() => setHong(true)}
      className="shrink-0 rounded-[10px] bg-trang object-contain"
      style={{ width: co, height: co }}
    />
  ) : (
    <span aria-hidden="true" className="shrink-0 rounded-[10px] bg-be" style={{ width: co, height: co }} />
  );
}

function XemAnh({ duongDan }: { duongDan: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [loi, setLoi] = useState(false);
  const xem = async () => {
    const kq = await actionUrlAnhCa(await layTokenNhanVien(), duongDan);
    if (kq.ok && kq.data) setUrl(kq.data);
    else setLoi(true);
  };
  // Ảnh mới nằm trên Google Drive: mở link ở tab mới
  const drive = linkAnhDrive(duongDan);
  if (drive)
    return (
      <a
        href={drive}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center min-h-[44px] px-3 text-[14px] underline"
      >
        Xem ảnh
      </a>
    );
  if (url)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="Ảnh hàng lỗi" className="w-[120px] h-auto rounded-[10px]" />;
  return (
    <button type="button" onClick={xem} className="min-h-[44px] px-3 text-[14px] underline cursor-pointer">
      {loi ? "Không mở được ảnh" : "Xem ảnh"}
    </button>
  );
}

interface Props {
  /** Bảng và nơi nhập mặc định. */
  cheDo: CheDoNhap;
  /** Người đang đăng nhập. */
  toi: { id: string; vaiTro: string };
  /** Id tài khoản thử (#206): dòng của họ gắn chip "THỬ"; quản trị mặc định không tính vào số tổng. */
  idThu?: string[];
  /** Mở từ phiếu ca: dòng đếm gắn phiếu này. */
  phieuId?: string;
  /** Chỉ hiện tóm tắt "Đã nhập" (phiếu chưa bấm Bắt đầu đếm). */
  thuGon?: boolean;
  /** Báo số sản phẩm đã đếm (dòng mới nhất) cho phiếu. */
  onSoDaDem?: (so: number) => void;
  /** Tồn hiện tại (#207): khối nhập hiện "Quầy: N · Kho: M"; Lấy ra kệ > Kho thì bắt ghi chú. */
  ton?: ReadonlyMap<string, TonHangSp>;
  /** Gọi sau khi lưu xong 1 dòng (màn Tồn hàng tải lại số). */
  onDaLuu?: () => void;
}

/**
 * Màn nhập 1 sản phẩm (BOD 08/12, dùng chung cho Đếm hàng, Lấy ra kệ, Nhận hàng, Hàng lỗi):
 * gõ nhãn → chọn sản phẩm → tự đếm, nhập số (để trống) → hộp xác nhận → mới lưu 1 dòng.
 */
export function NhapHang({ cheDo, toi, idThu, phieuId, thuGon, onSoDaDem, ton, onDaLuu }: Props) {
  const { sanPham: SAN_PHAM, spTheoId: SP_THEO_ID } = useSanPhamCa();
  const bang: BangDong = cheDo.bang;
  const [noi, setNoi] = useState<CheDoNhap["noi"]>(cheDo.noi);
  const che = useMemo(() => ({ bang, noi }) as CheDoNhap, [bang, noi]);
  const [ds, setDs] = useState<Dong[]>([]);
  const [tenNguoi, setTenNguoi] = useState<Record<string, string>>({});
  const [q, setQ] = useState("");
  const [chon, setChon] = useState<SanPham | null>(null);
  const [so, setSo] = useState("");
  const [sua, setSua] = useState<{ dong: Dong; lanMoi: boolean } | null>(null);
  const [hoi, setHoi] = useState(false);
  const [anh, setAnh] = useState<{ duongDan: string; xem: string } | null>(null);
  const [dangTaiAnh, setDangTaiAnh] = useState(false);
  const [ghiChu, setGhiChu] = useState("");
  const [loi, setLoi] = useState<string | null>(null);
  const [bao, setBao] = useState<string | null>(null);
  const [dangGui, setDangGui] = useState(false);
  const [, setNhip] = useState(0);
  const oTim = useRef<HTMLInputElement>(null);
  const oSo = useRef<HTMLInputElement>(null);

  const tai = useCallback(async () => {
    const token = await layTokenNhanVien();
    const kq = (await actionDongHomNay(token, bang)) as KetQuaCa<Dong[]>;
    if (!kq.ok) return setLoi(kq.loi);
    setDs(kq.data);
    // BOD 12/12: hiện ai nhập trên từng dòng
    const ids = [...new Set(kq.data.map((d) => d.nguoi))];
    if (ids.length === 0) return;
    const ten = await actionTenNguoi(token, ids);
    if (ten.ok) setTenNguoi(ten.data);
  }, [bang]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void tai();
  }, [tai]);

  // #206: quản trị thấy dòng thử trong danh sách; số tổng mặc định bỏ dòng thử ("Ẩn dữ liệu thử").
  // Tài khoản thử: số tổng tính trên dòng của chính nó.
  const [anThu, setAnThu] = useState(true);
  const tapThu = useMemo(() => new Set(idThu ?? []), [idThu]);
  const toiLaThu = tapThu.has(toi.id);
  const coDongThu = toi.vaiTro === "quan_tri" && ds.some((d) => tapThu.has(d.nguoi));
  const dsTinh = useMemo(
    () => (toiLaThu ? ds.filter((d) => tapThu.has(d.nguoi)) : dongDeTinh(ds, tapThu, false)),
    [ds, tapThu, toiLaThu],
  );
  const cuaMan = useMemo(() => dongCuaMan(ds, che, phieuId), [ds, che, phieuId]);
  const cuaManTinh = useMemo(
    () => dongCuaMan(anThu || toiLaThu ? dsTinh : ds, che, phieuId),
    [ds, dsTinh, anThu, toiLaThu, che, phieuId],
  );
  const daNhap = useMemo(() => danhSachDaNhap(cuaMan), [cuaMan]);
  const cuoi = useMemo(() => lanNhapCuoi(cuaMan), [cuaMan]);
  const goiY = useMemo(() => timSanPhamNhap(SAN_PHAM, q), [SAN_PHAM, q]);

  const soDaDem = useMemo(() => soSanPhamDaDem(cuaManTinh), [cuaManTinh]);
  useEffect(() => {
    onSoDaDem?.(soDaDem);
  }, [soDaDem, onSoDaDem]);

  // Đồng hồ "Còn sửa được mm:ss": chỉ chạy khi còn dòng sửa được
  const conDongSua = daNhap.some((d) => dongConSua(d.dong, toi.id, d.thayBoi !== null));
  useEffect(() => {
    if (!conDongSua) return;
    const t = window.setInterval(() => setNhip((n) => n + 1), 1000);
    return () => window.clearInterval(t);
  }, [conDongSua]);

  const soLuong = docSoLuong(so, bang);
  const donVi = chon ? donViDem(chon) : "sp";
  const canAnh = bang === "ca_hang_loi" && HANG_LOI_CAN_ANH.includes(noi as never);
  const tonChon = chon && ton ? tonCua(ton, chon.id) : null;
  // #207 mục 4: Lấy ra kệ nhiều hơn số trong Kho → cảnh báo vàng, bắt ghi chú
  const vuotKho =
    bang === "ca_xuat_nhap_kho" &&
    noi === "ra_ke" &&
    tonChon !== null &&
    soLuong !== null &&
    raKeVuotKho(soLuong, tonChon.kho);
  const duNhap =
    chon !== null &&
    soLuong !== null &&
    (!canAnh || anh !== null) &&
    !dangTaiAnh &&
    (!vuotKho || ghiChu.trim().length > 0);

  const boChon = () => {
    setChon(null);
    setSo("");
    setSua(null);
    setHoi(false);
    setAnh(null);
    setGhiChu("");
  };

  const chonSp = (sp: SanPham) => {
    boChon();
    setLoi(null);
    setBao(null);
    setChon(sp);
    window.setTimeout(() => oSo.current?.focus(), 0);
  };

  const moSua = (d: Dong, lanMoi: boolean) => {
    const sp = SP_THEO_ID.get(d.san_pham_id);
    if (!sp) return;
    boChon();
    setLoi(null);
    setBao(null);
    setChon(sp);
    setSo(String(d.so_luong));
    setSua({ dong: d, lanMoi });
    if (d.loai) setNoi(d.loai);
    if (d.anh_path && !lanMoi) setAnh({ duongDan: d.anh_path, xem: "" });
    setGhiChu(d.ghi_chu ?? "");
    window.setTimeout(() => oSo.current?.focus(), 0);
  };

  const doiSo = (delta: number) => {
    const hienTai = docSoLuong(so, "ca_dem_hang");
    if (hienTai === null) {
      if (delta > 0) setSo(String(Math.max(1, bang === "ca_dem_hang" ? 0 : 1)));
      return;
    }
    const min = bang === "ca_dem_hang" ? 0 : 1;
    setSo(String(Math.max(min, hienTai + delta)));
  };

  const chonAnh = async (file: File | undefined) => {
    if (!file) return;
    setLoi(null);
    setDangTaiAnh(true);
    try {
      const du = await nenAnh(file);
      const kq = await actionTaiAnhCa(await layTokenNhanVien(), du);
      if (!kq.ok) setLoi(kq.loi);
      else setAnh({ duongDan: kq.data.duongDan, xem: du });
    } catch (e) {
      setLoi(e instanceof Error ? e.message : "Không đọc được ảnh");
    } finally {
      setDangTaiAnh(false);
    }
  };

  const noiDung = () => {
    if (!chon || soLuong === null) return null;
    if (bang === "ca_dem_hang")
      return { phieu_id: phieuId ?? null, che_do: noi, san_pham_id: chon.id, so_luong: soLuong };
    if (bang === "ca_xuat_nhap_kho")
      return { chieu: noi, san_pham_id: chon.id, so_luong: soLuong, ghi_chu: ghiChu || null };
    return {
      san_pham_id: chon.id,
      so_luong: soLuong,
      loai: noi,
      anh_path: anh?.duongDan ?? null,
      so_hoa_don: null,
      ghi_chu: ghiChu || null,
    };
  };

  const luu = async () => {
    const nd = noiDung();
    if (!nd || dangGui) return;
    setDangGui(true);
    setLoi(null);
    const token = await layTokenNhanVien();
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const kq: KetQuaCa<unknown> = !sua
      ? await actionThemDong(token, bang, nd as any)
      : sua.lanMoi
        ? await actionNhapLanMoi(token, bang, sua.dong.id, nd as any)
        : await actionSuaDong(token, bang, sua.dong.id, nd as any);
    /* eslint-enable @typescript-eslint/no-explicit-any */
    setDangGui(false);
    setHoi(false);
    if (!kq.ok) {
      if (kq.ma === "qua_15_phut" && sua) setSua({ dong: sua.dong, lanMoi: true });
      setLoi(kq.loi);
      return;
    }
    setBao(`Đã lưu ${chon?.ten_hien_thi ?? ""}: ${soLuong} ${donVi}`);
    boChon();
    setQ("");
    onDaLuu?.();
    await tai();
    oTim.current?.focus();
  };

  const tenSp = (id: string) => SP_THEO_ID.get(id)?.ten_hien_thi ?? id;
  const dvSp = (id: string) => {
    const sp = SP_THEO_ID.get(id);
    return sp ? donViDem(sp) : "sp";
  };

  const dsDaNhap = (
    <section aria-label="Đã nhập" className="flex flex-col gap-2">
      <h3 className="m-0 text-[15px] font-semibold">
        Đã nhập {daNhap.length > 0 && <span className="text-xam font-normal">· {soDaDem} sản phẩm</span>}
      </h3>
      {coDongThu && (
        <label className="flex items-center gap-2 min-h-[44px] text-[14px] cursor-pointer self-start">
          <input
            type="checkbox"
            checked={anThu}
            onChange={(e) => setAnThu(e.target.checked)}
            className="w-5 h-5 accent-den"
          />
          Ẩn dữ liệu thử
        </label>
      )}
      {daNhap.length === 0 ? (
        <p className="m-0 text-[14px] text-xam">Chưa nhập sản phẩm nào.</p>
      ) : (
        <ul className="m-0 p-0 list-none flex flex-col gap-2">
          {daNhap.map(({ dong: d, thayBoi }) => {
            const conSua = dongConSua(d, toi.id, thayBoi !== null);
            const lanMoi =
              !thayBoi && !conSua && (d.nguoi === toi.id || toi.vaiTro === "quan_tri");
            const giay = conSua ? giayConSua(d.luc) : 0;
            return (
              <li
                key={d.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[14px] bg-trang p-3 text-[14px]"
              >
                <div className={`flex-1 min-w-[160px] ${thayBoi ? "line-through text-xam" : ""}`}>
                  <div className="font-medium">{tenSp(d.san_pham_id)}</div>
                  <div className="text-xam">
                    <span className="tabular-nums font-semibold text-den">
                      {d.so_luong} {dvSp(d.san_pham_id)}
                    </span>{" "}
                    · {gioPhutVN(d.luc)}
                    {tenNguoi[d.nguoi] && (
                      <>
                        {" · "}
                        <span data-nguoi-nhap>{tenNguoi[d.nguoi]}</span>
                      </>
                    )}
                    {d.loai && ` · ${TEN_LOAI_LOI[d.loai]}`}
                  </div>
                </div>
                {tapThu.has(d.nguoi) && <ChipThu />}
                {thayBoi && <span className="text-[13px] text-xam">Đã thay lúc {gioPhutVN(thayBoi.luc)}</span>}
                {conSua && (
                  <span className="rounded-full bg-vang-nhat px-2 py-1 text-[13px] font-medium">
                    Còn sửa được <span className="tabular-nums">{phutGiay(giay)}</span>
                  </span>
                )}
                {!thuGon && conSua && (
                  <button
                    type="button"
                    onClick={() => moSua(d, false)}
                    aria-label={`Sửa ${tenSp(d.san_pham_id)}`}
                    className={LOP_NUT_PHU}
                  >
                    Sửa
                  </button>
                )}
                {!thuGon && lanMoi && (
                  <button type="button" onClick={() => moSua(d, true)} className={LOP_NUT_PHU}>
                    Nhập lần mới
                  </button>
                )}
                {!thuGon && d.anh_path && <XemAnh duongDan={d.anh_path} />}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );

  if (thuGon) return daNhap.length > 0 ? dsDaNhap : null;

  // #207: bỏ chip Quầy / Kho / Kiểm kê (đếm dùng màn Đếm quầy / Kiểm kê kho điền sẵn)
  const dsNoi: Array<{ gt: CheDoNhap["noi"]; nhan: string }> =
    bang === "ca_hang_loi" ? LOAI_HANG_LOI.map((l) => ({ gt: l, nhan: TEN_LOAI_LOI[l] })) : [];

  return (
    <div className="flex flex-col gap-3">
      {dsNoi.length > 1 && (
        <div role="group" aria-label="Loại hàng lỗi" className="flex flex-wrap gap-2">
          {dsNoi.map((c) => (
            <button
              key={c.gt}
              type="button"
              aria-pressed={noi === c.gt}
              disabled={sua !== null}
              onClick={() => {
                setNoi(c.gt);
                setAnh(null);
              }}
              className={`${LOP_CHIP} ${noi === c.gt ? "bg-hong border-hong text-den" : "bg-trang border-vien text-den"}`}
            >
              {c.nhan}
            </button>
          ))}
        </div>
      )}

      {!chon && (
        <div className="flex flex-col gap-2">
          <label htmlFor={`tim-${bang}-${phieuId ?? "man"}`} className="text-[14px] font-medium">
            Gõ tên thương hiệu hoặc sản phẩm
          </label>
          <input
            ref={oTim}
            id={`tim-${bang}-${phieuId ?? "man"}`}
            type="search"
            autoComplete="off"
            value={q}
            placeholder="vd: lopoe, dermal avo"
            onChange={(e) => {
              setQ(e.target.value);
              setBao(null);
            }}
            className="h-[48px] w-full rounded-[12px] border-[1.5px] border-vien bg-trang px-3 text-[16px] outline-none focus:border-den"
          />
          {q.trim().length >= 2 && (
            <ul
              aria-label="Gợi ý sản phẩm"
              className="m-0 p-0 list-none flex flex-col gap-1 max-h-[420px] overflow-y-auto rounded-[14px] bg-trang"
            >
              {goiY.length === 0 && <li className="p-3 text-[14px] text-xam">Không thấy sản phẩm.</li>}
              {goiY.map((sp) => {
                const lan = cuoi.get(sp.id);
                return (
                  <li key={sp.id}>
                    <button
                      type="button"
                      onClick={() => chonSp(sp)}
                      className="w-full min-h-[64px] flex items-center gap-3 p-2 text-left rounded-[12px] hover:bg-kem cursor-pointer"
                    >
                      <AnhSp sp={sp} co={48} />
                      <span className="flex-1 min-w-0 flex flex-col">
                        <span className="text-[15px] font-medium leading-snug">{sp.ten_hien_thi}</span>
                        <span className="text-[13px] text-xam">
                          {sp.thuong_hieu}
                          {sp.quy_cach && ` · ${sp.quy_cach}`}
                        </span>
                        <span className="text-[13px] tabular-nums">{sp.barcode ?? "Chưa có barcode"}</span>
                      </span>
                      {lan && (
                        <span className="shrink-0 rounded-full bg-be px-2 py-1 text-[12px] font-medium">
                          {bang === "ca_dem_hang" ? "Đã đếm" : "Đã nhập"} {gioPhutVN(lan.luc)} · {lan.so_luong}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {chon && (
        <section aria-label="Khối nhập" className="flex flex-col gap-3 rounded-[16px] bg-trang p-3 md:p-4">
          <div className="flex items-start gap-3">
            <AnhSp sp={chon} co={88} />
            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <div className="text-[16px] font-semibold leading-snug">{chon.ten_hien_thi}</div>
              <div className="text-[13px] text-xam">
                {chon.thuong_hieu}
                {chon.quy_cach && ` · ${chon.quy_cach}`}
              </div>
              <div aria-label="Barcode" className="text-[22px] font-bold tabular-nums tracking-wide break-all">
                {chon.barcode ?? "Chưa có barcode"}
              </div>
            </div>
          </div>
          {tonChon && (
            <p className="m-0 text-[15px] font-medium" data-ton-hien-tai>
              Quầy: <span className="tabular-nums font-semibold">{tonChon.quay}</span> · Kho:{" "}
              <span className="tabular-nums font-semibold">{tonChon.kho}</span>
            </p>
          )}
          {sua && (
            <p className="m-0 text-[14px] text-xam">
              {sua.lanMoi
                ? `Nhập lần mới thay dòng lúc ${gioPhutVN(sua.dong.luc)} (dòng cũ giữ làm lịch sử).`
                : `Sửa dòng lúc ${gioPhutVN(sua.dong.luc)}.`}
            </p>
          )}
          <div className="flex flex-col gap-1">
            <label htmlFor={`so-${bang}-${phieuId ?? "man"}`} className="text-[14px] font-medium">
              Số lượng đếm được
            </label>
            <div className="flex items-center gap-2">
              <button type="button" aria-label="Bớt 1" onClick={() => doiSo(-1)} className="w-[52px] h-[52px] rounded-full border border-vien bg-trang text-[24px] cursor-pointer">
                −
              </button>
              <input
                ref={oSo}
                id={`so-${bang}-${phieuId ?? "man"}`}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                value={so}
                onChange={(e) => setSo(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="w-[110px] h-[52px] rounded-[12px] border-[1.5px] border-vien bg-trang px-2 text-[22px] text-center tabular-nums outline-none focus:border-den"
              />
              <button type="button" aria-label="Thêm 1" onClick={() => doiSo(1)} className="w-[52px] h-[52px] rounded-full border border-vien bg-trang text-[24px] cursor-pointer">
                +
              </button>
              <span className="text-[17px] font-semibold">{donVi}</span>
            </div>
            {nhacDonVi(donVi) && <p className="m-0 text-[14px] font-medium text-den">{nhacDonVi(donVi)}</p>}
            {bang !== "ca_dem_hang" && <p className="m-0 text-[13px] text-xam">Từ 1 trở lên.</p>}
          </div>

          {bang === "ca_hang_loi" && (
            <div className="flex flex-col gap-2">
              <label className="text-[14px] font-medium">
                Ảnh {canAnh ? <span className="text-bat-buoc">*</span> : "(không bắt buộc)"}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  aria-label="Chụp ảnh hàng lỗi"
                  onChange={(e) => void chonAnh(e.target.files?.[0])}
                  className="block mt-1 text-[14px] min-h-[44px]"
                />
              </label>
              {dangTaiAnh && <span className="text-[14px] text-xam">Đang tải ảnh…</span>}
              {anh?.xem && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={anh.xem} alt="Ảnh đã chụp" className="w-[120px] h-auto rounded-[10px]" />
              )}
              {anh && !anh.xem && <span className="text-[14px] text-xam">Đã có ảnh</span>}
            </div>
          )}
          {vuotKho && (
            <p data-canh-bao-ra-ke className="m-0 rounded-[12px] bg-vang-nhat border border-soi px-3 py-2 text-[14px] font-medium">
              Lấy ra kệ nhiều hơn số trong Kho ({tonChon?.kho ?? 0}). Ghi chú lý do để lưu.
            </p>
          )}
          {bang !== "ca_dem_hang" && (
            <label className="flex flex-col gap-1 text-[14px] font-medium">
              Ghi chú{vuotKho && <span className="text-bat-buoc"> *</span>}
              <input
                type="text"
                maxLength={300}
                value={ghiChu}
                onChange={(e) => setGhiChu(e.target.value)}
                className="h-[48px] rounded-[12px] border-[1.5px] border-vien bg-trang px-3 text-[16px] font-normal outline-none focus:border-den"
              />
            </label>
          )}

          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!duNhap || dangGui} onClick={() => setHoi(true)} className={LOP_NUT_CHINH}>
              Nhập
            </button>
            <button
              type="button"
              onClick={() => {
                boChon();
                oTim.current?.focus();
              }}
              className={LOP_NUT_PHU}
            >
              Chọn sản phẩm khác
            </button>
          </div>
        </section>
      )}

      {hoi && chon && soLuong !== null && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-den/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Xác nhận nhập"
            className="w-full max-w-[440px] rounded-[20px] bg-trang p-4 flex flex-col gap-3 text-den"
          >
            <h3 className="m-0 text-[18px] font-semibold">Xác nhận nhập</h3>
            <div className="flex items-start gap-3">
              <AnhSp sp={chon} co={72} />
              <div className="flex-1 min-w-0 flex flex-col gap-1">
                <div className="text-[15px] font-medium leading-snug">{chon.ten_hien_thi}</div>
                <div className="text-[20px] font-bold tabular-nums break-all">{chon.barcode ?? "Chưa có barcode"}</div>
              </div>
            </div>
            <div className="rounded-[14px] bg-kem p-3 text-[15px]">
              <div>
                Số lượng:{" "}
                <span className="text-[22px] font-bold tabular-nums">
                  {soLuong} {donVi}
                </span>
              </div>
              <div>Nơi: {tenNoiNhap(che)}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={dangGui} onClick={luu} className={LOP_NUT_CHINH}>
                {dangGui ? "Đang lưu…" : "Xác nhận lưu"}
              </button>
              <button type="button" disabled={dangGui} onClick={() => setHoi(false)} className={LOP_NUT_PHU}>
                Sửa lại
              </button>
            </div>
          </div>
        </div>
      )}

      {loi && (
        <p role="alert" className="m-0 rounded-[14px] bg-loi-nen border border-loi-vien p-3 text-[14px] text-loi">
          {loi}
        </p>
      )}
      {bao && (
        <p aria-live="polite" className="m-0 rounded-[14px] bg-be p-3 text-[14px] font-medium">
          {bao}
        </p>
      )}

      {dsDaNhap}
    </div>
  );
}
