"use client";

import { Fragment, useEffect, useRef, useState, type CSSProperties, type FocusEvent, type ReactNode } from "react";

/** Số lần lặp tối đa của một bộ thẻ trong mỗi nửa băng (màn rất rộng, ít thẻ). */
const LAP_TOI_DA = 6;
/** Ngón tay hoặc chuột phải đi ngang quá chừng này (px) mới tính là kéo; ít hơn vẫn là bấm. */
const NGUONG_KEO = 6;
/** Máy cảm ứng: ấn giữ lâu hơn chừng này (ms) là giữ dòng đứng yên, nhả ra không mở thẻ. */
const GIU_LAU = 450;
/** Thả tay khi đang vuốt nhanh hơn chừng này (px/ms) thì dòng trượt thêm một đoạn rồi mới chạy lại. */
const VAN_TOC_TRUOT = 0.15;
/** Trượt chậm tới chừng này (px/ms, gần bằng tốc độ tự chạy) thì trả dòng về tự chạy. */
const VAN_TOC_DUNG = 0.05;

/**
 * Một dòng thẻ tự chạy ngang, lặp vô hạn (13/12): khu combo của trang chủ gồm 2 dòng chạy ngược chiều nhau.
 *
 * Băng (`.bang`) gồm 2 nửa giống hệt nhau; CSS kéo băng đi đúng một nửa (-50%) rồi lặp lại,
 * nên lúc quay về đầu hình vẫn y nguyên, không khựng. Chỉ animate `transform`.
 * Nửa sau và các lượt lặp thêm là bản sao (`veThe(true)`): thẻ mang `data-ban-sao`, `aria-hidden`, không nhận Tab.
 *
 * `lap`: một bộ thẻ hẹp hơn khung (màn rất rộng) thì lặp bộ thẻ nhiều lần trong mỗi nửa cho kín khung.
 * Người đặt "giảm chuyển động": CSS tắt chạy, ẩn bản sao, dòng thành hàng cuộn tay.
 *
 * Kéo tay (13/12): ấn giữ thì dòng đó đứng yên (`data-giu`, CSS tạm dừng hoạt ảnh), kéo ngang thì băng đi theo tay,
 * thả ra thì chạy tiếp từ chỗ đang đứng. Chỉ dòng đang giữ bị ảnh hưởng, dòng kia vẫn chạy.
 * Không tự vẽ lại vị trí: chỉ dời mốc thời gian (`currentTime`) của chính hoạt ảnh CSS, nên vẫn lặp liền mạch.
 * Kéo xong thì chặn cú bấm theo sau để không mở nhầm thẻ.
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
  const bangRef = useRef<HTMLDivElement>(null);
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

  // Ấn giữ và kéo dòng theo tay
  useEffect(() => {
    const khungHienTai = khungRef.current;
    const bangHienTai = bangRef.current;
    if (!khungHienTai || !bangHienTai || typeof bangHienTai.getAnimations !== "function") return;
    const khung: HTMLDivElement = khungHienTai;
    const bang: HTMLDivElement = bangHienTai;
    // Dòng thường: thời gian tăng thì băng sang trái. Dòng ngược: thời gian tăng thì băng sang phải.
    const dau = nguoc ? 1 : -1;
    let keo: {
      id: number;
      loai: string;
      lucAn: number;
      x0: number;
      t0: number;
      nuaRong: number;
      thoiLuong: number;
      dangKeo: boolean;
      xCuoi: number;
      lucCuoi: number;
      vanToc: number;
    } | null = null;
    let khungHinh = 0;
    let chanBam = false;
    let henBoChan = 0;

    /** Hoạt ảnh chạy băng; không có khi "giảm chuyển động" hoặc đang Tab trong dòng (lúc đó dòng cuộn tay). */
    const hoatHinh = () =>
      bang.getAnimations().find((a) => (a as CSSAnimation).animationName === "tc-chay") ?? null;
    const datMoc = (a: Animation, ms: number, thoiLuong: number) => {
      a.currentTime = ((ms % thoiLuong) + thoiLuong) % thoiLuong;
    };
    const tha = () => {
      delete khung.dataset.giu;
    };
    const boNghe = () => {
      window.removeEventListener("pointermove", diChuyen);
      window.removeEventListener("pointerup", nha);
      window.removeEventListener("pointercancel", huy);
    };
    const henBoChanBam = () => {
      window.clearTimeout(henBoChan);
      henBoChan = window.setTimeout(() => {
        chanBam = false;
      }, 400);
    };

    function anXuong(e: PointerEvent) {
      if (keo || !e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
      const a = hoatHinh();
      const thoiLuong = Number(a?.effect?.getComputedTiming().duration);
      const nuaRong = bang.offsetWidth / 2;
      if (!a || typeof a.currentTime !== "number" || !(thoiLuong > 0) || !(nuaRong > 0)) return;
      cancelAnimationFrame(khungHinh);
      window.clearTimeout(henBoChan);
      chanBam = false;
      khung.dataset.giu = "";
      keo = {
        id: e.pointerId,
        loai: e.pointerType,
        lucAn: e.timeStamp,
        x0: e.clientX,
        t0: a.currentTime,
        nuaRong,
        thoiLuong,
        dangKeo: false,
        xCuoi: e.clientX,
        lucCuoi: e.timeStamp,
        vanToc: 0,
      };
      window.addEventListener("pointermove", diChuyen);
      window.addEventListener("pointerup", nha);
      window.addEventListener("pointercancel", huy);
    }

    function diChuyen(e: PointerEvent) {
      if (!keo || e.pointerId !== keo.id) return;
      const a = hoatHinh();
      if (!a || typeof a.currentTime !== "number") return;
      if (!keo.dangKeo) {
        if (Math.abs(e.clientX - keo.x0) < NGUONG_KEO) return;
        // Bắt đầu kéo: lấy chỗ băng đang đứng làm mốc để không giật
        keo.dangKeo = true;
        keo.x0 = e.clientX;
        keo.t0 = a.currentTime;
        keo.xCuoi = e.clientX;
        keo.lucCuoi = e.timeStamp;
        chanBam = true;
        try {
          khung.setPointerCapture(e.pointerId);
        } catch {
          // con trỏ không còn (hoặc sự kiện giả lập trong test): vẫn nghe được ở window
        }
        return;
      }
      datMoc(a, keo.t0 + (dau * (e.clientX - keo.x0) * keo.thoiLuong) / keo.nuaRong, keo.thoiLuong);
      const dt = e.timeStamp - keo.lucCuoi;
      if (dt > 0) {
        keo.vanToc = keo.vanToc * 0.4 + ((e.clientX - keo.xCuoi) / dt) * 0.6;
        keo.xCuoi = e.clientX;
        keo.lucCuoi = e.timeStamp;
      }
    }

    /** Thả tay khi đang vuốt nhanh: trượt thêm, chậm dần, rồi trả về tự chạy. */
    function truot(vanToc: number, nuaRong: number, thoiLuong: number) {
      const a = hoatHinh();
      if (!a || typeof a.currentTime !== "number") {
        tha();
        return;
      }
      let v = vanToc;
      let moc = a.currentTime;
      let truoc = performance.now();
      const batDau = truoc;
      const buoc = (luc: number) => {
        const dt = Math.min(48, Math.max(0, luc - truoc));
        truoc = luc;
        v *= Math.exp(-dt / 325);
        if (Math.abs(v) < VAN_TOC_DUNG || luc - batDau > 1500) {
          tha();
          return;
        }
        moc += (dau * v * dt * thoiLuong) / nuaRong;
        datMoc(a, moc, thoiLuong);
        khungHinh = requestAnimationFrame(buoc);
      };
      khungHinh = requestAnimationFrame(buoc);
    }

    function nha(e: PointerEvent) {
      if (!keo || e.pointerId !== keo.id) return;
      const k = keo;
      keo = null;
      boNghe();
      if (k.dangKeo) {
        henBoChanBam();
        const conDa = e.timeStamp - k.lucCuoi < 80 && Math.abs(k.vanToc) > VAN_TOC_TRUOT;
        if (conDa) truot(Math.max(-3, Math.min(3, k.vanToc)), k.nuaRong, k.thoiLuong);
        else tha();
        return;
      }
      // Cảm ứng: ấn giữ lâu rồi nhả là để dừng dòng lại xem, không phải bấm mở thẻ
      if (k.loai !== "mouse" && e.timeStamp - k.lucAn > GIU_LAU) {
        chanBam = true;
        henBoChanBam();
      }
      tha();
    }

    function huy(e: PointerEvent) {
      if (!keo || e.pointerId !== keo.id) return;
      const dangKeo = keo.dangKeo;
      keo = null;
      boNghe();
      if (dangKeo) henBoChanBam();
      tha();
    }

    const bam = (e: MouseEvent) => {
      if (!chanBam) return;
      chanBam = false;
      e.preventDefault();
      e.stopPropagation();
    };
    // Chuột: không để trình duyệt "nhấc" link/ảnh lên kéo đi
    const khongNhac = (e: DragEvent) => e.preventDefault();

    khung.addEventListener("pointerdown", anXuong);
    khung.addEventListener("click", bam, true);
    khung.addEventListener("dragstart", khongNhac);
    return () => {
      khung.removeEventListener("pointerdown", anXuong);
      khung.removeEventListener("click", bam, true);
      khung.removeEventListener("dragstart", khongNhac);
      boNghe();
      cancelAnimationFrame(khungHinh);
      window.clearTimeout(henBoChan);
      tha();
    };
  }, [nguoc]);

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
      <div ref={bangRef} className="bang" style={{ "--so-the": soThe * lap } as CSSProperties}>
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
