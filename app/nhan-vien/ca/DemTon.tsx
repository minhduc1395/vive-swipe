"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SanPham } from "@/lib/data/types";
import { layTokenNhanVien } from "@/lib/nhan-vien/auth";
import { gioPhutVN } from "@/lib/ca/hien-thi";
import { ngayVN } from "@/lib/ca/tinh";
import { ngayNgan } from "@/lib/ca/lich-truc";
import { docSoLuong, donViDem, nhacDonVi, timSanPhamNhap } from "@/lib/ca/nhap-hang";
import {
  cauPhatSinh,
  lanDemTaiNoi,
  lanDemTrongNgay,
  tonCua,
  type NoiTon,
  type TonHangSp,
} from "@/lib/ca/ton-hang";
import {
  TIEN_TO_NHAP_DEM,
  banNhapDemCu,
  banNhapDemRong,
  boMaDem,
  danhSachDangDem,
  docBanNhapDem,
  khoaNhapDem,
  themMaDem,
  thuTuGoiYDem,
  tienDoDangDem,
  type BanNhapDem,
  type DemPhieu,
} from "@/lib/ca/dem-nhap";
import { useSanPhamCa } from "./san-pham-ca";
import { AnhSp } from "./NhapHang";
import { actionThemDong } from "./actions";


const LOP_NUT_CHINH =
  "min-h-[52px] px-6 rounded-full bg-den text-trang text-[16px] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed";
const LOP_NUT_PHU =
  "min-h-[48px] px-5 rounded-full bg-trang border border-vien text-den text-[15px] font-semibold cursor-pointer disabled:opacity-50";

export const TEN_DEM: Record<NoiTon, string> = { quay: "Đếm quầy", kho: "Kiểm kê kho" };

/** "hh:mm dd/MM" theo giờ VN. */
export function gioNgay(luc: string): string {
  return `${gioPhutVN(luc)} ${ngayNgan(ngayVN(luc))}`;
}

/**
 * Bản nhập tạm của 1 lần đếm, lưu ở máy (BOD 11/12): thoát ra chưa bấm Nhập vẫn còn số đã gõ,
 * mã đã thêm / bỏ và thứ tự danh sách. Bản cũ hơn 2 ngày tự dọn.
 */
export function useBanNhapDem(
  toiId: string,
  noi: NoiTon,
  phieuId: string | null | undefined,
  ngay: string,
): [BanNhapDem, (sua: (cu: BanNhapDem) => BanNhapDem) => void] {
  const khoa = khoaNhapDem(toiId, noi, phieuId, ngay);
  const [ban, setBan] = useState<BanNhapDem>(() => {
    try {
      return docBanNhapDem(window.localStorage.getItem(khoa)) ?? banNhapDemRong(ngay);
    } catch {
      return banNhapDemRong(ngay);
    }
  });
  useEffect(() => {
    try {
      for (let i = window.localStorage.length - 1; i >= 0; i--) {
        const k = window.localStorage.key(i);
        if (!k || !k.startsWith(TIEN_TO_NHAP_DEM) || k === khoa) continue;
        const cu = docBanNhapDem(window.localStorage.getItem(k));
        if (!cu || banNhapDemCu(cu, ngay)) window.localStorage.removeItem(k);
      }
    } catch {
      /* máy chặn localStorage: bỏ qua */
    }
  }, [khoa, ngay]);
  const doi = useCallback(
    (sua: (cu: BanNhapDem) => BanNhapDem) =>
      setBan((cu) => {
        const moi = sua(cu);
        try {
          window.localStorage.setItem(khoa, JSON.stringify(moi));
        } catch {
          /* máy chặn localStorage: vẫn giữ trong phiên */
        }
        return moi;
      }),
    [khoa],
  );
  return [ban, doi];
}

interface Props {
  noi: NoiTon;
  ton: ReadonlyMap<string, TonHangSp>;
  tenNguoi: Readonly<Record<string, string>>;
  /** Mở từ phiếu Mở ca / Giao ca / Kết ca: dòng đếm gắn phiếu này. */
  phieuId?: string;
  /** Tải lại tồn sau khi lưu. */
  onDaLuu: () => Promise<void> | void;
  /** Bản nhập tạm (từ `useBanNhapDem`). */
  ban: BanNhapDem;
  doiBan: (sua: (cu: BanNhapDem) => BanNhapDem) => void;
  /** BOD 12/12: mã người khác đã đếm trong ca hiện tại → chỉ xem, không đếm đè. */
  chiXem?: (id: string) => boolean;
  /** BOD 12/12: số đã đếm trong phiếu này (tiến độ, số đã nhập không bị phiếu sau che). */
  demPhieu?: DemPhieu;
}

