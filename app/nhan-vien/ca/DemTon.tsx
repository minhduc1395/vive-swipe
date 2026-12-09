"use client";

import { useMemo, useRef, useState } from "react";
import { SAN_PHAM } from "@/lib/data";
import type { SanPham } from "@/lib/data/types";
import { layTokenNhanVien } from "@/lib/nhan-vien/auth";
import { gioPhutVN } from "@/lib/ca/hien-thi";
import { ngayVN } from "@/lib/ca/tinh";
import { ngayNgan } from "@/lib/ca/lich-truc";
import { docSoLuong, donViDem, nhacDonVi, timSanPhamNhap } from "@/lib/ca/nhap-hang";
import {
  cauPhatSinh,
  dsDem,
  lanDemTaiNoi,
  soTaiNoi,
  tienDoDem,
  tonCua,
  type NoiTon,
  type TonHangSp,
} from "@/lib/ca/ton-hang";
import { AnhSp } from "./NhapHang";
import { actionThemDong } from "./actions";

const SP_THEO_ID = new Map(SAN_PHAM.map((sp) => [sp.id, sp]));

const LOP_NUT_CHINH =
  "min-h-[52px] px-6 rounded-full bg-den text-trang text-[16px] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed";
const LOP_NUT_PHU =
  "min-h-[48px] px-5 rounded-full bg-trang border border-vien text-den text-[15px] font-semibold cursor-pointer disabled:opacity-50";

export const TEN_DEM: Record<NoiTon, string> = { quay: "Đếm quầy", kho: "Kiểm kê kho" };

/** "hh:mm dd/MM" theo giờ VN. */
export function gioNgay(luc: string): string {
  return `${gioPhutVN(luc)} ${ngayNgan(ngayVN(luc))}`;
}

interface Props {
  noi: NoiTon;
  ton: ReadonlyMap<string, TonHangSp>;
  tenNguoi: Readonly<Record<string, string>>;
  /** Mở từ phiếu Mở ca / Giao ca / Kết ca: dòng đếm gắn phiếu này. */
  phieuId?: string;
  /** Tải lại tồn sau khi lưu. */
  onDaLuu: () => Promise<void> | void;
}

/**
 * Đếm quầy / Kiểm kê kho điền sẵn (#207 mục 3): mỗi mã đã có số ở nơi đó, ô số điền sẵn = số
 * hiện tại; bấm "Nhập" → hộp xác nhận → lưu 1 dòng đếm (đếm đúng cũng bấm Nhập để xác nhận).
 */
export function DemTon({ noi, ton, tenNguoi, phieuId, onDaLuu }: Props) {
  const [them, setThem] = useState<string[]>([]);
  const [gt, setGt] = useState<Record<string, string>>({});
  const [daXacNhan, setDaXacNhan] = useState<Set<string>>(() => new Set());
  const [hoi, setHoi] = useState<string | null>(null);
  const [moThem, setMoThem] = useState(false);
  const [q, setQ] = useState("");
  const [dangGui, setDangGui] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [bao, setBao] = useState<string | null>(null);
  const oSo = useRef<Record<string, HTMLInputElement | null>>({});

  const ds = useMemo(() => dsDem(ton, noi, them), [ton, noi, them]);
  const tienDo = useMemo(
    () => tienDoDem(ton, noi, { phieuId, them, daXacNhan }),
    [ton, noi, phieuId, them, daXacNhan],
  );
  const goiY = useMemo(
    () => timSanPhamNhap(SAN_PHAM, q).filter((sp) => !ds.includes(sp.id)),
    [q, ds],
  );

  // Nhóm theo nhãn, nhãn theo ABC, sản phẩm theo tên
  const nhom = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const id of ds) {
      const nhan = SP_THEO_ID.get(id)?.thuong_hieu ?? "Khác";
      m.set(nhan, [...(m.get(nhan) ?? []), id]);
    }
    const ten = (id: string) => SP_THEO_ID.get(id)?.ten_hien_thi ?? id;
    return [...m.entries()]
      .sort((a, b) => a[0].localeCompare(b[0], "vi"))
      .map(([nhan, ids]) => ({ nhan, ids: ids.sort((a, b) => ten(a).localeCompare(ten(b), "vi")) }));
  }, [ds]);

  const dienSan = (id: string) => String(Math.max(0, soTaiNoi(tonCua(ton, id), noi)));
  const giaTri = (id: string) => gt[id] ?? dienSan(id);

  const themSp = (sp: SanPham) => {
    setThem((t) => (t.includes(sp.id) ? t : [...t, sp.id]));
    setQ("");
    setMoThem(false);
    window.setTimeout(() => {
      oSo.current[sp.id]?.focus();
      oSo.current[sp.id]?.select();
    }, 0);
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
    setDaXacNhan((s) => new Set(s).add(id));
    setGt((g) => {
      const moi = { ...g };
      delete moi[id];
      return moi;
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

      {nhom.map(({ nhan, ids }) => (
        <section key={nhan} aria-label={`Nhãn ${nhan}`} className="flex flex-col gap-2">
          <h3 className="m-0 text-[15px] font-semibold">{nhan}</h3>
          <ul className="m-0 p-0 list-none flex flex-col gap-2">
            {ids.map((id) => {
              const sp = SP_THEO_ID.get(id);
              const t = tonCua(ton, id);
              const lan = lanDemTaiNoi(t, noi);
              const ps = cauPhatSinh(t, noi);
              const xong = tienDo.ma.has(id);
              const dv = sp ? donViDem(sp) : "sp";
              const ten = sp?.ten_hien_thi ?? id;
              const so = docSoLuong(giaTri(id), "ca_dem_hang");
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
                  </div>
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
                      onChange={(e) =>
                        setGt((g) => ({ ...g, [id]: e.target.value.replace(/\D/g, "").slice(0, 6) }))
                      }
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
                    {xong && (
                      <span className="text-[14px] font-semibold" data-da-xac-nhan>
                        ✓ Đã xác nhận
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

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
