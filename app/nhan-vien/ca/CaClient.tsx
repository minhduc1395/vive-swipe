"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  dangXuatNhanVienLocal,
  layPhienNhanVienLocal,
  layTokenNhanVien,
  type PhienNhanVien,
} from "@/lib/nhan-vien/auth";
import { DangNhapNhanVien } from "../DangNhapNhanVien";
import { NutDoiMatKhau } from "../DoiMatKhau";
import { TabNhanVien } from "../TabNhanVien";
import { actionHomNayCa, actionTaoPhieu, type HomNayCa } from "./actions";
import type { LoaiPhieu } from "@/lib/ca/types";
import { HomNay } from "./HomNay";
import { PhieuCa } from "./PhieuCa";
import { NhapHang } from "./NhapHang";
import { LichTruc } from "./LichTruc";
import type { CheDoNhap } from "@/lib/ca/nhap-hang";

/** Màn nhập mở từ lối tắt Hôm nay (`?m=`). */
const MAN_NHAP: Record<string, { ten: string; cheDo: CheDoNhap }> = {
  dem: { ten: "Đếm hàng", cheDo: { bang: "ca_dem_hang", noi: "ke" } },
  "ra-ke": { ten: "Lấy ra kệ", cheDo: { bang: "ca_xuat_nhap_kho", noi: "ra_ke" } },
  nhan: { ten: "Nhận hàng", cheDo: { bang: "ca_xuat_nhap_kho", noi: "nhap_kho" } },
  loi: { ten: "Hàng lỗi", cheDo: { bang: "ca_hang_loi", noi: "hong_tai_quay" } },
};

/** Phiếu ca + màn đếm hàng gắn vào phiếu (dòng đếm có `phieu_id`). */
function PhieuCoDem(props: Omit<React.ComponentProps<typeof PhieuCa>, "soDaDem" | "onBatDauDem" | "khoiDem" | "dangDem">) {
  const [moDem, setMoDem] = useState(false);
  const [soDaDem, setSoDaDem] = useState(0);
  return (
    <PhieuCa
      {...props}
      soDaDem={soDaDem}
      dangDem={moDem}
      onBatDauDem={() => setMoDem((m) => !m)}
      khoiDem={
        <NhapHang
          cheDo={{ bang: "ca_dem_hang", noi: "ke" }}
          toi={props.hn.toi}
          idThu={props.hn.idThu}
          phieuId={props.phieu.id}
          thuGon={!moDem}
          onSoDaDem={setSoDaDem}
        />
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
  const man = MAN_NHAP[thamSo.get("m") ?? ""] ?? null;
  const manLich = thamSo.get("m") === "lich";
  const [hn, setHn] = useState<HomNayCa | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [dangTao, setDangTao] = useState(false);

  const tai = useCallback(async () => {
    const kq = await actionHomNayCa(await layTokenNhanVien());
    if (kq.ok) {
      setHn(kq.data);
      setLoi(null);
    } else {
      setLoi(kq.loi);
      if (kq.ma === "chua_dang_nhap") dangXuatNhanVienLocal();
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void tai();
  }, [tai, phieuId, manLich]);

  // Máy quầy để mở cả ngày: quay lại tab thì tải lại để thấy phiếu người khác vừa giao
  useEffect(() => {
    const khiHien = () => {
      if (document.visibilityState === "visible") void tai();
    };
    document.addEventListener("visibilitychange", khiHien);
    return () => document.removeEventListener("visibilitychange", khiHien);
  }, [tai]);

  const moPhieu = (id: string | null) =>
    router.push(id ? `${pathname}?p=${encodeURIComponent(id)}` : pathname);
  const moMan = (m: string) => router.push(`${pathname}?m=${encodeURIComponent(m)}`);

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

  return (
    <div className="w-full max-w-[1280px] mx-auto flex flex-col gap-4 text-den">
      <div className="flex flex-wrap items-center gap-3">
        <TabNhanVien dangChon="ca" />
      </div>
      <div className="w-full max-w-[960px] mx-auto flex flex-col gap-4 pb-10">
        <div className="flex items-center justify-end gap-3 px-1">
          <span className="text-[14px] text-xam font-medium">{hn?.toi.ten ?? phien.ten}</span>
          <NutDoiMatKhau />
          <button
            type="button"
            onClick={() => dangXuatNhanVienLocal()}
            className="min-h-[44px] px-2 text-[14px] text-xam hover:text-den underline cursor-pointer"
          >
            Đăng xuất
          </button>
        </div>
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
        ) : manLich && hn.toi.vaiTro === "quan_tri" ? (
          <div className="flex flex-col gap-4">
            <button
              type="button"
              onClick={() => moPhieu(null)}
              className="self-start min-h-[44px] pr-3 text-[15px] text-xam hover:text-den cursor-pointer"
            >
              ← Hôm nay
            </button>
            <h1 className="m-0 text-[24px] font-bold">Lịch trực</h1>
            <LichTruc homNay={hn.ngay} />
          </div>
        ) : man ? (
          <div className="flex flex-col gap-4">
            <button
              type="button"
              onClick={() => moPhieu(null)}
              className="self-start min-h-[44px] pr-3 text-[15px] text-xam hover:text-den cursor-pointer"
            >
              ← Hôm nay
            </button>
            <h1 className="m-0 text-[24px] font-bold">{man.ten}</h1>
            <NhapHang key={man.ten} cheDo={man.cheDo} toi={hn.toi} idThu={hn.idThu} />
          </div>
        ) : (
          <HomNay hn={hn} dangTao={dangTao} onBatDau={batDau} onMo={moPhieu} onMoMan={moMan} />
        )}
      </div>
    </div>
  );
}
