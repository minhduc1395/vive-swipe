"use client";

import { useEffect, useState } from "react";
import { layTokenNhanVien } from "@/lib/nhan-vien/auth";
import { gioNgayVN } from "@/lib/ca/quan-tri-sua";
import {
  NHAN_TRANG_THAI_YEU_CAU,
  NOI_DUNG_YEU_CAU_MAX,
  NOI_DUNG_YEU_CAU_MIN,
  duocGuiYeuCauSua,
  kiemTraNoiDungYeuCau,
} from "@/lib/ca/yeu-cau-sua";
import type { CaPhieu, CaYeuCauSua, TrangThaiYeuCauSua } from "@/lib/ca/types";
import { actionGuiYeuCauSua, actionYeuCauSuaPhieu } from "./actions";

const MAU_NHAN: Record<TrangThaiYeuCauSua, string> = {
  cho_duyet: "bg-vang-nhat text-den",
  dong_y: "bg-oliu-nhat text-xanh-dam",
  tu_choi: "bg-loi-nen text-loi",
  da_sua: "bg-oliu-nhat text-xanh-dam",
  khong_sua_duoc: "bg-loi-nen text-loi",
};

export function KhoiYeuCauSua({
  phieu,
  toiId,
  laQuanTri = false,
}: {
  phieu: Pick<CaPhieu, "id" | "trang_thai" | "nguoi_lap">;
  toiId: string;
  laQuanTri?: boolean;
}) {
  const [ds, setDs] = useState<CaYeuCauSua[]>([]);
  const [daTai, setDaTai] = useState(false);
  const [moForm, setMoForm] = useState(false);
  const [noiDung, setNoiDung] = useState("");
  const [loi, setLoi] = useState<string | null>(null);
  const [dangGui, setDangGui] = useState(false);

  const duocGui = duocGuiYeuCauSua(phieu, toiId);

  useEffect(() => {
    if (phieu.trang_thai === "nhap") return;
    let huy = false;
    (async () => {
      const kq = await actionYeuCauSuaPhieu(await layTokenNhanVien(), phieu.id);
      if (huy) return;
      if (kq.ok) setDs(kq.data.ds);
      setDaTai(true);
    })();
    return () => {
      huy = true;
    };
  }, [phieu.id, phieu.trang_thai]);

  if (phieu.trang_thai === "nhap") return null;
  if (!duocGui && !laQuanTri && (!daTai || ds.length === 0)) return null;

  async function gui() {
    setLoi(null);
    const kt = kiemTraNoiDungYeuCau(noiDung);
    if (!kt.ok) {
      setLoi(kt.loi);
      return;
    }
    setDangGui(true);
    try {
      const kq = await actionGuiYeuCauSua(await layTokenNhanVien(), phieu.id, kt.noiDung);
      if (!kq.ok) {
        setLoi(kq.loi);
        return;
      }
      setDs((cu) => [kq.data.yeuCau, ...cu]);
      setNoiDung("");
      setMoForm(false);
    } finally {
      setDangGui(false);
    }
  }

  return (
    <section
      aria-label="Yêu cầu sửa sau ca"
      className="rounded-[20px] border border-vien bg-trang p-4 flex flex-col gap-3"
      data-testid="khoi-yeu-cau-sua"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 text-[15px] font-semibold">Yêu cầu sửa sau ca</h3>
        {duocGui && !moForm && (
          <button
            type="button"
            onClick={() => {
              setLoi(null);
              setMoForm(true);
            }}
            className="min-h-[44px] px-4 rounded-full bg-trang border border-vien text-den text-[14px] font-semibold cursor-pointer hover:bg-kem"
          >
            Gửi yêu cầu sửa
          </button>
        )}
      </div>

      {duocGui && moForm && (
        <div className="flex flex-col gap-2">
          <label htmlFor={`ycs-nd-${phieu.id}`} className="text-[14px] font-medium">
            Nội dung cần sửa ({noiDung.length}/{NOI_DUNG_YEU_CAU_MAX})
          </label>
          <textarea
            id={`ycs-nd-${phieu.id}`}
            rows={4}
            maxLength={NOI_DUNG_YEU_CAU_MAX}
            value={noiDung}
            onChange={(e) => setNoiDung(e.target.value)}
            placeholder="Ví dụ: thiếu 1 đơn chuyển khoản 480.000đ lúc 20:48"
            className="w-full rounded-[14px] border border-vien bg-trang px-3 py-2 text-[15px] outline-none focus:border-den"
          />
          {loi && (
            <p role="alert" className="m-0 text-[14px] text-loi">
              {loi}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={gui}
              disabled={dangGui || noiDung.trim().length < NOI_DUNG_YEU_CAU_MIN}
              className="min-h-[44px] px-5 rounded-full bg-den text-trang text-[14px] font-semibold cursor-pointer disabled:opacity-40"
            >
              {dangGui ? "Đang gửi…" : "Gửi"}
            </button>
            <button
              type="button"
              onClick={() => {
                setMoForm(false);
                setLoi(null);
              }}
              disabled={dangGui}
              className="min-h-[44px] px-5 rounded-full bg-trang border border-vien text-den text-[14px] font-semibold cursor-pointer"
            >
              Huỷ
            </button>
          </div>
        </div>
      )}

      {ds.length > 0 && (
        <ul className="m-0 p-0 list-none flex flex-col gap-2" data-testid="ds-yeu-cau-sua">
          {ds.map((y) => (
            <li key={y.id} className="rounded-[14px] bg-kem px-3 py-2.5 flex flex-col gap-1 text-[14px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${MAU_NHAN[y.trang_thai]}`}>
                  {NHAN_TRANG_THAI_YEU_CAU[y.trang_thai]}
                </span>
                <span className="text-[12px] text-xam">{gioNgayVN(y.gui_luc)}</span>
              </div>
              <p className="m-0 whitespace-pre-wrap break-words">{y.noi_dung}</p>
              {y.trang_thai === "tu_choi" && y.phan_hoi && (
                <p className="m-0 text-[13px] text-loi">Lời nhắn: {y.phan_hoi}</p>
              )}
              {(y.trang_thai === "da_sua" || y.trang_thai === "khong_sua_duoc") && y.ghi_chu_xu_ly && (
                <p className="m-0 text-[13px] text-xam">
                  {y.trang_thai === "da_sua" ? "Ghi chú: " : "Lý do: "}
                  {y.ghi_chu_xu_ly}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
