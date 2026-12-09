"use client";

import { useCallback, useEffect, useState } from "react";
import { layTokenNhanVien } from "@/lib/nhan-vien/auth";
import { ngayNgan } from "@/lib/ca/lich-truc";
import { TEN_CA_TRE } from "@/lib/ca/quan-ly/tinh";
import { BaoLoi, LOP_NUT_PHU, Quay } from "../lich-su/KhungCa";
import { XemPhieu } from "../lich-su/XemPhieu";
import { actionCaTre, type CaTreKq } from "./actions";

export function CaTreMan({ onKhongQuyen }: { onKhongQuyen: () => void }) {
  const [kq, setKq] = useState<CaTreKq | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [phieuMo, setPhieuMo] = useState<string | null>(null);

  const tai = useCallback(async () => {
    const r = await actionCaTre(await layTokenNhanVien());
    if (!r.ok) {
      if (r.ma === "khong_quyen") return onKhongQuyen();
      return setLoi(r.loi);
    }
    setLoi(null);
    setKq(r.data);
  }, [onKhongQuyen]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void tai();
  }, [tai]);

  if (!kq) return loi ? <BaoLoi loi={loi} /> : <Quay />;

  return (
    <div className="flex flex-col gap-3 min-w-0">
      <p className="m-0 px-1 text-[14px] text-xam">
        14 ngày ({ngayNgan(kq.tu)} – {ngayNgan(kq.den)}): mở ca sau 10:05 hoặc chưa mở, kết ca sau 21:45
        hoặc chưa kết, giao ca chờ nhận quá 30 phút, phiếu báo lệch. Không tính tài khoản thử, phiếu huỷ.
      </p>
      {phieuMo && <XemPhieu id={phieuMo} laQuanTri onDong={() => setPhieuMo(null)} />}
      {kq.muc.length === 0 ? (
        <p className="m-0 px-1 text-[15px]">Không có ca trễ trong 14 ngày.</p>
      ) : (
        <ul className="m-0 p-0 list-none flex flex-col gap-2">
          {kq.muc.map((m, i) => (
            <li
              key={`${m.ngay}-${m.loai}-${m.phieuId ?? i}`}
              data-ca-tre={m.loai}
              className="rounded-[14px] border border-vien p-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]"
            >
              <span className="font-semibold tabular-nums">{ngayNgan(m.ngay)}</span>
              <span
                className={`px-2 rounded-full text-[13px] font-semibold ${
                  m.loai === "bao_lech" || m.loai.startsWith("chua") ? "bg-loi-nen text-loi" : "bg-cat"
                }`}
              >
                {TEN_CA_TRE[m.loai]}
              </span>
              <span className="min-w-0 break-words">{m.moTa}</span>
              {m.nguoi && <span className="text-xam">{kq.ten[m.nguoi] ?? "Nhân viên"}</span>}
              {m.phieuId && (
                <button
                  type="button"
                  onClick={() => {
                    setPhieuMo(m.phieuId);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className={`${LOP_NUT_PHU} ml-auto`}
                >
                  Xem phiếu
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
