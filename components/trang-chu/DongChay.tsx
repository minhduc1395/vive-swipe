"use client";

import { Fragment, useEffect, useRef, useState, type CSSProperties, type FocusEvent, type ReactNode } from "react";

/** Số lần lặp tối đa của một bộ thẻ trong mỗi nửa băng (màn rất rộng, ít thẻ). */
const LAP_TOI_DA = 6;

/**
 * Một dòng thẻ tự chạy ngang, lặp vô hạn (13/12): khu combo của trang chủ gồm 2 dòng chạy ngược chiều nhau.
 *
 * Băng (`.bang`) gồm 2 nửa giống hệt nhau; CSS kéo băng đi đúng một nửa (-50%) rồi lặp lại,
 * nên lúc quay về đầu hình vẫn y nguyên, không khựng. Chỉ animate `transform`.
 * Nửa sau và các lượt lặp thêm là bản sao (`veThe(true)`): thẻ mang `data-ban-sao`, `aria-hidden`, không nhận Tab.
 *
 * `lap`: một bộ thẻ hẹp hơn khung (màn rất rộng) thì lặp bộ thẻ nhiều lần trong mỗi nửa cho kín khung.
 * Người đặt "giảm chuyển động": CSS tắt chạy, ẩn bản sao, dòng thành hàng cuộn tay.
 */
export function DongChay({
  id,
  nhan,
  nguoc = false,
  soThe,
  veThe,
}: {
  id: string;
  nhan: string;
  /** Chạy ngược chiều (trái sang phải). */
  nguoc?: boolean;
  /** Số thẻ của một bộ; quyết định thời gian một vòng để tốc độ không đổi theo số thẻ. */
  soThe: number;
  /** Vẽ một bộ thẻ. `banSao`: thẻ lặp lại, phải mang `data-ban-sao`, `aria-hidden` và `tabIndex={-1}`. */
  veThe: (banSao: boolean) => ReactNode;
}) {
  const khungRef = useRef<HTMLDivElement>(null);
  const nuaRef = useRef<HTMLDivElement>(null);
  const [lap, setLap] = useState(1);

  useEffect(() => {
    const khung = khungRef.current;
    const nua = nuaRef.current;
    if (!khung || !nua || typeof ResizeObserver === "undefined") return;
    // Đo lại mỗi khi khung hoặc bộ thẻ đổi bề rộng (xoay máy, đổi cỡ cửa sổ, thẻ tải xong)
    const theoDoi = new ResizeObserver(() => {
      const rongMotBo = nua.offsetWidth / lap;
      if (!rongMotBo || !khung.clientWidth) return;
      setLap(Math.min(LAP_TOI_DA, Math.max(1, Math.ceil(khung.clientWidth / rongMotBo))));
    });
    theoDoi.observe(khung);
    theoDoi.observe(nua);
    return () => theoDoi.disconnect();
  }, [lap]);

  // Tab vào một thẻ khuất: CSS dừng băng và cho khung cuộn tới thẻ đó. Rời khỏi dòng thì trả khung về đầu để băng chạy tiếp.
  const veDau = (e: FocusEvent<HTMLDivElement>) => {
    const khung = e.currentTarget;
    if (e.relatedTarget instanceof Node && khung.contains(e.relatedTarget)) return;
    if (khung.scrollLeft === 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    khung.scrollLeft = 0;
  };

  const luot = Array.from({ length: lap }, (_, i) => i);

  return (
    <div
      ref={khungRef}
      id={id}
      className={nguoc ? "dong-chay nguoc" : "dong-chay"}
      role="group"
      aria-label={nhan}
      onBlur={veDau}
    >
      <div className="bang" style={{ "--so-the": soThe * lap } as CSSProperties}>
        <div ref={nuaRef} className="nua">
          {luot.map((i) => (
            <Fragment key={i}>{veThe(i > 0)}</Fragment>
          ))}
        </div>
        <div className="nua ban-sao" aria-hidden="true">
          {luot.map((i) => (
            <Fragment key={i}>{veThe(true)}</Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}
