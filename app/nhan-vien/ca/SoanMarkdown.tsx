"use client";

import { useRef, useState } from "react";
import { DS_MAU_CHU, MAU_CHU, type MauChu } from "@/lib/ca/thong-bao-so-tay";
import {
  bocChon,
  doiDauDong,
  lui,
  suaTungDong,
  type KetQuaSua,
} from "@/lib/ca/soan-markdown";
import { MarkdownAnToan } from "./MarkdownAnToan";

/**
 * Ô soạn nội dung thông báo cho quản trị: thanh công cụ (đậm, nghiêng, gạch chân, màu,
 * lùi vào, danh sách...) chèn ký hiệu Markdown quanh chữ đang chọn, kèm xem trước ngay bên dưới.
 * Nội dung lưu vẫn là Markdown thuần nên agent đăng bằng SQL vẫn dùng chung một cú pháp.
 */

const NUT =
  "min-w-[40px] min-h-[40px] px-2 rounded-[10px] border border-vien bg-trang text-den text-[14px] cursor-pointer hover:bg-kem";

export function SoanMarkdown({
  id,
  giaTri,
  onDoi,
  moTaId,
}: {
  id: string;
  giaTri: string;
  onDoi: (v: string) => void;
  moTaId?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [moMau, setMoMau] = useState(false);

  const ap = (kq: KetQuaSua) => {
    onDoi(kq.giaTri);
    requestAnimationFrame(() => {
      const o = ref.current;
      if (!o) return;
      o.focus();
      o.setSelectionRange(kq.chonTu, kq.chonDen);
    });
  };

  const chon = () => {
    const o = ref.current;
    return { tu: o?.selectionStart ?? giaTri.length, den: o?.selectionEnd ?? giaTri.length };
  };

  const boc = (truoc: string, sau = truoc, chuMau?: string) => {
    const { tu, den } = chon();
    ap(bocChon(giaTri, tu, den, truoc, sau, chuMau));
  };

  const dauDong = (dau: string) => {
    const { tu, den } = chon();
    ap(suaTungDong(giaTri, tu, den, (d, i) => doiDauDong(d, dau, i)));
  };

  const luiVao = (vao: boolean) => {
    const { tu, den } = chon();
    ap(suaTungDong(giaTri, tu, den, (d) => lui(d, vao)));
  };

  const toMau = (mau: MauChu) => {
    setMoMau(false);
    boc("[", `]{${mau}}`);
  };

  const phim = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === "b") boc("**");
    else if (k === "i") boc("*");
    else if (k === "u") boc("++");
    else return;
    e.preventDefault();
  };

  return (
    <div className="flex flex-col gap-2">
      <div
        role="toolbar"
        aria-label="Định dạng nội dung"
        aria-controls={id}
        className="flex flex-wrap items-center gap-1.5"
      >
        <button type="button" className={`${NUT} font-bold`} onClick={() => boc("**")} title="In đậm (Ctrl+B)" aria-label="In đậm">
          B
        </button>
        <button type="button" className={`${NUT} italic`} onClick={() => boc("*")} title="In nghiêng (Ctrl+I)" aria-label="In nghiêng">
          I
        </button>
        <button type="button" className={`${NUT} underline`} onClick={() => boc("++")} title="Gạch chân (Ctrl+U)" aria-label="Gạch chân">
          U
        </button>
        <button type="button" className={`${NUT} line-through`} onClick={() => boc("~~")} title="Gạch ngang" aria-label="Gạch ngang">
          S
        </button>
        <div className="relative">
          <button
            type="button"
            className={NUT}
            onClick={() => setMoMau((v) => !v)}
            aria-expanded={moMau}
            aria-haspopup="true"
            aria-label="Màu chữ"
            title="Màu chữ"
          >
            <span className="font-bold" style={{ color: MAU_CHU.do.hex }}>
              A
            </span>
            <span aria-hidden="true"> ▾</span>
          </button>
          {moMau && (
            <div className="absolute z-20 left-0 top-full mt-1 rounded-[12px] border border-vien bg-trang p-2 shadow-lg flex flex-col gap-1 min-w-[140px]">
              {DS_MAU_CHU.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => toMau(m)}
                  className="min-h-[36px] px-2 rounded-[8px] text-left text-[14px] font-semibold cursor-pointer hover:bg-kem"
                  style={{ color: MAU_CHU[m].hex }}
                >
                  {MAU_CHU[m].ten}
                </button>
              ))}
            </div>
          )}
        </div>
        <span aria-hidden="true" className="w-px h-6 bg-vien mx-0.5" />
        <button type="button" className={NUT} onClick={() => dauDong("## ")} title="Tiêu đề mục" aria-label="Tiêu đề mục">
          H
        </button>
        <button type="button" className={NUT} onClick={() => dauDong("- ")} title="Danh sách chấm" aria-label="Danh sách chấm">
          •
        </button>
        <button type="button" className={NUT} onClick={() => dauDong("1. ")} title="Danh sách đánh số" aria-label="Danh sách đánh số">
          1.
        </button>
        <button type="button" className={NUT} onClick={() => dauDong("> ")} title="Khung lưu ý" aria-label="Khung lưu ý">
          ❝
        </button>
        <button type="button" className={NUT} onClick={() => luiVao(false)} title="Lùi ra" aria-label="Lùi ra">
          ⇤
        </button>
        <button type="button" className={NUT} onClick={() => luiVao(true)} title="Lùi vào" aria-label="Lùi vào">
          ⇥
        </button>
        <button
          type="button"
          className={NUT}
          onClick={() => boc("[", "](https://)", "chữ liên kết")}
          title="Liên kết"
          aria-label="Liên kết"
        >
          🔗
        </button>
      </div>
      <textarea
        id={id}
        ref={ref}
        aria-describedby={moTaId}
        rows={8}
        value={giaTri}
        onChange={(e) => onDoi(e.target.value)}
        onKeyDown={phim}
        className="rounded-[12px] border border-vien bg-trang p-3 text-[15px] font-mono leading-relaxed"
      />
      <div className="flex flex-col gap-1">
        <span className="text-[12px] font-semibold text-xam">Xem trước</span>
        <div
          data-testid="xem-truoc-thong-bao"
          className="rounded-[12px] border border-dashed border-vien bg-trang p-3 min-h-[60px]"
        >
          {giaTri.trim() ? (
            <MarkdownAnToan noiDung={giaTri} />
          ) : (
            <span className="text-[13px] text-xam">Nội dung sẽ hiện ở đây như nhân viên thấy.</span>
          )}
        </div>
      </div>
    </div>
  );
}