/** Đếm quầy / Kiểm kê kho tự giữ bản nhập tạm (mở riêng từ Tồn hàng). */
export function DemTonRieng(
  props: Omit<Props, "ban" | "doiBan" | "phieuId"> & { toiId: string; ngay: string },
) {
  const [ban, doiBan] = useBanNhapDem(props.toiId, props.noi, null, props.ngay);
  return <DemTon {...props} ban={ban} doiBan={doiBan} />;
}

/**
 * Đếm quầy / Kiểm kê kho (#207 mục 3, sửa theo BOD 11/12): danh sách và thứ tự như lần đếm trước
 * (kể cả người khác đếm), ô số để trống cho nhập từ đầu; bấm "Nhập" → hộp xác nhận → lưu 1 dòng
 * đếm. Số đang gõ, mã thêm / bỏ lưu tạm ở máy. Thêm mã đã có thì nhắc sửa ở dòng đã có.
 */
export function DemTon({ noi, ton, tenNguoi, phieuId, onDaLuu, ban, doiBan, chiXem, demPhieu }: Props) {
  const { sanPham: SAN_PHAM, spTheoId: SP_THEO_ID } = useSanPhamCa();
  const [nhacTrung, setNhacTrung] = useState<string | null>(null);
  const [hoi, setHoi] = useState<string | null>(null);
  const [moThem, setMoThem] = useState(false);
  const [q, setQ] = useState("");
  const [dangGui, setDangGui] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [bao, setBao] = useState<string | null>(null);
  const oSo = useRef<Record<string, HTMLInputElement | null>>({});

  const daXacNhan = useMemo(() => new Set(ban.xong), [ban.xong]);
  // Thứ tự gợi ý: như lần đếm trước ở nơi này (kể cả người khác đếm)
  const thuTuGoiY = useMemo(
    () => [...new Set([...thuTuGoiYDem(ton, noi, phieuId), ...Object.keys(demPhieu ?? {})])],
    [ton, noi, phieuId, demPhieu],
  );
  const ds = useMemo(() => danhSachDangDem(ban, thuTuGoiY), [ban, thuTuGoiY]);
  const tienDo = useMemo(
    () => tienDoDangDem(ton, noi, chiXem ? ds.filter((id) => !chiXem(id)) : ds, { phieuId, daXacNhan, demPhieu }),
    [ton, noi, ds, phieuId, daXacNhan, chiXem, demPhieu],
  );
  const goiY = useMemo(() => timSanPhamNhap(SAN_PHAM, q), [SAN_PHAM, q]);

  /** Sửa bản nhập tạm; lần sửa đầu chốt luôn thứ tự danh sách để không xáo khi đang đếm. */
  const sua = (fn: (cu: BanNhapDem) => BanNhapDem) =>
    doiBan((cu) => fn(cu.thuTu.length > 0 ? cu : { ...cu, thuTu: danhSachDangDem(cu, thuTuGoiY) }));

  /** Số đã xác nhận trong lần đếm này (để sửa cộng / bớt), chưa thì để trống. */
  const soDaNhap = (id: string) => {
    if (!tienDo.ma.has(id)) return "";
    if (phieuId && demPhieu) return demPhieu[id] ? String(demPhieu[id].so) : "";
    const lan = lanDemTaiNoi(tonCua(ton, id), noi);
    return lan ? String(lan.so) : "";
  };
  const giaTri = (id: string) => ban.so[id] ?? soDaNhap(id);

  const toiDong = (id: string) =>
    window.setTimeout(() => {
      const o = oSo.current[id];
      o?.scrollIntoView({ block: "center" });
      o?.focus();
      o?.select();
    }, 0);

  const themSp = (sp: SanPham) => {
    const daCo = themMaDem(ban, thuTuGoiY, sp.id).daCo;
    if (!daCo) sua((cu) => themMaDem(cu, thuTuGoiY, sp.id).ban);
    setNhacTrung(daCo ? sp.id : null);
    setQ("");
    setMoThem(false);
    toiDong(sp.id);
  };

  const luu = async (id: string) => {
    const so = docSoLuong(giaTri(id), "ca_dem_hang");
    if (so === null || dangGui) return;
    setDangGui(true);
    setLoi(null);
    const kq = await actionThemDong(await layTokenNhanVien(), "ca_dem_hang", {
      phieu_id: phieuId ?? null,
      che_do: noi === "quay" ? "ke" : "kho",
      san_pham_id: id,
      so_luong: so,
    });
    setDangGui(false);
    setHoi(null);
    if (!kq.ok) return setLoi(kq.loi);
    if (nhacTrung === id) setNhacTrung(null);
    sua((cu) => {
      const so = { ...cu.so };
      delete so[id];
      return { ...cu, so, xong: cu.xong.includes(id) ? cu.xong : [...cu.xong, id] };
    });
    setBao(`Đã xác nhận ${SP_THEO_ID.get(id)?.ten_hien_thi ?? id}: ${so}`);
    await onDaLuu();
  };

  const spHoi = hoi ? SP_THEO_ID.get(hoi) : undefined;
  const soHoi = hoi ? docSoLuong(giaTri(hoi), "ca_dem_hang") : null;

  return (
    <div className="flex flex-col gap-3" data-dem-ton={noi}>
      <p className="m-0 text-[15px] font-semibold" data-tien-do>
        Đã xác nhận {tienDo.xong}/{tienDo.tong}
      </p>
      {ds.length === 0 && (
        <p className="m-0 text-[14px] text-xam">
          Chưa có mã nào ở {noi === "quay" ? "quầy" : "kho"}. Bấm Thêm sản phẩm để đếm mã đầu tiên.
        </p>
      )}

      {!phieuId && ban.xong.length > 0 && (
        <button
          type="button"
          onClick={() => doiBan((cu) => ({ ...cu, thuTu: [], them: [], bo: [], so: {}, xong: [] }))}
          className={`${LOP_NUT_PHU} self-start`}
        >
          Đếm lần mới
        </button>
      )}
      {ds.length > 0 && (
        <p className="m-0 text-[13px] text-xam">
          Thứ tự như lần đếm trước. Số đang gõ được lưu tạm ở máy này, thoát ra vào lại vẫn còn.
        </p>
      )}
      <ul aria-label="Danh sách đếm" className="m-0 p-0 list-none flex flex-col gap-2">
            {ds.map((id) => {
              const sp = SP_THEO_ID.get(id);
              const t = tonCua(ton, id);
              const lan = lanDemTaiNoi(t, noi);
              const ps = cauPhatSinh(t, noi);
              const xong = tienDo.ma.has(id);
              const dv = sp ? donViDem(sp) : "sp";
              const ten = sp?.ten_hien_thi ?? id;
              const so = docSoLuong(giaTri(id), "ca_dem_hang");
              const khoa = chiXem?.(id) ?? false;
              return (
                <li
                  key={id}
                  data-dem-sp={id}
                  aria-label={ten}
                  className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[14px] p-3 ${
                    xong ? "bg-oliu-nhat" : "bg-trang"
                  }`}
                >
                  <AnhSp sp={sp} co={48} />
                  <div className="flex-1 min-w-[170px] text-[14px] leading-snug">
                    <div className="text-[15px] font-medium">{ten}</div>
                    <div className="text-xam">
                      {lan
                        ? `Lần trước: ${lan.so} · ${gioNgay(lan.lucGhi)} · ${tenNguoi[lan.nguoi] ?? "Nhân viên"}`
                        : "Chưa đếm"}
                    </div>
                    {ps && <div className="text-xam">{ps}</div>}
                    {nhacDonVi(dv) && <div className="text-[13px]">{nhacDonVi(dv)}</div>}
                    {nhacTrung === id && (
                      <div
                        role="status"
                        data-nhac-trung
                        className="mt-1 rounded-[10px] bg-vang-nhat border border-soi px-2 py-1 text-[13px] font-medium"
                      >
                        Sản phẩm này đã có trong danh sách. Sửa số ở dòng này
                        {giaTri(id) !== "" && ` (đang là ${giaTri(id)})`}, cộng thêm hoặc bớt đi rồi bấm Nhập.
                      </div>
                    )}
                  </div>
                  {khoa && lan ? (
                    <div className="flex flex-col items-end gap-0.5" data-chi-xem>
                      <span>
                        <span className="text-[20px] font-bold tabular-nums">{lan.so}</span>{" "}
                        <span className="text-[14px] font-semibold">{dv}</span>
                      </span>
                      <span className="text-[13px] text-xam">Người khác đã đếm trong ca · chỉ xem</span>
                    </div>
                  ) : (
                  <div className="flex items-center gap-2">
                    <input
                      ref={(el) => {
                        oSo.current[id] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete="off"
                      aria-label={`Số đếm ${ten}`}
                      value={giaTri(id)}
                      onChange={(e) => {
                        const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                        sua((cu) => ({ ...cu, so: { ...cu.so, [id]: v } }));
                      }}
                      className="w-[88px] h-[48px] rounded-[12px] border-[1.5px] border-vien bg-trang px-2 text-[20px] text-center tabular-nums outline-none focus:border-den"
                    />
                    <span className="text-[15px] font-semibold w-[28px]">{dv}</span>
                    <button
                      type="button"
                      disabled={so === null || dangGui}
                      onClick={() => {
                        setBao(null);
                        setHoi(id);
                      }}
                      aria-label={`Nhập ${ten}`}
                      className="min-h-[48px] px-5 rounded-full bg-den text-trang text-[15px] font-semibold cursor-pointer disabled:opacity-40"
                    >
                      Nhập
                    </button>
                    {xong ? (
                      <span className="text-[14px] font-semibold" data-da-xac-nhan>
                        ✓ Đã xác nhận
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (nhacTrung === id) setNhacTrung(null);
                          sua((cu) => boMaDem(cu, id));
                        }}
                        aria-label={`Bỏ ${ten} khỏi lần đếm này`}
                        className="min-h-[44px] px-2 text-[14px] text-xam underline cursor-pointer"
                      >
                        Bỏ
                      </button>
                    )}
                  </div>
                  )}
                </li>
              );
            })}
      </ul>

      {moThem ? (
        <div className="flex flex-col gap-2 rounded-[14px] bg-trang p-3">
          <label htmlFor={`them-${noi}-${phieuId ?? "man"}`} className="text-[14px] font-medium">
            Gõ tên thương hiệu hoặc sản phẩm
          </label>
          <input
            id={`them-${noi}-${phieuId ?? "man"}`}
            type="search"
            autoComplete="off"
            autoFocus
            value={q}
            placeholder="vd: lopoe, dermal avo"
            onChange={(e) => setQ(e.target.value)}
            className="h-[48px] w-full rounded-[12px] border-[1.5px] border-vien bg-trang px-3 text-[16px] outline-none focus:border-den"
          />
          {q.trim().length >= 2 && (
            <ul
              aria-label="Gợi ý sản phẩm"
              className="m-0 p-0 list-none flex flex-col gap-1 max-h-[360px] overflow-y-auto"
            >
              {goiY.length === 0 && <li className="p-3 text-[14px] text-xam">Không thấy sản phẩm.</li>}
              {goiY.map((sp) => (
                <li key={sp.id}>
                  <button
                    type="button"
                    onClick={() => themSp(sp)}
                    className="w-full min-h-[60px] flex items-center gap-3 p-2 text-left rounded-[12px] hover:bg-kem cursor-pointer"
                  >
                    <AnhSp sp={sp} co={44} />
                    <span className="flex-1 min-w-0 flex flex-col">
                      <span className="text-[15px] font-medium leading-snug">{sp.ten_hien_thi}</span>
                      {ds.includes(sp.id) && (
                        <span className="text-[13px] font-semibold" data-da-co>
                          Đã có trong danh sách: bấm để sửa dòng đã có
                        </span>
                      )}
                      <span className="text-[13px] text-xam">
                        {sp.thuong_hieu}
                        {sp.quy_cach && ` · ${sp.quy_cach}`} · {sp.barcode ?? "Chưa có barcode"}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button type="button" onClick={() => setMoThem(false)} className={`${LOP_NUT_PHU} self-start`}>
            Đóng
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setMoThem(true)} className={`${LOP_NUT_PHU} self-start`}>
          + Thêm sản phẩm
        </button>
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

      {hoi && soHoi !== null && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-den/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Xác nhận nhập"
            className="w-full max-w-[440px] rounded-[20px] bg-trang p-4 flex flex-col gap-3 text-den"
          >
            <h3 className="m-0 text-[18px] font-semibold">Xác nhận nhập</h3>
            <div className="flex items-start gap-3">
              <AnhSp sp={spHoi} co={72} />
              <div className="flex-1 min-w-0 flex flex-col gap-1">
                <div className="text-[15px] font-medium leading-snug">{spHoi?.ten_hien_thi ?? hoi}</div>
                <div className="text-[20px] font-bold tabular-nums break-all">
                  {spHoi?.barcode ?? "Chưa có barcode"}
                </div>
              </div>
            </div>
            <div className="rounded-[14px] bg-kem p-3 text-[15px]">
              <div>
                Số lượng:{" "}
                <span className="text-[22px] font-bold tabular-nums">
                  {soHoi} {spHoi ? donViDem(spHoi) : "sp"}
                </span>
              </div>
              <div>Nơi: {TEN_DEM[noi]}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={dangGui} onClick={() => void luu(hoi)} className={LOP_NUT_CHINH}>
                {dangGui ? "Đang lưu…" : "Xác nhận lưu"}
              </button>
              <button type="button" disabled={dangGui} onClick={() => setHoi(null)} className={LOP_NUT_PHU}>
                Sửa lại
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Xem đếm quầy (BOD 12/12): người không trong ca xem người trực đã đếm gì hôm nay, chỉ đọc.
 * Chỉ người đang trong ca (và quản trị) mới mở được màn đếm để sửa.
 */
export function XemDem({
  noi,
  ton,
  ngay,
  tenNguoi,
}: {
  noi: NoiTon;
  ton: ReadonlyMap<string, TonHangSp>;
  ngay: string;
  tenNguoi: Readonly<Record<string, string>>;
}) {
  const { spTheoId: SP_THEO_ID } = useSanPhamCa();
  const ds = useMemo(() => lanDemTrongNgay(ton, noi, ngay), [ton, noi, ngay]);
  return (
    <div className="flex flex-col gap-3" data-xem-dem={noi}>
      <p className="m-0 text-[14px] text-xam">
        Chỉ xem. Người đang trong ca mới sửa được số đếm.
      </p>
      {ds.length === 0 ? (
        <p className="m-0 text-[15px]" data-chua-dem>
          Hôm nay chưa ai đếm {noi === "quay" ? "quầy" : "kho"}.
        </p>
      ) : (
        <>
          <p className="m-0 text-[15px] font-semibold" data-so-ma-xem>
            Đã đếm {ds.length} mã hôm nay
          </p>
          <ul aria-label="Đã đếm hôm nay" className="m-0 p-0 list-none flex flex-col gap-2">
            {ds.map(({ id, lan }) => {
              const sp = SP_THEO_ID.get(id);
              const ten = sp?.ten_hien_thi ?? id;
              return (
                <li
                  key={id}
                  data-xem-sp={id}
                  aria-label={ten}
                  className="flex items-center gap-3 rounded-[14px] bg-trang p-3"
                >
                  <AnhSp sp={sp} co={48} />
                  <div className="flex-1 min-w-0 text-[14px] leading-snug">
                    <div className="text-[15px] font-medium">{ten}</div>
                    <div className="text-xam">
                      {gioNgay(lan.lucGhi)} · {tenNguoi[lan.nguoi] ?? "Nhân viên"}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[20px] font-bold tabular-nums" data-so-xem>
                      {lan.so}
                    </span>{" "}
                    <span className="text-[14px] font-semibold">{sp ? donViDem(sp) : "sp"}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

/**
 * Số đã đếm trong 1 phiếu, chỉ xem (BOD 12/12): phiếu đã khoá vẫn xem lại được, kể cả quản trị
 * và người không lập phiếu. Mỗi mã: số, giờ, người nhập.
 */
export function XemDemPhieu({
  demPhieu,
  tenNguoi,
}: {
  demPhieu: DemPhieu;
  tenNguoi: Readonly<Record<string, string>>;
}) {
  const { spTheoId: SP_THEO_ID } = useSanPhamCa();
  const ds = useMemo(
    () => Object.entries(demPhieu).sort((a, b) => a[1].luc.localeCompare(b[1].luc) || a[0].localeCompare(b[0])),
    [demPhieu],
  );
  if (ds.length === 0) {
    return (
      <p className="m-0 text-[15px]" data-chua-dem>
        Phiếu này chưa đếm mã nào.
      </p>
    );
  }
  return (
    <ul aria-label="Số đã đếm trong phiếu" className="m-0 p-0 list-none flex flex-col gap-2" data-xem-dem-phieu>
      {ds.map(([id, d]) => {
        const sp = SP_THEO_ID.get(id);
        const ten = sp?.ten_hien_thi ?? id;
        return (
          <li key={id} data-xem-sp={id} aria-label={ten} className="flex items-center gap-3 rounded-[14px] bg-trang p-3">
            <AnhSp sp={sp} co={48} />
            <div className="flex-1 min-w-0 text-[14px] leading-snug">
              <div className="text-[15px] font-medium">{ten}</div>
              <div className="text-xam">
                {gioNgay(d.luc)} · {tenNguoi[d.nguoi] ?? "Nhân viên"}
              </div>
            </div>
            <div className="text-right">
              <span className="text-[20px] font-bold tabular-nums" data-so-xem>
                {d.so}
              </span>{" "}
              <span className="text-[14px] font-semibold">{sp ? donViDem(sp) : "sp"}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
