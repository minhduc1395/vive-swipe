"use client";

import { useCallback, useEffect, useState } from "react";
import { layTokenNhanVien } from "@/lib/nhan-vien/auth";
import { TEN_PHIEU } from "@/lib/ca/hien-thi";
import { ngayNgan } from "@/lib/ca/lich-truc";
import { gioNgayVN } from "@/lib/ca/quan-tri-sua";
import {
  NHAN_TRANG_THAI_YEU_CAU,
  PHAN_HOI_YEU_CAU_MAX,
} from "@/lib/ca/yeu-cau-sua";
import type { TrangThaiYeuCauSua } from "@/lib/ca/types";
import { BaoLoi, LOP_NUT_PHU, Quay } from "../lich-su/KhungCa";
import { XemPhieu } from "../lich-su/XemPhieu";
import {
  actionDsYeuCauSua,
  actionDuyetYeuCauSua,
  type DsYeuCauSuaQuanLy,
} from "./actions";

const MAU_NHAN: Record<TrangThaiYeuCauSua, string> = {
  cho_duyet: "bg-vang-nhat text-den",
  dong_y: "bg-oliu-nhat text-xanh-dam",
  tu_choi: "bg-loi-nen text-loi",
  da_sua: "bg-oliu-nhat text-xanh-dam",
  khong_sua_duoc: "bg-loi-nen text-loi",
};

