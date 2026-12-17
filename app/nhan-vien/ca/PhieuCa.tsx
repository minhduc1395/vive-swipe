"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { layTokenNhanVien } from "@/lib/nhan-vien/auth";
import { giayConSua, tienGonTuKho, tongDoanhThuCa, type TienGon } from "@/lib/ca/tinh";
import { SO_ANH_SAI_SOT_TOI_DA, linkAnhDrive } from "@/lib/ca/anh";
import { nenAnh } from "@/lib/ca/nen-anh";
import { GIO_TU_DONG, laTuDong, quaGioTuDong } from "@/lib/ca/tu-dong-dong";
import {
  CHO_GUI_MS,
  THU_LAI_MS,
  docNhapMayCua,
  ghiNhapMay,
  guiNhapMay,
  xoaNhapMay,
  type NhapMay,
} from "@/lib/ca/nhap-may";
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
  conDemTrongCa,
  phutGiay,
} from "@/lib/ca/hien-thi";
import {
  coBinhLuanChuaXem,
  giaTriNgan,
  gioNgayVN,
  khoaDaXemBinhLuan,
  quanTriSuaDuoc,
} from "@/lib/ca/quan-tri-sua";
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
  actionBinhLuanPhieu,
  actionGiaoCa,
  actionHoanTatPhieu,
  actionHuyPhieuNhap,
  actionLuuNhapPhieu,
  actionLuuTien,
  actionMucChecklist,
  actionNhanCa,
  actionNhatKyQuanTriSua,
  actionQuanTriSuaPhieu,
  actionTaiAnhCa,
  actionThemBinhLuan,
  actionTiepNhanPhieu,
  type BinhLuanPhieu,
  type HomNayCa,
  type KetQuaCa,
  type NhatKyQuanTriSua,
} from "./actions";
import { Chip, ChipThu } from "./HomNay";
import { DongTong, Khoi, OChu, OSo } from "./ONhap";

/** Tiền trên phiếu (BOD 09/12): POS + tổng tiền mặt + hoá đơn đỏ; Mở ca chỉ dùng quỹ đầu. */
type TienForm = TienGon & { quy_dau: number };

/** Các ô tiền gửi lên server: kết ca / giao ca gửi tiền POS + két, mở ca gửi quỹ đầu ca. */
function tienGuiLen(tien: TienForm, coTien: boolean) {
  return coTien
    ? {
        tien_mat_pos: tien.tien_mat_pos,
        the_pos: tien.the_pos,
        chuyen_khoan_pos: tien.chuyen_khoan_pos,
        vi_khac_pos: tien.vi_khac_pos,
        hoan_tien_pos: tien.hoan_tien_pos,
        hoan_tien_mat: tien.hoan_tien_mat,
        tien_mat_thuc: tien.tien_mat_thuc,
        hoa_don_do: tien.hoa_don_do,
      }
    : { quy_dau: tien.quy_dau };
}

