"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  dangXuatNhanVienLocal,
  layPhienNhanVienLocal,
  layTokenNhanVien,
  type PhienNhanVien,
} from "@/lib/nhan-vien/auth";
import { DangNhapNhanVien } from "../DangNhapNhanVien";
import { TabNhanVien } from "../TabNhanVien";
import { actionHomNayCa, actionTaoPhieu, type HomNayCa } from "./actions";
import { actionDanhSachThongBao, type DuLieuBangThongBao } from "./actions-thong-bao";
import type { LoaiPhieu } from "@/lib/ca/types";
import {
  thongBaoDangHien,
  thongBaoNoiBatHomNay,
  type CaThongBao,
} from "@/lib/ca/thong-bao-so-tay";
import { BangThongBao } from "./BangThongBao";
import { HomNay } from "./HomNay";
import { PhieuCa } from "./PhieuCa";
import { LichTruc } from "./LichTruc";
import { DemTon, XemDemPhieu, useBanNhapDem } from "./DemTon";
import { SoTay } from "./SoTay";
import { ThanhTabCa, type TabCaChinh } from "./ThanhTabCa";
import { TonHang, useTonHang, type ViecTon } from "./TonHang";
import { danhSachDangDem, thuTuGoiYDem, tienDoDangDem } from "@/lib/ca/dem-nhap";
import { docNhapMayCua, dsNhapMay, ghiNhapMay, guiNhapMay, xoaNhapMay } from "@/lib/ca/nhap-may";

/**
 * BOD 13/12: mở app thì gửi mọi nháp phiếu còn sót trên máy (kể cả nháp tiền kiểu cũ), để số
 * đã nhập mà quên bấm hoàn tất không chỉ nằm trong trình duyệt. Server quyết ghi vào phiếu
 * (phiếu còn nháp) hay cất chờ quản trị xem (phiếu đã tự đóng).
 */
async function guiNhapConSot(): Promise<void> {
  const ds = dsNhapMay();
  if (ds.length === 0) return;
  const token = await layTokenNhanVien();
  if (!token) return;
  for (const n of ds) {
    const cach = await guiNhapMay(token, n);
    if (cach === null) continue; // lỗi mạng / hết phiên: để lần mở sau
    const hienTai = docNhapMayCua(n.phieuId);
    if (!hienTai || hienTai.luc !== n.luc) continue; // máy vừa ghi bản mới hơn
    if (cach === "phieu") ghiNhapMay({ ...hienTai, daGui: true });
    else xoaNhapMay(n.phieuId);
  }
}

/** Màn Tồn hàng mở từ lối tắt Hôm nay (`?m=`), kèm việc mở sẵn (#207; `dem` là link cũ). */
const MAN_TON: Record<string, ViecTon | null> = {
  ton: null,
  dem: "dem-quay",
  "ra-ke": "ra-ke",
  nhan: "nhan",
  loi: "loi",
};

/** Phiếu ca + Đếm quầy điền sẵn gắn vào phiếu (dòng đếm có `phieu_id`, #207). Giao ca không đếm. */
function PhieuCoDem(
  props: Omit<React.ComponentProps<typeof PhieuCa>, "tienDoDem" | "onBatDauDem" | "khoiDem" | "dangDem" | "xemDem">,
) {
  const [moDem, setMoDem] = useState(false);
  const { data, ton, tai } = useTonHang();
  const [ban, doiBan] = useBanNhapDem(props.hn.toi.id, "quay", props.phieu.id, props.hn.ngay);
  // BOD 12/12: tiến độ theo dòng đếm gắn đúng phiếu này (phiếu sau đếm lại không làm tụt số)
  const demPhieu = useMemo(() => data?.demPhieu?.[props.phieu.id] ?? {}, [data, props.phieu.id]);
  const tienDo = data
    ? tienDoDangDem(
        ton,
        "quay",
        danhSachDangDem(ban, [...new Set([...thuTuGoiYDem(ton, "quay", props.phieu.id), ...Object.keys(demPhieu)])]),
        { phieuId: props.phieu.id, demPhieu },
      )
    : undefined;
  // BOD 13/12: giao giữa ca không đếm sản phẩm (chỉ đếm lúc mở ca và kết ca).
  // Phiếu giao ca đã có số đếm từ trước thì chỉ hiện để xem.
  if (props.phieu.loai === "giao_ca") {
    return (
      <PhieuCa
        {...props}
        xemDem={
          data && Object.keys(demPhieu).length > 0 ? (
            <XemDemPhieu demPhieu={demPhieu} tenNguoi={data.tenNguoi} />
          ) : undefined
        }
      />
    );
  }
  return (
    <PhieuCa
      {...props}
      tienDoDem={tienDo ? { xong: tienDo.xong, tong: tienDo.tong } : undefined}
      dangDem={moDem}
      xemDem={data ? <XemDemPhieu demPhieu={demPhieu} tenNguoi={data.tenNguoi} /> : undefined}
      onBatDauDem={() => setMoDem((m) => !m)}
      khoiDem={
        moDem && data ? (
          <DemTon
            noi="quay"
            ton={ton}
            tenNguoi={data.tenNguoi}
            phieuId={props.phieu.id}
            onDaLuu={tai}
            ban={ban}
            doiBan={doiBan}
            demPhieu={demPhieu}
          />
        ) : null
      }
    />
  );
}