export function YeuCauSuaMan({
  onKhongQuyen,
  onCapNhatDem,
}: {
  onKhongQuyen: () => void;
  onCapNhatDem?: (soCho: number) => void;
}) {
  const [duLieu, setDuLieu] = useState<DsYeuCauSuaQuanLy | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [phanHoi, setPhanHoi] = useState<Record<string, string>>({});
  const [dangDuyet, setDangDuyet] = useState<string | null>(null);
  const [xemPhieuId, setXemPhieuId] = useState<string | null>(null);

  const tai = useCallback(async () => {
    const kq = await actionDsYeuCauSua(await layTokenNhanVien());
    if (!kq.ok) {
      if (kq.ma === "khong_quyen") return onKhongQuyen();
      setLoi(kq.loi);
      return;
    }
    setLoi(null);
    setDuLieu(kq.data);
    onCapNhatDem?.(kq.data.choDuyet.length);
  }, [onKhongQuyen, onCapNhatDem]);

  useEffect(() => {
    let huy = false;
    (async () => {
      const kq = await actionDsYeuCauSua(await layTokenNhanVien());
      if (huy) return;
      if (!kq.ok) {
        if (kq.ma === "khong_quyen") return onKhongQuyen();
        setLoi(kq.loi);
        return;
      }
      setLoi(null);
      setDuLieu(kq.data);
      onCapNhatDem?.(kq.data.choDuyet.length);
    })();
    return () => {
      huy = true;
    };
  }, [onKhongQuyen, onCapNhatDem]);

  async function duyet(id: string, trangThai: "dong_y" | "tu_choi") {
    setLoi(null);
    setDangDuyet(id);
    try {
      const kq = await actionDuyetYeuCauSua(
        await layTokenNhanVien(),
        id,
        trangThai,
        phanHoi[id] ?? "",
      );
      if (!kq.ok) {
        if (kq.ma === "khong_quyen") return onKhongQuyen();
        setLoi(kq.loi);
        return;
      }
      setPhanHoi((cu) => {
        const tiep = { ...cu };
        delete tiep[id];
        return tiep;
      });
      await tai();
    } finally {
      setDangDuyet(null);
    }
  }

  if (xemPhieuId) {
    return (
      <XemPhieu
        id={xemPhieuId}
        laQuanTri
        onDong={() => setXemPhieuId(null)}
      />
    );
  }

  if (!duLieu && !loi) return <Quay />;

  const ten = (id: string | null) => (id ? (duLieu?.tenNguoi[id] ?? id) : "—");
  const thongTinPhieu = (phieuId: string) => {
    const p = duLieu?.phieuMap[phieuId];
    if (!p) return "Phiếu ca";
    return `${TEN_PHIEU[p.loai] ?? p.loai} · ${ngayNgan(p.ngay)}`;
  };

  return (
    <div className="flex flex-col gap-6 min-w-0">
      {loi && <BaoLoi loi={loi} />}

      <section aria-label="Yêu cầu đang chờ duyệt" className="flex flex-col gap-3">
        <h2 className="m-0 text-[18px] font-semibold">
          Đang chờ duyệt ({duLieu?.choDuyet.length ?? 0})
        </h2>
        {duLieu && duLieu.choDuyet.length === 0 ? (
          <p className="m-0 rounded-[20px] border border-vien bg-kem p-4 text-[14px] text-xam">
            Không có yêu cầu sửa nào đang chờ duyệt.
          </p>
        ) : (
          <ul className="m-0 p-0 list-none flex flex-col gap-3" data-testid="ds-ycs-cho-duyet">
            {duLieu?.choDuyet.map((y) => (
              <li
                key={y.id}
                className="rounded-[20px] border border-vien bg-trang p-4 flex flex-col gap-3"
                data-testid={`ycs-${y.id}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="m-0 font-semibold text-[15px]">{thongTinPhieu(y.phieu_id)}</p>
                    <p className="m-0 text-[13px] text-xam">
                      {ten(y.nguoi_gui)} · {gioNgayVN(y.gui_luc)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setXemPhieuId(y.phieu_id)}
                    className={`${LOP_NUT_PHU} text-[13px]`}
                  >
                    Mở phiếu
                  </button>
                </div>

                <p className="m-0 rounded-[14px] bg-kem px-3 py-2 text-[14px] whitespace-pre-wrap break-words">
                  {y.noi_dung}
                </p>

                <div className="flex flex-col gap-2">
                  <label htmlFor={`ph-${y.id}`} className="text-[13px] text-xam">
                    Lời nhắn (không bắt buộc, tối đa {PHAN_HOI_YEU_CAU_MAX} ký tự)
                  </label>
                  <input
                    id={`ph-${y.id}`}
                    type="text"
                    maxLength={PHAN_HOI_YEU_CAU_MAX}
                    value={phanHoi[y.id] ?? ""}
                    onChange={(e) => setPhanHoi((cu) => ({ ...cu, [y.id]: e.target.value }))}
                    placeholder="Ghi chú hoặc lý do từ chối..."
                    className="min-h-[44px] w-full rounded-[12px] border border-vien bg-trang px-3 text-[14px] outline-none focus:border-den"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={dangDuyet === y.id}
                    onClick={() => duyet(y.id, "dong_y")}
                    className="min-h-[44px] px-5 rounded-full bg-den text-trang text-[14px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Đồng ý
                  </button>
                  <button
                    type="button"
                    disabled={dangDuyet === y.id}
                    onClick={() => duyet(y.id, "tu_choi")}
                    className="min-h-[44px] px-5 rounded-full bg-trang border border-loi text-loi text-[14px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Từ chối
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Lịch sử đã xử lý" className="flex flex-col gap-3">
        <h2 className="m-0 text-[18px] font-semibold">
          Đã xử lý 30 ngày qua ({duLieu?.lichSu.length ?? 0})
        </h2>
        {duLieu && duLieu.lichSu.length === 0 ? (
          <p className="m-0 text-[14px] text-xam">Chưa có yêu cầu nào đã xử lý.</p>
        ) : (
          <ul className="m-0 p-0 list-none flex flex-col gap-2" data-testid="ds-ycs-lich-su">
            {duLieu?.lichSu.map((y) => (
              <li
                key={y.id}
                className="rounded-[16px] border border-vien bg-trang p-3.5 flex flex-col gap-1.5 text-[14px]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{thongTinPhieu(y.phieu_id)}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${MAU_NHAN[y.trang_thai]}`}>
                    {NHAN_TRANG_THAI_YEU_CAU[y.trang_thai]}
                  </span>
                </div>
                <p className="m-0 text-[12px] text-xam">
                  Gửi: {ten(y.nguoi_gui)} ({gioNgayVN(y.gui_luc)})
                  {y.duyet_luc ? ` · Duyệt: ${ten(y.duyet_boi)} (${gioNgayVN(y.duyet_luc)})` : ""}
                </p>
                <p className="m-0 whitespace-pre-wrap break-words">{y.noi_dung}</p>
                {y.phan_hoi && <p className="m-0 text-[13px] text-xam">Lời nhắn: {y.phan_hoi}</p>}
                {y.ghi_chu_xu_ly && <p className="m-0 text-[13px] text-xam">Xử lý: {y.ghi_chu_xu_ly}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