function tienTuKho(t: CaTien | undefined): TienForm {
  return { ...tienGonTuKho(t), quy_dau: t?.quy_dau ?? 0 };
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

/** Nhật ký các lần quản trị sửa (cũ → mới), tải khi bấm. */
function NhatKyQuanTri({ phieuId }: { phieuId: string }) {
  const [nk, setNk] = useState<NhatKyQuanTriSua | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  useEffect(() => {
    let huy = false;
    (async () => {
      const kq = await actionNhatKyQuanTriSua(await layTokenNhanVien(), phieuId);
      if (huy) return;
      if (kq.ok) setNk(kq.data);
      else setLoi(kq.loi);
    })();
    return () => {
      huy = true;
    };
  }, [phieuId]);
  if (loi) return <p className="m-0 text-[14px] text-loi">{loi}</p>;
  if (!nk) return <p className="m-0 text-[14px] text-xam">Đang tải…</p>;
  if (nk.lan.length === 0) return <p className="m-0 text-[14px] text-xam">Chưa có thay đổi.</p>;
  return (
    <ol aria-label="Nhật ký quản trị sửa" className="m-0 p-0 list-none flex flex-col gap-2">
      {nk.lan.map((l, i) => (
        <li key={`${l.luc}-${l.bang}-${i}`} className="rounded-[12px] bg-trang px-3 py-2 text-[14px]">
          <div className="font-medium">
            {gioNgayVN(l.luc)} · {l.boi ? (nk.tenNguoi[l.boi] ?? "Quản trị") : "Quản trị"}
          </div>
          <ul className="m-0 pl-4">
            {l.thayDoi.map((d) => (
              <li key={d.cot} className="break-words">
                {d.ten}: <span className="text-xam line-through">{giaTriNgan(d.cu)}</span> →{" "}
                <span className="font-semibold">{giaTriNgan(d.moi)}</span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

/**
 * Khối "Bình luận" cuối phiếu (#212): theo thời gian, tên + giờ. Quản trị viết; người lập / nhận
 * trả lời khi đã có bình luận quản trị; người khác chỉ xem. Không sửa / xoá.
 * Người lập / nhận xem khối này thì ghi mốc "đã xem" ở máy (chấm đỏ).
 */
function KhoiBinhLuan({ phieu, toiId }: { phieu: CaPhieu; toiId: string }) {
  const [bl, setBl] = useState<BinhLuanPhieu | null>(null);
  const [moi, setMoi] = useState(false);
  const [noiDung, setNoiDung] = useState("");
  const [dangGui, setDangGui] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const cuaToi = phieu.nguoi_lap === toiId || phieu.nguoi_nhan === toiId;

  const nhan = (data: BinhLuanPhieu, danhDauMoi: boolean) => {
    setBl(data);
    if (!cuaToi) return;
    let moc: string | null = null;
    for (const b of data.binhLuan)
      if (data.nguoi[b.nguoi]?.quanTri && (!moc || Date.parse(b.luc) > Date.parse(moc))) moc = b.luc;
    if (!moc) return;
    try {
      const khoa = khoaDaXemBinhLuan(toiId, phieu.id);
      if (danhDauMoi) setMoi(coBinhLuanChuaXem(moc, window.localStorage.getItem(khoa)));
      window.localStorage.setItem(khoa, moc);
    } catch {
      /* máy chặn localStorage: bỏ qua */
    }
  };

  useEffect(() => {
    let huy = false;
    (async () => {
      const kq = await actionBinhLuanPhieu(await layTokenNhanVien(), phieu.id);
      if (huy) return;
      if (kq.ok) nhan(kq.data, true);
      else setLoi(kq.loi);
    })();
    return () => {
      huy = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phieu.id]);

  const gui = async () => {
    if (dangGui || !noiDung.trim()) return;
    setDangGui(true);
    setLoi(null);
    try {
      const kq = await actionThemBinhLuan(await layTokenNhanVien(), phieu.id, noiDung);
      if (!kq.ok) return setLoi(kq.loi);
      setNoiDung("");
      setMoi(false);
      nhan(kq.data, false);
    } finally {
      setDangGui(false);
    }
  };

  return (
    <section aria-label="Bình luận" data-binh-luan className="rounded-[20px] bg-kem p-4 md:p-5 flex flex-col gap-3">
      <h2 className="m-0 flex items-center gap-2 text-[17px] font-semibold">
        Bình luận
        {moi && (
          <span data-binh-luan-moi className="inline-flex items-center gap-1 text-[13px] font-semibold text-loi">
            <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-loi" />
            Mới
          </span>
        )}
      </h2>
      {!bl ? (
        loi ? null : <p className="m-0 text-[14px] text-xam">Đang tải…</p>
      ) : bl.binhLuan.length === 0 ? (
        <p className="m-0 text-[14px] text-xam">Chưa có bình luận.</p>
      ) : (
        <ol className="m-0 p-0 list-none flex flex-col gap-2">
          {bl.binhLuan.map((b) => {
            const ng = bl.nguoi[b.nguoi];
            return (
              <li
                key={b.id}
                data-quan-tri={ng?.quanTri ? "" : undefined}
                className={`rounded-[14px] px-3 py-2 ${ng?.quanTri ? "bg-trang border border-soi" : "bg-trang"}`}
              >
                <div className="text-[13px] text-xam">
                  <span className="font-semibold text-den">{ng?.ten ?? "Nhân viên"}</span>
                  {ng?.quanTri && " · Quản trị"} · {gioNgayVN(b.luc)}
                </div>
                <p className="m-0 text-[15px] whitespace-pre-wrap break-words">{b.noi_dung}</p>
              </li>
            );
          })}
        </ol>
      )}
      {bl?.duocViet && (
        <div className="flex flex-col gap-2">
          <OChu
            id={`binh-luan-${phieu.id.slice(0, 8)}`}
            nhan={bl.binhLuan.length > 0 && cuaToi ? "Trả lời" : "Viết bình luận"}
            nhieuDong
            giaTri={noiDung}
            onDoi={setNoiDung}
          />
          <button
            type="button"
            onClick={gui}
            disabled={dangGui || !noiDung.trim()}
            className={`${LOP_NUT_PHU} self-start`}
          >
            {dangGui ? "Đang gửi…" : "Gửi bình luận"}
          </button>
        </div>
      )}
      {bl && !bl.duocViet && bl.binhLuan.length > 0 && (
        <p className="m-0 text-[13px] text-xam">{bl.lyDo ?? "Bạn chỉ xem bình luận."}</p>
      )}
      {loi && (
        <p role="alert" className="m-0 text-[14px] text-loi">
          {loi}
        </p>
      )}
    </section>
  );
}

interface Props {
  phieu: CaPhieu;
  hn: HomNayCa;
  onVe: () => void;
  /** Tải lại dữ liệu Hôm nay sau khi phiếu đổi. */
  onDoi: () => Promise<void>;
  /** Lập phiếu mới thay phiếu đã khóa. */
  onLapLai: () => void;
  /** Đếm quầy gắn phiếu (#207): "Đã xác nhận X/Y"; chưa tải xong thì bỏ trống. */
  tienDoDem?: { xong: number; tong: number };
  /** Bước 02: mở màn đếm hàng. Chưa truyền thì nút "Bắt đầu đếm" tạm khóa, ghi "Sắp có". */
  onBatDauDem?: () => void;
  /** Bước 02: nội dung thêm dưới dòng đếm (vd tóm tắt các dòng đã đếm). */
  khoiDem?: React.ReactNode;
  /** Màn đếm đang mở (nút đổi thành "Thu gọn"). */
  dangDem?: boolean;
  /**
   * BOD 12/12: số đã đếm trong phiếu, chỉ xem — hiện khi phiếu đã khoá (kể cả quản trị).
   * Phiếu Giao ca (BOD 13/12, không đếm nữa): chỉ truyền khi phiếu đã có số đếm từ trước.
   */
  xemDem?: React.ReactNode;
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
  tienDoDem,
  onBatDauDem,
  khoiDem,
  xemDem,
  dangDem,
}: Props) {
  const coTien = phieu.loai !== "mo_ca";
  const tenPhieu = TEN_PHIEU[phieu.loai];
  const cuaToi = phieu.nguoi_lap === hn.toi.id;
  const laNhap = phieu.trang_thai === "nhap";

  const [, setNhip] = useState(0);
  const [moHuy, setMoHuy] = useState(false);
  const [lyDoHuy, setLyDoHuy] = useState("");
  // #212: quản trị mở chế độ sửa cho mọi phiếu (trừ huỷ), kể cả đã khoá
  const [cheDoQT, setCheDoQT] = useState(false);
  const [xacNhanQT, setXacNhanQT] = useState(false);
  const [moNhatKy, setMoNhatKy] = useState(false);
  const [ttQT, setTtQT] = useState<"xong" | "bao_lech">(phieu.trang_thai === "bao_lech" ? "bao_lech" : "xong");
  const [lyDoQT, setLyDoQT] = useState(phieu.ly_do_lech ?? "");
  const conSua = phieuConSua(phieu, hn.toi.id);
  const duocSua = conSua || cheDoQT;
  // BOD 17/12: còn trong ca thì vẫn sửa số đếm trong phiếu của mình dù phiếu đã khoá 15 phút
  const duocDem = duocSua || conDemTrongCa(phieu, hn.toi.id, hn.dangTrongCa);
  /** Vùng nhập: khoá theo quyền riêng (đếm mở được khi phần còn lại đã khoá). */
  const vung = (mo: boolean, noiDung: React.ReactNode) => (
    <fieldset disabled={!mo || dangGui} className="m-0 p-0 border-none min-w-0 flex flex-col gap-4">
      {noiDung}
    </fieldset>
  );
  const moc = cuaToi ? mocDongHo(phieu) : null;

  const [muc, setMuc] = useState<CaMucChecklist[] | null>(null);
  // BOD 13/12: nháp trên máy là bản mới nhất người lập đã nhập ở máy này (server có thể chưa nhận)
  const [nhapCu] = useState(() => (laNhap && cuaToi ? docNhapMayCua(phieu.id) : null));
  const [checklist, setChecklist] = useState<Record<string, GiaTriChecklist>>(() =>
    nhapCu?.checklist ? { ...phieu.checklist, ...nhapCu.checklist } : phieu.checklist,
  );
  const [vatTu, setVatTu] = useState<VatTuPhieu>(() =>
    chuanHoaVatTu((nhapCu?.vat_tu as CaPhieu["vat_tu"] | undefined) ?? phieu.vat_tu),
  );
  const [ghiChu, setGhiChu] = useState(nhapCu?.ghi_chu ?? phieu.ghi_chu ?? "");
  const [tien, setTien] = useState<TienForm>(() => {
    const daLuu = tienTuKho(hn.tien[phieu.id]);
    return nhapCu?.tien ? { ...daLuu, ...nhapCu.tien } : daLuu;
  });
  const [loi, setLoi] = useState<string | null>(null);
  const [baoXong, setBaoXong] = useState<string | null>(null);
  const [dangGui, setDangGui] = useState(false);
  const [moBaoLech, setMoBaoLech] = useState(false);
  const [lyDoLech, setLyDoLech] = useState("");
  /** Ảnh sai sót đã nén (data URL), chờ gửi. */
  const [anhSaiSot, setAnhSaiSot] = useState<string[]>([]);
  const anhDaTai = useRef<string[]>([]);
  const [tienDo, setTienDo] = useState<string | null>(null);
  const [dangTaiAnh, setDangTaiAnh] = useState<number | null>(null);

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

  // Tự lưu nháp (BOD 13/12, lib/ca/nhap-may): mỗi thay đổi ghi ngay vào máy; ngừng tay 10 giây,
  // ẩn / đóng trang, rời phiếu, có mạng lại thì gửi lên server (vẫn là nháp, chưa hoàn tất).
  const daDoi = useRef(false);
  const nhapRef = useRef<NhapMay | null>(nhapCu && !nhapCu.daGui ? nhapCu : null);
  const henGui = useRef<number | null>(null);
  const tokenRef = useRef<string | null>(null);
  const [daLuuNhap, setDaLuuNhap] = useState<{ luc: string; loi: boolean } | null>(null);

  const guiNhap = useRef(async (keepalive: boolean) => {
    if (henGui.current !== null) {
      window.clearTimeout(henGui.current);
      henGui.current = null;
    }
    const n = nhapRef.current;
    if (!n || n.daGui) return;
    // Lúc trang sắp đóng không kịp chờ lấy token: dùng token lấy lần trước
    if (!keepalive || !tokenRef.current) tokenRef.current = await layTokenNhanVien();
    const cach = await guiNhapMay(tokenRef.current, n, keepalive);
    if (nhapRef.current !== n) return; // đã có bản mới hơn, bản đó sẽ tự gửi
    if (cach === null) {
      setDaLuuNhap((x) => ({ luc: x?.luc ?? "", loi: true }));
      return;
    }
    n.daGui = true;
    ghiNhapMay(n);
    setDaLuuNhap({ luc: new Date().toISOString(), loi: false });
  });

  useEffect(() => {
    if (!laNhap || !cuaToi || !daDoi.current) return;
    const n: NhapMay = {
      phieuId: phieu.id,
      luc: new Date().toISOString(),
      daGui: false,
      tien: tienGuiLen(tien, coTien),
      checklist,
      vat_tu: vatTu,
      ghi_chu: ghiChu,
    };
    nhapRef.current = n;
    ghiNhapMay(n);
    if (henGui.current !== null) window.clearTimeout(henGui.current);
    henGui.current = window.setTimeout(() => void guiNhap.current(false), CHO_GUI_MS);
  }, [checklist, vatTu, ghiChu, tien, laNhap, cuaToi, phieu.id, coTien]);

  useEffect(() => {
    if (!laNhap || !cuaToi) return;
    const gui = guiNhap.current;
    void layTokenNhanVien().then((t) => {
      tokenRef.current = t;
      void gui(false); // nháp mở lại từ máy mà server chưa có
    });
    const khiAn = () => {
      if (document.visibilityState === "hidden") void gui(true);
    };
    const khiDong = () => void gui(true);
    const khiCoMang = () => void gui(false);
    const thuLai = window.setInterval(() => void gui(false), THU_LAI_MS);
    document.addEventListener("visibilitychange", khiAn);
    window.addEventListener("pagehide", khiDong);
    window.addEventListener("online", khiCoMang);
    return () => {
      window.clearInterval(thuLai);
      document.removeEventListener("visibilitychange", khiAn);
      window.removeEventListener("pagehide", khiDong);
      window.removeEventListener("online", khiCoMang);
      void gui(true); // rời màn phiếu: gửi luôn
    };
  }, [laNhap, cuaToi]);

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

  const doanhThu = useMemo(() => tongDoanhThuCa(tien), [tien]);

  const thieu = (muc ?? []).filter((m) => m.bat_buoc && !mucDaLam(m, checklist[String(m.id)]));
  const duMuc = muc !== null && thieu.length === 0;

  /** Kiểm ở máy trước khi gửi (server kiểm lại). */
  const kiemTien = (): string | null => {
    if (!coTien) return null;
    if (tien.hoan_tien_mat > tien.hoan_tien_pos) return "Hoàn tiền mặt không lớn hơn tổng hoàn tiền";
    return null;
  };

  const gui = async () => {
    if (dangGui) return;
    setLoi(null);
    setBaoXong(null);
    const loiTruoc = loiVT ?? kiemTien();
    if (loiTruoc) return setLoi(loiTruoc);
    setDangGui(true);
    // Bản gửi chính thức dưới đây thay cho nháp đang chờ gửi
    if (henGui.current !== null) {
      window.clearTimeout(henGui.current);
      henGui.current = null;
    }
    try {
      const token = await layTokenNhanVien();
      const buoc: Array<() => Promise<KetQuaCa<unknown>>> = [
        () =>
          actionLuuNhapPhieu(token, phieu.id, { checklist, vat_tu: vatTu, ghi_chu: ghiChu }),
      ];
      buoc.push(() => actionLuuTien(token, phieu.id, tienGuiLen(tien, coTien)));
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
      nhapRef.current = null;
      xoaNhapMay(phieu.id);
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

  const themAnh = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setLoi(null);
    const con = SO_ANH_SAI_SOT_TOI_DA - anhSaiSot.length;
    const chon = Array.from(files).slice(0, Math.max(0, con));
    if (files.length > con) setLoi(`Tối đa ${SO_ANH_SAI_SOT_TOI_DA} ảnh`);
    const moi: string[] = [];
    for (const f of chon) {
      try {
        moi.push(await nenAnh(f));
      } catch (e) {
        setLoi(e instanceof Error ? e.message : "Không đọc được ảnh");
      }
    }
    if (moi.length > 0) setAnhSaiSot((ds) => [...ds, ...moi].slice(0, SO_ANH_SAI_SOT_TOI_DA));
  };

  const nhan = async (lech: boolean) => {
    if (dangGui) return;
    setLoi(null);
    if (lech && !lyDoLech.trim()) return setLoi("Có sai sót cần ghi chú");
    setDangGui(true);
    try {
      const token = await layTokenNhanVien();
      let kq: KetQuaCa<CaPhieu>;
      if (lech) {
        // Tải lần lượt từng ảnh lên Drive rồi mới báo sai sót (ảnh đã tải thì không tải lại)
        const refs = [...anhDaTai.current];
        for (let i = refs.length; i < anhSaiSot.length; i++) {
          setTienDo(`Đang tải ${i + 1}/${anhSaiSot.length}`);
          const tai = await actionTaiAnhCa(token, anhSaiSot[i], {
            loai: "ban-giao",
            ma: phieu.id,
            thuTu: i + 1,
          });
          if (!tai.ok) return setLoi(`Ảnh ${i + 1}: ${tai.loi}`);
          refs.push(tai.data.duongDan);
          anhDaTai.current = refs;
        }
        setTienDo("Đang gửi…");
        kq = await actionBaoLech(token, phieu.id, lyDoLech, refs);
      } else {
        kq = await actionNhanCa(token, phieu.id);
      }
      if (!kq.ok) return setLoi(kq.loi);
      setMoBaoLech(false);
      setAnhSaiSot([]);
      anhDaTai.current = [];
      await onDoi();
      setBaoXong(lech ? "Đã báo sai sót. Quản lý sẽ xem lại." : "Đã nhận ca.");
    } finally {
      setTienDo(null);
      setDangGui(false);
    }
  };

  /** Ảnh quầy (checklist Mở ca): nén ở máy, tải lên Drive, lưu `drive:<id>` vào mục. */
  const chupAnhQuay = async (mucId: number, file: File | undefined) => {
    if (!file) return;
    setLoi(null);
    setDangTaiAnh(mucId);
    try {
      const du = await nenAnh(file);
      const kq = await actionTaiAnhCa(await layTokenNhanVien(), du, { loai: "quay", ma: phieu.id });
      if (!kq.ok) return setLoi(kq.loi);
      datMuc(mucId, kq.data.duongDan);
    } catch (e) {
      setLoi(e instanceof Error ? e.message : "Không đọc được ảnh");
    } finally {
      setDangTaiAnh(null);
    }
  };

  // #206: tài khoản thử tách riêng, quyền theo ca, tiếp nhận / huỷ phiếu nháp
  const laQuanTri = hn.toi.vaiTro === "quan_tri";
  const laThu =
    hn.idThu.includes(phieu.nguoi_lap) ||
    (phieu.nguoi_nhan !== null && hn.idThu.includes(phieu.nguoi_nhan));
  const ghiDuoc = laQuanTri || laThu === hn.toi.laThu;
  const quyen = hn.quyen[phieu.loai];
  const nhapNguoiKhac = laNhap && !cuaToi;
  const duocTiepNhan = nhapNguoiKhac && ghiDuoc && quyen.duoc;
  const duocHuy = laNhap && (cuaToi || laQuanTri);
  const choNhan = phieu.trang_thai === "cho_nhan" && !cuaToi;
  const choToiNhan = choNhan && ghiDuoc && hn.quyenNhan.duoc;
  const ten = (id: string | null) => (id ? (hn.tenNguoi[id] ?? "Nhân viên") : "");

  const tiepNhan = async () => {
    if (dangGui) return;
    setLoi(null);
    setDangGui(true);
    try {
      const kq = await actionTiepNhanPhieu(await layTokenNhanVien(), phieu.id);
      if (!kq.ok) return setLoi(kq.loi);
      await onDoi();
      setBaoXong("Đã tiếp nhận phiếu. Bạn làm tiếp nhé.");
    } finally {
      setDangGui(false);
    }
  };

  const huyNhap = async () => {
    if (dangGui) return;
    setLoi(null);
    setDangGui(true);
    try {
      const kq = await actionHuyPhieuNhap(await layTokenNhanVien(), phieu.id, lyDoHuy.trim() || null);
      if (!kq.ok) return setLoi(kq.loi);
      nhapRef.current = null;
      xoaNhapMay(phieu.id);
      setMoHuy(false);
      await onDoi();
      setBaoXong("Đã huỷ phiếu nháp.");
    } finally {
      setDangGui(false);
    }
  };
  const nhanDaXong = phieu.loai === "giao_ca" && (phieu.trang_thai === "xong" || phieu.trang_thai === "bao_lech");
  const duocMoQT = laQuanTri && !conSua && quanTriSuaDuoc(phieu);

  const thoiQT = () => {
    setCheDoQT(false);
    setXacNhanQT(false);
    setChecklist(phieu.checklist);
    setVatTu(chuanHoaVatTu(phieu.vat_tu));
    setGhiChu(phieu.ghi_chu ?? "");
    setTien(tienTuKho(hn.tien[phieu.id]));
    setTtQT(phieu.trang_thai === "bao_lech" ? "bao_lech" : "xong");
    setLyDoQT(phieu.ly_do_lech ?? "");
    setLoi(null);
  };

  const luuQT = async () => {
    if (dangGui) return;
    setLoi(null);
    setBaoXong(null);
    if (nhanDaXong && ttQT === "bao_lech" && !lyDoQT.trim()) {
      setXacNhanQT(false);
      return setLoi("Có sai sót cần ghi chú");
    }
    setDangGui(true);
    try {
      const kq = await actionQuanTriSuaPhieu(await layTokenNhanVien(), phieu.id, {
        checklist,
        vat_tu: vatTu,
        ghi_chu: ghiChu,
        ...(nhanDaXong && { trang_thai: ttQT, ly_do_lech: lyDoQT }),
        tien: coTien
          ? {
              tien_mat_pos: tien.tien_mat_pos,
              the_pos: tien.the_pos,
              chuyen_khoan_pos: tien.chuyen_khoan_pos,
              vi_khac_pos: tien.vi_khac_pos,
              hoan_tien_pos: tien.hoan_tien_pos,
              hoan_tien_mat: tien.hoan_tien_mat,
              tien_mat_thuc: tien.tien_mat_thuc,
              hoa_don_do: tien.hoa_don_do,
            }
          : { quy_dau: tien.quy_dau },
      });
      setXacNhanQT(false);
      if (!kq.ok) return setLoi(kq.loi);
      setCheDoQT(false);
      await onDoi();
      setBaoXong("Đã lưu sửa của quản trị.");
    } finally {
      setDangGui(false);
    }
  };

  const p = phieu.id.slice(0, 8);
  // #207: đếm quầy không bắt buộc đủ để hoàn tất, nhưng cảnh báo khi chưa xác nhận hết
  const demDu = tienDoDem !== undefined && tienDoDem.xong > 0 && tienDoDem.xong >= tienDoDem.tong;
  const demThieu = tienDoDem !== undefined && tienDoDem.xong < tienDoDem.tong;

  // BOD 13/12: giao giữa ca không đếm sản phẩm (chỉ đếm lúc mở ca và kết ca).
  // Phiếu giao ca đã có số đếm từ trước thì vẫn xem được, không đếm thêm.
  const khongDem = phieu.loai === "giao_ca";

  /** Số đã đếm trong phiếu, chỉ xem. <summary> không bị fieldset disabled khoá nên vẫn mở được. */
  const khoiXemDem = (
    <details className="rounded-[14px] bg-trang p-3" data-xem-dem-phieu-khoi>
      <summary className="min-h-[44px] flex items-center cursor-pointer text-[15px] font-semibold">
        Xem số đã đếm
      </summary>
      <div className="flex flex-col gap-2 pt-2">
        {duocMoQT && !khongDem && (
          <p className="m-0 text-[13px] text-xam">Muốn sửa số: bấm “Sửa (quản trị)” ở trên.</p>
        )}
        {xemDem}
      </div>
    </details>
  );

  /** Bước 02 (mở ca) / khối Đếm quầy (kết ca): nút mở màn đếm + tóm tắt. */
  const noiDungDem = (
    <>
      <div className="flex flex-wrap items-center gap-3 rounded-[14px] bg-trang p-3">
        <div className="flex-1 min-w-[150px] text-[15px]">
          <div className="font-medium">Đếm quầy</div>
          {tienDoDem !== undefined && (
            <div className="text-[14px] text-xam" data-tien-do-phieu>
              Đã xác nhận {tienDoDem.xong}/{tienDoDem.tong}
            </div>
          )}
        </div>
        {!(xemDem && !duocDem) && (
          <button
            type="button"
            disabled={!onBatDauDem}
            onClick={onBatDauDem}
            aria-expanded={onBatDauDem ? Boolean(dangDem) : undefined}
            className={LOP_NUT_PHU}
          >
            {dangDem ? "Thu gọn" : "Đếm quầy"}
          </button>
        )}
        {!onBatDauDem && <span className="text-[13px] text-xam">Sắp có</span>}
      </div>
      {xemDem && !duocDem ? khoiXemDem : khoiDem}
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
            if (m.kieu === "anh") {
              const link = linkAnhDrive(v);
              const daCo = v === true || (typeof v === "string" && v !== "");
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-3 min-h-[52px] rounded-[14px] bg-trang px-3 py-2">
                  <span className="text-[15px] leading-snug flex-1 min-w-[140px]">
                    {m.noi_dung}
                    {m.bat_buoc && <span className="text-bat-buoc"> *</span>}
                    {daCo && (
                      <span className="block text-[13px] text-oliu font-medium">
                        ✓ Đã có ảnh
                        {link && (
                          <>
                            {" · "}
                            <a href={link} target="_blank" rel="noopener noreferrer" className="underline text-den">
                              Xem ảnh
                            </a>
                          </>
                        )}
                      </span>
                    )}
                  </span>
                  <label
                    htmlFor={id}
                    className={`${LOP_NUT_PHU} inline-flex items-center ${!duocSua || dangTaiAnh !== null ? "opacity-50" : ""}`}
                  >
                    {dangTaiAnh === m.id ? "Đang tải…" : daCo ? "Chụp lại" : "Chụp ảnh"}
                  </label>
                  <input
                    id={id}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    disabled={dangTaiAnh !== null}
                    className="sr-only"
                    onChange={(e) => {
                      void chupAnhQuay(m.id, e.target.files?.[0]);
                      e.target.value = "";
                    }}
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
          {laThu && <ChipThu />}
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
            Sai sót: {phieu.ly_do_lech}
          </p>
        )}
        {phieu.anh.length > 0 && (
          <ul aria-label="Ảnh sai sót" className="m-0 p-0 list-none flex flex-wrap gap-2">
            {phieu.anh.map((a, i) => {
              const link = linkAnhDrive(a);
              return (
                <li key={a}>
                  {link ? (
                    <a
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center min-h-[44px] px-4 rounded-full border border-vien bg-trang text-den text-[14px] font-semibold underline"
                    >
                      Ảnh {i + 1}
                    </a>
                  ) : (
                    <span className="text-[14px] text-xam">Ảnh {i + 1}</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {laTuDong(phieu) && (
          <p className="m-0 rounded-[12px] bg-kem px-3 py-2 text-[14px] text-xam" data-tu-dong>
            Hệ thống tự đóng lúc {GIO_TU_DONG} với số đã lưu
            {phieu.loai === "giao_ca" && phieu.nguoi_nhan && ` · mặc định ${ten(phieu.nguoi_nhan)} nhận`}.
          </p>
        )}
        {phieu.trang_thai === "huy" && (
          <p className="m-0 rounded-[12px] bg-kem px-3 py-2 text-[14px] text-xam" data-phieu-huy>
            Phiếu đã huỷ{phieu.huy_boi && ` bởi ${ten(phieu.huy_boi)}`}
            {phieu.hoan_tat_luc && ` lúc ${gioPhutVN(phieu.hoan_tat_luc)}`}
            {phieu.ly_do_huy && `. Lý do: ${phieu.ly_do_huy}`}
          </p>
        )}
        {nhapNguoiKhac && (
          <div
            data-tiep-nhan
            className="rounded-[14px] bg-vang-nhat border border-soi p-3 flex flex-col items-start gap-2"
          >
            <p className="m-0 text-[15px] font-medium">
              Bắt đầu bởi {ten(phieu.nguoi_lap)} lúc {gioPhutVN(phieu.bat_dau_luc)}
            </p>
            {duocTiepNhan ? (
              <button type="button" onClick={tiepNhan} disabled={dangGui} className={LOP_NUT_CHINH}>
                Tiếp nhận phiếu này
              </button>
            ) : (
              <p className="m-0 text-[14px] text-xam">
                {!ghiDuoc ? "Phiếu chỉ xem." : (quyen.lyDo ?? "Phiếu chỉ xem.")}
              </p>
            )}
          </div>
        )}
        {choNhan && !choToiNhan && (
          <p className="m-0 rounded-[12px] bg-kem px-3 py-2 text-[14px] text-xam">
            {!ghiDuoc ? "Phiếu chỉ xem." : (hn.quyenNhan.lyDo ?? "Phiếu chỉ xem.")}
          </p>
        )}
        {phieu.quan_tri_sua_luc && (
          <div className="flex flex-col gap-2" data-quan-tri-sua>
            <button
              type="button"
              onClick={() => setMoNhatKy((m) => !m)}
              aria-expanded={moNhatKy}
              className="self-start min-h-[44px] text-left text-[14px] text-den underline cursor-pointer"
            >
              Quản trị sửa lúc {gioNgayVN(phieu.quan_tri_sua_luc)}
            </button>
            {moNhatKy && <NhatKyQuanTri key={phieu.quan_tri_sua_luc} phieuId={phieu.id} />}
          </div>
        )}
        {duocMoQT && !cheDoQT && (
          <button
            type="button"
            onClick={() => {
              setCheDoQT(true);
              setBaoXong(null);
            }}
            className={`${LOP_NUT_PHU} self-start`}
          >
            Sửa (quản trị)
          </button>
        )}
        {cheDoQT && (
          <p className="m-0 rounded-[12px] bg-vang-nhat border border-soi px-3 py-2 text-[14px] font-medium" data-che-do-quan-tri>
            Đang sửa phiếu của {ten(phieu.nguoi_lap)} (quản trị). Các ô đã mở khoá.
          </p>
        )}
        {moc && conSua && <DongHoSua moc={moc} onHet={() => setNhip((n) => n + 1)} />}
        {!laNhap && cuaToi && !conSua && !cheDoQT && (
          <p className="m-0 rounded-[12px] bg-kem px-3 py-2 text-[14px] text-xam">
            {phieu.loai === "giao_ca" && phieu.trang_thai !== "cho_nhan"
              ? "Phiếu đã có người nhận, chỉ xem."
              : quaGioTuDong(phieu.ngay)
                ? `Đã quá ${GIO_TU_DONG}, chỉ quản trị sửa được.`
                : duocDem
                  ? "Đã quá 15 phút: checklist và tiền chỉ xem. Bạn còn trong ca nên vẫn sửa được số đếm (lưu thành lần đếm mới)."
                  : "Đã quá 15 phút, phiếu chỉ xem."}
          </p>
        )}
      </header>

      <div className="flex flex-col gap-4">
        {phieu.loai === "mo_ca" ? (
          <>
            {vung(
              duocSua,
              <KhoiBuoc so="01" tieuDe="Checklist" xong={duMuc && !loiVT}>
                {dsChecklist}
                {coVatTu && (
                  <div className="flex flex-col gap-2 pt-1">
                    <h3 className="m-0 text-[15px] font-semibold text-den">Vật tư</h3>
                    {dsVatTu}
                  </div>
                )}
              </KhoiBuoc>,
            )}
            {vung(
              duocDem,
              <KhoiBuoc so="02" tieuDe="Kiểm tra số lượng sản phẩm" xong={demDu}>
                {noiDungDem}
              </KhoiBuoc>,
            )}
            {vung(
              duocSua,
              <KhoiBuoc so="03" tieuDe="Nhập quỹ đầu ca" xong={!laNhap || tien.quy_dau > 0}>
                <OSo
                  id={`quy-dau-${p}`}
                  nhan="Quỹ tiền mặt đầu ca"
                  giaTri={tien.quy_dau}
                  onDoi={(so) => datTien("quy_dau", so)}
                  goiY="Đếm tiền lẻ trong két lúc mở quầy."
                />
              </KhoiBuoc>,
            )}
          </>
        ) : (
          <>
            {vung(
              duocSua,
              <>
                <Khoi tieuDe="Checklist">{dsChecklist}</Khoi>
                {coVatTu && <Khoi tieuDe="Vật tư">{dsVatTu}</Khoi>}
              </>,
            )}
            {khongDem
              ? xemDem && vung(duocSua, <Khoi tieuDe="Đếm quầy">{khoiXemDem}</Khoi>)
              : onBatDauDem && vung(duocDem, <Khoi tieuDe="Đếm quầy">{noiDungDem}</Khoi>)}
          </>
        )}
        <fieldset disabled={!duocSua || dangGui} className="m-0 p-0 border-none min-w-0 flex flex-col gap-4">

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
              <DongTong nhan="Tổng doanh thu ca" soTien={doanhThu} nhanManh />
            </Khoi>

            <Khoi tieuDe="Tiền mặt và hoá đơn">
              <OSo
                id={`tien-mat-${p}`}
                nhan="Tổng tiền mặt hiện có"
                giaTri={tien.tien_mat_thuc}
                onDoi={(s) => datTien("tien_mat_thuc", s)}
                goiY="Đếm hết tiền mặt đang có trong két."
              />
              <OChu
                id={`hoa-don-do-${p}`}
                nhan="Số hoá đơn đỏ cần xuất trong ca"
                giaTri={tien.hoa_don_do}
                onDoi={(c) => datTien("hoa_don_do", c)}
                goiY="Không có thì để trống."
              />
            </Khoi>
          </div>
        )}

        {cheDoQT && nhanDaXong && (
          <Khoi tieuDe="Trạng thái nhận ca">
            <div role="radiogroup" aria-label="Trạng thái nhận ca" className="flex flex-wrap gap-2">
              {(
                [
                  ["xong", "Đã nhận"],
                  ["bao_lech", "Có sai sót"],
                ] as const
              ).map(([gt, nhan]) => (
                <button
                  key={gt}
                  type="button"
                  role="radio"
                  aria-checked={ttQT === gt}
                  onClick={() => setTtQT(gt)}
                  className={`min-h-[44px] px-4 rounded-full border text-[15px] font-medium cursor-pointer ${
                    ttQT === gt ? "bg-den border-den text-trang" : "bg-trang border-vien text-den"
                  }`}
                >
                  {nhan}
                </button>
              ))}
            </div>
            {ttQT === "bao_lech" && (
              <OChu id={`qt-lech-${p}`} nhan="Ghi chú sai sót" batBuoc nhieuDong giaTri={lyDoQT} onDoi={setLyDoQT} />
            )}
          </Khoi>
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
      </div>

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
          {laNhap && !khongDem && demThieu && tienDoDem && (
            <p
              className="m-0 rounded-[12px] bg-vang-nhat border border-soi px-3 py-2 text-[14px] font-medium"
              data-canh-bao-dem
            >
              Đếm quầy mới xác nhận {tienDoDem.xong}/{tienDoDem.tong} mã. Vẫn hoàn tất được, nhưng nên đếm đủ.
            </p>
          )}
          {laNhap && cuaToi && daLuuNhap && (
            <p className="m-0 text-[13px] text-xam" data-nhap-may={daLuuNhap.loi ? "loi" : "da-gui"}>
              {daLuuNhap.loi
                ? "Chưa gửi được nháp lên máy chủ. Số vẫn giữ trên máy này và sẽ tự gửi lại."
                : `Đã tự lưu nháp lúc ${gioPhutVN(daLuuNhap.luc)}. Nhớ bấm nút dưới để chốt phiếu.`}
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

      {cheDoQT && (
        <section aria-label="Lưu sửa quản trị" className="flex flex-col gap-2">
          {xacNhanQT ? (
            <div
              role="dialog"
              aria-label="Xác nhận sửa phiếu"
              className="rounded-[20px] border border-vien bg-trang p-4 flex flex-col gap-3"
            >
              <p className="m-0 text-[16px] font-semibold">Sửa phiếu của {ten(phieu.nguoi_lap)}?</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={luuQT} disabled={dangGui} className={LOP_NUT_CHINH}>
                  {dangGui ? "Đang lưu…" : "Xác nhận sửa"}
                </button>
                <button type="button" onClick={() => setXacNhanQT(false)} disabled={dangGui} className={LOP_NUT_PHU}>
                  Thôi
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setXacNhanQT(true)} disabled={dangGui} className={LOP_NUT_CHINH}>
                Lưu (quản trị)
              </button>
              <button type="button" onClick={thoiQT} disabled={dangGui} className={LOP_NUT_PHU}>
                Bỏ sửa
              </button>
            </div>
          )}
        </section>
      )}

      {duocHuy && (
        <section aria-label="Huỷ phiếu nháp" className="flex flex-col items-start gap-2">
          {moHuy ? (
            <div className="w-full rounded-[20px] border border-vien p-4 flex flex-col gap-3">
              <OChu
                id={`ly-do-huy-${p}`}
                nhan="Lý do huỷ (không bắt buộc)"
                giaTri={lyDoHuy}
                onDoi={setLyDoHuy}
              />
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={huyNhap} disabled={dangGui} className={LOP_NUT_CHINH}>
                  Xác nhận huỷ
                </button>
                <button type="button" onClick={() => setMoHuy(false)} className={LOP_NUT_PHU}>
                  Không huỷ
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setMoHuy(true)} className={LOP_NUT_PHU}>
              Huỷ phiếu nháp
            </button>
          )}
        </section>
      )}

      {choToiNhan && (
        <section aria-label="Nhận ca" className="rounded-[20px] border border-vien p-4 flex flex-col gap-3">
          <p className="m-0 text-[15px]">
            Kiểm tiền và quầy theo phiếu trên. Đúng thì xác nhận, sai thì bấm Có sai sót.
          </p>
          {moBaoLech && (
            <>
              <OChu
                id={`bao-lech-${p}`}
                nhan="Ghi chú sai sót"
                batBuoc
                nhieuDong
                giaTri={lyDoLech}
                onDoi={setLyDoLech}
              />
              <div className="flex flex-col gap-2">
                <span className="text-[14px] font-medium">
                  Ảnh kèm ({anhSaiSot.length}/{SO_ANH_SAI_SOT_TOI_DA})
                </span>
                {anhSaiSot.length > 0 && (
                  <ul aria-label="Ảnh đã chọn" className="m-0 p-0 list-none flex flex-wrap gap-2">
                    {anhSaiSot.map((du, i) => (
                      <li key={`${i}-${du.length}`} className="relative">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={du}
                          alt={`Ảnh sai sót ${i + 1}`}
                          className="w-[84px] h-[84px] object-cover rounded-[12px] border border-vien"
                        />
                        <button
                          type="button"
                          disabled={dangGui}
                          aria-label={`Bỏ ảnh ${i + 1}`}
                          onClick={() => {
                            // Ảnh đã tải lên Drive nằm đầu danh sách: bỏ ảnh thì tải lại từ đầu
                            anhDaTai.current = [];
                            setAnhSaiSot((ds) => ds.filter((_, j) => j !== i));
                          }}
                          className="absolute -top-2 -right-2 w-[44px] h-[44px] flex items-start justify-end cursor-pointer"
                        >
                          <span
                            aria-hidden="true"
                            className="w-[26px] h-[26px] rounded-full bg-den text-trang text-[15px] leading-[26px] text-center"
                          >
                            ×
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {anhSaiSot.length < SO_ANH_SAI_SOT_TOI_DA && (
                  <>
                    <label
                      htmlFor={`anh-sai-sot-${p}`}
                      className={`${LOP_NUT_PHU} inline-flex items-center self-start ${dangGui ? "opacity-50" : ""}`}
                    >
                      Thêm ảnh
                    </label>
                    <input
                      id={`anh-sai-sot-${p}`}
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={dangGui}
                      className="sr-only"
                      onChange={(e) => {
                        void themAnh(e.target.files);
                        e.target.value = "";
                      }}
                    />
                  </>
                )}
              </div>
            </>
          )}
          {tienDo && (
            <p role="status" className="m-0 text-[14px] font-medium">
              {tienDo}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {!moBaoLech ? (
              <>
                <button type="button" disabled={dangGui} onClick={() => nhan(false)} className={LOP_NUT_CHINH}>
                  Xác nhận nhận ca
                </button>
                <button type="button" disabled={dangGui} onClick={() => setMoBaoLech(true)} className={LOP_NUT_PHU}>
                  Có sai sót
                </button>
              </>
            ) : (
              <>
                <button type="button" disabled={dangGui} onClick={() => nhan(true)} className={LOP_NUT_CHINH}>
                  {dangGui ? "Đang gửi…" : "Gửi sai sót"}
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

      <KhoiBinhLuan phieu={phieu} toiId={hn.toi.id} />
    </div>
  );
}