function Quay() {
  return (
    <div className="w-full min-h-[300px] flex items-center justify-center" aria-label="Đang tải">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-den" />
    </div>
  );
}

export function CaClient() {
  const [phien, setPhien] = useState<PhienNhanVien | null>(null);
  const [daKiemTra, setDaKiemTra] = useState(false);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setPhien(layPhienNhanVienLocal());
    setDaKiemTra(true);
    /* eslint-enable react-hooks/set-state-in-effect */
    const doi = () => setPhien(layPhienNhanVienLocal());
    window.addEventListener("vive_staff_auth_changed", doi);
    return () => window.removeEventListener("vive_staff_auth_changed", doi);
  }, []);

  if (!daKiemTra) return <Quay />;
  if (!phien) return <DangNhapNhanVien onDangNhapThanhCong={(p) => setPhien(p)} />;
  // Đổi tài khoản thì dựng lại màn để không lẫn dữ liệu người trước
  return <ManCa key={`${phien.email}-${phien.dangNhapLuc}`} phien={phien} />;
}

function ManCa({ phien }: { phien: PhienNhanVien }) {
  const router = useRouter();
  const pathname = usePathname();
  const thamSo = useSearchParams();
  const phieuId = thamSo.get("p");
  const mTon = thamSo.get("m") ?? "";
  const tabParam = thamSo.get("tab") ?? "";
  const manTon = Object.hasOwn(MAN_TON, mTon) || tabParam === "ton-hang";
  const manLich = mTon === "lich" || tabParam === "lich-truc";
  const manThongBao = tabParam === "thong-bao";
  const manSoTay = tabParam === "so-tay";
  const dangChonTab: TabCaChinh = manThongBao
    ? "thong-bao"
    : manTon
      ? "ton-hang"
      : manLich
        ? "lich-truc"
        : manSoTay
          ? "so-tay"
          : "hom-nay";

  const [hn, setHn] = useState<HomNayCa | null>(null);
  const [tbNoiBat, setTbNoiBat] = useState<CaThongBao[]>([]);
  const [daDocIds, setDaDocIds] = useState<number[]>([]);
  const [chuaDoc, setChuaDoc] = useState(0);
  const [loi, setLoi] = useState<string | null>(null);
  const [dangTao, setDangTao] = useState(false);

  const apDungThongBao = useCallback((d: DuLieuBangThongBao) => {
    const dangHien = thongBaoDangHien(d.danhSach, d.ngayHomNay, Date.parse(d.bayGio));
    setDaDocIds(d.daDocIds);
    setChuaDoc(d.chuaDoc);
    setTbNoiBat(thongBaoNoiBatHomNay(dangHien, new Set(d.daDocIds), 2));
  }, []);

  const tai = useCallback(async () => {
    const token = await layTokenNhanVien();
    const [kq, kqTb] = await Promise.all([
      actionHomNayCa(token),
      actionDanhSachThongBao(token),
    ]);
    if (kq.ok) {
      setHn(kq.data);
      setLoi(null);
    } else {
      setLoi(kq.loi);
      if (kq.ma === "chua_dang_nhap") dangXuatNhanVienLocal();
    }
    if (kqTb.ok) apDungThongBao(kqTb.data);
  }, [apDungThongBao]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void tai();
  }, [tai, phieuId, dangChonTab]);

  useEffect(() => {
    void guiNhapConSot();
  }, []);

  // Máy quầy để mở cả ngày: quay lại tab thì tải lại để thấy phiếu người khác vừa giao
  useEffect(() => {
    const khiHien = () => {
      if (document.visibilityState === "visible") void tai();
    };
    document.addEventListener("visibilitychange", khiHien);
    return () => document.removeEventListener("visibilitychange", khiHien);
  }, [tai]);

  // Thông báo mới (đăng từ SQL/agent hoặc tới giờ hẹn) tự hiện chấm đỏ, không cần tải lại trang
  useEffect(() => {
    const id = window.setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const kq = await actionDanhSachThongBao(await layTokenNhanVien());
      if (kq.ok) apDungThongBao(kq.data);
    }, 60_000);
    return () => window.clearInterval(id);
  }, [apDungThongBao]);

  const moPhieu = (id: string | null) =>
    router.push(id ? `${pathname}?p=${encodeURIComponent(id)}` : pathname);
  const chonTab = (tab: TabCaChinh) =>
    router.push(
      tab === "hom-nay" ? pathname : `${pathname}?tab=${encodeURIComponent(tab)}`,
    );

  const batDau = async (loai: LoaiPhieu, thayCho?: string) => {
    if (dangTao) return;
    setDangTao(true);
    setLoi(null);
    const kq = await actionTaoPhieu(await layTokenNhanVien(), { loai, thay_cho: thayCho ?? null });
    setDangTao(false);
    if (!kq.ok) return setLoi(kq.loi);
    await tai();
    moPhieu(kq.data.id);
  };

  const phieu = phieuId && hn ? hn.phieu.find((p) => p.id === phieuId) : null;
  const laQuanTri = (hn?.toi.vaiTro ?? phien.vaiTro) === "quan_tri";

  return (
    <div className="w-full max-w-[1280px] mx-auto flex flex-col gap-4 text-den">
      <TabNhanVien
        dangChon={manThongBao && !phieuId ? "thong_bao" : "ca"}
        chuaDoc={chuaDoc}
        ten={hn?.toi.ten ?? phien.ten}
      />
      {/* BOD 12/12: tab con của Ca chỉ hiện khi đang ở Ca làm việc (Thông báo đã là tab trên cùng) */}
      {!(manThongBao && !phieuId) && (
        <ThanhTabCa
          dangChon={dangChonTab}
          laQuanTri={laQuanTri}
          onChonTab={chonTab}
          onDangXuat={() => dangXuatNhanVienLocal()}
        />
      )}
      {/* Nội dung căn trái thẳng mép tab trên cùng (BOD 12/12) */}
      <div className="w-full max-w-[960px] flex flex-col gap-4 pb-24 md:pb-10">
        {loi && (
          <p role="alert" className="m-0 rounded-[14px] bg-loi-nen border border-loi-vien p-3 text-[14px] text-loi">
            {loi}
          </p>
        )}
        {!hn ? (
          loi ? null : (
            <Quay />
          )
        ) : phieuId ? (
          phieu ? (
            <PhieuCoDem
              key={phieu.id}
              phieu={phieu}
              hn={hn}
              onVe={() => moPhieu(null)}
              onDoi={tai}
              onLapLai={() => batDau(phieu.loai, phieu.id)}
            />
          ) : (
            <div className="flex flex-col items-start gap-3">
              <p className="m-0 text-[15px]">Không tìm thấy phiếu này trong hôm nay.</p>
              <button
                type="button"
                onClick={() => moPhieu(null)}
                className="min-h-[44px] px-5 rounded-full border border-vien bg-trang text-[15px] font-medium cursor-pointer"
              >
                Về Hôm nay
              </button>
            </div>
          )
        ) : manThongBao ? (
          <BangThongBao laQuanTri={laQuanTri} onCapNhatChuaDoc={setChuaDoc} />
        ) : manSoTay ? (
          <SoTay laQuanTri={laQuanTri} />
        ) : manLich ? (
          <div className="flex flex-col gap-4">
            <h1 className="m-0 text-[24px] font-bold">Lịch trực</h1>
            <LichTruc homNay={hn.ngay} chiXem={!laQuanTri} />
          </div>
        ) : manTon ? (
          <div className="flex flex-col gap-4">
            <h1 className="m-0 text-[24px] font-bold">Tồn hàng</h1>
            <TonHang key={mTon || "ton"} toi={hn.toi} idThu={hn.idThu} viecDau={MAN_TON[mTon] ?? null} />
          </div>
        ) : (
          <HomNay
            hn={hn}
            dangTao={dangTao}
            thongBaoNoiBat={tbNoiBat}
            daDocIds={daDocIds}
            onBatDau={batDau}
            onMo={moPhieu}
            onMoThongBao={() => chonTab("thong-bao")}
          />
        )}
      </div>
    </div>
  );
}
