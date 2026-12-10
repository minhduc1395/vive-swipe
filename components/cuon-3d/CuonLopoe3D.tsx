"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { BotNuoc, CauHinhLopoe3D, KhoiChu3D } from "@/lib/thu-nghiem/lopoe-3d";
import { lopNut } from "@/components/ui/Nut";
import { hienToast } from "@/components/ui/Toast";

type Nut3D = { chu: string; den: string | null };
/** Cách vẽ nút: trang chủ truyền NutTrangChu để giữ đúng kiểu nút landing; mặc định dùng nút chung (W040). */
export type VeNut3D = (n: Nut3D, thuTu: number) => ReactNode;

function NutMacDinh({ n, i }: { n: Nut3D; i: number }) {
  const t = useTranslations("trang-chu.chung");
  const lop = i === 0 ? lopNut("chinh", "vua") : lopNut("chu", "vua");
  return n.den ? (
    <Link href={n.den} prefetch={false} className={lop}>{n.chu}</Link>
  ) : (
    <button type="button" data-sap-co="true" onClick={() => hienToast(t("sapRaMat"))} className={lop}>{n.chu}</button>
  );
}
const veNutMacDinh: VeNut3D = (n, i) => <NutMacDinh key={n.chu} n={n} i={i} />;
import type { Canh, LoaiHat } from "./canh";
import { buocBam, buocGiaiMa, CHAI_KHUNG, CHAI_KHUNG_GLB, chaiDienThoai, chonKhungTaiTiep, duongBay, hienHoatChatAmp, khungTuP, MOC_CANH_AMP, pCanh, pTuCanh, pTuKhung, tienTrinhBot, type Diem, type TrangThaiPhat } from "./phat-khung";
import { chuTaiKhung, huongVuot, khungMoc, lichDoan, mocTheoCuon, viTriMoc, type LichDoan } from "./phat-doan";
import { chayVideo, type NhanVideo } from "./phat-video";

const kep = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const muot = (t: number) => t * t * (3 - 2 * t);
const seg = (p: number, a: number, b: number) => muot(kep((p - a) / (b - a)));
const LECH: Record<KhoiChu3D["tu"], [number, number]> = { phai: [40, 0], trai: [-40, 0], tren: [0, -30], duoi: [0, 40] };

/** "*chữ*" → chữ nghiêng Playfair */
function chuNghieng(s: string): ReactNode {
  return s.split(/(\*[^*]+\*)/g).map((m, i) =>
    m.startsWith("*") && m.endsWith("*") ? <em key={i} className="font-serif italic font-medium text-xam">{m.slice(1, -1)}</em> : <Fragment key={i}>{m}</Fragment>
  );
}

/** Tiêu đề lớn: "|" xuống dòng có chủ đích, dòng 2 tô xanh và lùi vào. Mỗi chữ là 1 span để hiện lần lượt. */
function TuKhoa({ k }: { k: KhoiChu3D }) {
  if (!k.tu_khoa) return null;
  const dong = k.tu_khoa.split("|");
  const lop = k.co === "lon" ? "text-[64px] md:text-[clamp(76px,8vw,132px)] leading-[0.9] tracking-[-0.05em]" : "text-[36px] md:text-[clamp(44px,5.2vw,84px)] leading-none tracking-[-0.035em]";
  return (
    <h3 className={`m-0 mt-2 mb-2.5 font-bold ${lop} ${k.vi_tri === "duoi-giua" ? "md:whitespace-nowrap" : ""}`}>
      {dong.length > 1
        ? dong.map((d, j) => (
            <span key={j} className="block whitespace-nowrap">
              {d.trim().split(" ").map((t, i) => (
                <Fragment key={i}>{i ? " " : ""}<span data-tu className={`inline-block ${j ? "text-xanh-lopoe" : ""}`}>{t}</span></Fragment>
              ))}
            </span>
          ))
        : k.tu_khoa.split(" ").map((t, i) => {
            const xanh = (k.nhan_tu !== undefined && i >= k.nhan_tu) || (k.nhan_dau !== undefined && i < k.nhan_dau);
            return <Fragment key={i}>{i ? " " : ""}<span data-tu className={`inline-block ${xanh ? "text-xanh-lopoe" : ""}`}>{t}</span></Fragment>;
          })}
    </h3>
  );
}

const VI_TRI: Record<KhoiChu3D["vi_tri"], string> = {
  phai: "md:left-[57vw] md:top-1/2 md:w-[min(34vw,460px)] md:-translate-y-1/2",
  trai: "md:left-[max(7vw,32px)] md:top-1/2 md:w-[min(34vw,460px)] md:-translate-y-1/2",
  "tren-trai": "md:left-[max(6vw,28px)] md:top-[13vh] md:w-[min(30vw,400px)]",
  cot: "md:left-[46vw] md:top-[8vh] md:w-[min(40vw,520px)]",
  "duoi-giua": "md:left-1/2 md:bottom-[6vh] md:w-[min(84vw,980px)] md:-translate-x-1/2 md:text-center",
  "trai-duoi": "md:left-[max(7vw,32px)] md:bottom-[12vh] md:w-[min(34vw,460px)]",
  "tren-giua": "max-md:!top-[8vh] max-md:!bottom-auto max-md:text-center md:left-1/2 md:top-[8vh] md:w-[min(84vw,980px)] md:-translate-x-1/2 md:text-center",
};

/**
 * BOD 07/12 ("cách hiển thị thành phần ampoule đang hơi kì và xấu"): 1 dòng của danh sách hoạt chất ampoule.
 * Danh sách đứng cố định cạnh chai (không bay từ chai ra, không đường kẻ, không thẻ chồng nhau); từng dòng hiện lần lượt
 * tại chỗ theo cuộn (mờ dần + trượt lên nhẹ, biểu tượng nở ra). Biểu tượng là bộ ảnh bọt nước DES dựng cho đúng 4 hoạt chất.
 */
function HoatChatAmp({ ten, loi, anh }: { ten: string; loi: string; anh?: string }) {
  return (
    <li data-nhan className="flex items-center gap-3 md:gap-[clamp(14px,1.4vw,22px)] py-2 md:py-[clamp(7px,1.5vh,15px)] opacity-0 will-change-transform border-t border-den/10 first:border-t-0">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {anh && <img data-bieu-tuong src={anh} alt="" width={512} height={512} loading="lazy" decoding="async" className="block shrink-0 w-11 h-11 md:w-[clamp(52px,8.6vh,82px)] md:h-[clamp(52px,8.6vh,82px)] object-contain will-change-transform" />}
      <span className="block min-w-0">
        <b className="block text-[14.5px] md:text-[clamp(18px,2.55vh,23px)] font-bold leading-[1.18] tracking-[-0.01em] text-den">{ten}</b>
        <span className="block mt-0.5 text-[12px] md:text-[clamp(13px,1.8vh,16px)] font-medium leading-snug text-den/70">{loi}</span>
      </span>
    </li>
  );
}

/** W072: đoạn 4 hoạt chất kiểu bọt nước: chữ + 2 nút cột trái, cùng mép trái (máy tính và điện thoại). */
const VI_TRI_BOT_NUOC = "left-[6vw] max-md:right-[6vw] top-[calc(max(8svh,60px)+env(safe-area-inset-top))] md:top-[max(11vh,84px)] md:w-[min(31vw,460px)]";

function KhoiChu({ k, veNut, botNuoc = false, nutThem = [] }: { k: KhoiChu3D; veNut: VeNut3D; botNuoc?: boolean; nutThem?: Nut3D[] }) {
  const giua = !botNuoc && (k.vi_tri === "duoi-giua" || k.vi_tri === "tren-giua");
  const nut = botNuoc ? nutThem : k.nut;
  return (
    <div data-khoi={k.id} className={`absolute opacity-0 invisible ${botNuoc ? VI_TRI_BOT_NUOC : `max-md:left-5 max-md:right-5 max-md:bottom-[calc(4vh+72px)] ${VI_TRI[k.vi_tri]}`}`}>
      {k.huy_hieu && (
        // eslint-disable-next-line @next/next/no-img-element
        <img data-con src={k.huy_hieu.anh} alt={k.huy_hieu.mo_ta} width={211} height={212} loading="lazy" decoding="async" className={`block w-[88px] h-auto mb-3 drop-shadow-[0_10px_24px_rgba(60,90,130,0.22)] ${giua ? "md:mx-auto" : ""} ${k.vi_tri === "duoi-giua" ? "md:absolute md:mb-0 md:w-[150px] md:left-[calc(max(16px,50vw-min(48vh,40vw)-175px)-50vw+min(42vw,490px))] md:bottom-[calc(100%+14vh)]" : "md:w-[124px]"}`} />
      )}
      {k.ten_nho && <p data-con className="m-0 text-[12px] font-semibold tracking-[0.1em] uppercase text-xam">{k.ten_nho}</p>}
      {k.lon_nghieng && <p data-con className="m-0 mt-2.5 font-serif italic font-medium text-[56px] md:text-[clamp(64px,8vw,120px)] leading-[0.95] tracking-[-0.02em]">{k.lon_nghieng}</p>}
      <TuKhoa k={k} />
      {k.cau && <p data-con className={`m-0 font-medium tracking-[-0.01em] leading-[1.25] ${k.cau_lon ? "text-[24px] md:text-[clamp(28px,3vw,44px)]" : "text-[18px] md:text-[clamp(20px,2vw,28px)]"}`}>{chuNghieng(k.cau)}</p>}
      {k.chips.length > 0 && (
        <p className={`m-0 mt-4 md:mt-5 flex flex-wrap gap-2 ${giua ? "justify-center" : ""}`}>
          {k.chips.map((c) => (
            <span data-con key={c} className="text-[13px] font-medium px-3.5 py-1.5 rounded-full bg-trang/60 backdrop-blur-md shadow-[inset_0_0_0_1px_rgba(43,43,42,0.08)]">{c}</span>
          ))}
        </p>
      )}
      {nut.length > 0 && (
        <div data-con data-nut-khoi className={`mt-5 flex flex-wrap items-center gap-3.5 pointer-events-auto ${giua ? "justify-center" : ""}`}>
          {nut.map((n, i) => veNut(n, i))}
        </div>
      )}
    </div>
  );
}

function NhanThanhPhan({ ten, loi, giua }: { ten: string; loi: string; giua: boolean }) {
  return (
    <div data-nhan className={`absolute left-0 top-0 opacity-0 whitespace-nowrap will-change-transform rounded-2xl bg-trang/75 backdrop-blur-md shadow-[0_6px_20px_rgba(43,43,42,0.08)] px-3 py-1.5 md:px-4 md:py-2.5 ${giua ? "text-center" : ""}`}>
      <b className="block text-[15px] md:text-[21px] font-bold tracking-[-0.01em] leading-tight text-den">{ten}</b>
      <span className="block text-[12px] md:text-[15px] font-medium text-den/75 mt-0.5">{loi}</span>
    </div>
  );
}

/** Ảnh bọt của 1 hoạt chất: ảnh DES (bot_nuoc.anh), thiếu thì ảnh thành phần cũ. */
const anhBot = (cfg: CauHinhLopoe3D, bn: BotNuoc, loai: string) =>
  bn.anh[loai as keyof BotNuoc["anh"]] ?? cfg.anh_thanh_phan[loai as keyof CauHinhLopoe3D["anh_thanh_phan"]];

function ChuBot({ ten, loi }: { ten: string; loi: string }) {
  return (
    <span data-bot-chu className="block mt-1.5 md:mt-0 max-w-full md:max-w-[min(17vw,240px)]">
      <b className="block text-[13px] md:text-[clamp(16px,1.45vw,21px)] font-bold tracking-[-0.01em] leading-tight text-den">{ten}</b>
      <span className="block text-[12px] md:text-[clamp(13px,1.05vw,15px)] font-medium leading-tight md:leading-snug text-den/75 mt-0.5">{loi}</span>
    </span>
  );
}

/**
 * W072: 4 bọt nước (ảnh + tên + công dụng) cho đoạn 4 hoạt chất, là HTML trên canvas / chuỗi ảnh khung.
 * Máy tính: vòng cung bên phải chai; điện thoại: lưới 2×2 dưới chai. Bọt đứng yên đúng chỗ, độ mờ theo cuộn (capNhatChu).
 */
function LopBotNuoc({ cfg, bn }: { cfg: CauHinhLopoe3D; bn: BotNuoc }) {
  const m = bn.may_tinh, d = bn.dien_thoai;
  const R = `min(${m.ban_kinh[0]}vw, ${m.ban_kinh[1]}vh)`;
  const caoHang = `((100% - ${d.tren}% - ${d.duoi}px) / 2)`;
  const goc: CSSProperties = { ["--bn-s" as string]: `min(${m.co[0]}vw, ${m.co[1]}vh)`, ["--bn-sd" as string]: `min(${d.co[0]}vw, ${d.co[1]}vh)` };
  return (
    <div data-bot-nuoc className="absolute inset-0" style={goc}>
      {cfg.thanh_phan.ampoule.map((t, i) => {
        const g = (m.goc[i] * Math.PI) / 180;
        const vt: CSSProperties = {
          ["--bn-x" as string]: `calc(${m.tam[0]}% + ${Math.cos(g).toFixed(4)} * ${R} - var(--bn-s) / 2)`,
          ["--bn-y" as string]: `calc(${m.tam[1]}% + ${Math.sin(g).toFixed(4)} * ${R} - var(--bn-s) / 2)`,
          ["--bn-xd" as string]: `${6 + (i % 2) * 44}%`,
          ["--bn-yd" as string]: `calc(${d.tren}% + ${Math.floor(i / 2)} * ${caoHang})`,
          ["--bn-hd" as string]: `calc${caoHang}`,
        };
        const anh = anhBot(cfg, bn, t.loai);
        return (
          <div key={t.loai + i} data-bot={t.loai} style={vt}
            className="absolute opacity-0 invisible left-[var(--bn-xd)] top-[var(--bn-yd)] w-[44%] h-[var(--bn-hd)] flex flex-col items-center justify-start text-center md:left-[var(--bn-x)] md:top-[var(--bn-y)] md:w-auto md:h-auto md:flex-row md:justify-start md:text-left md:gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {anh && <img data-bot-anh src={anh} alt="" width={512} height={512} loading="lazy" decoding="async" className="block shrink-0 w-[var(--bn-sd)] h-auto md:w-[var(--bn-s)]" />}
            <ChuBot ten={t.ten} loi={t.loi} />
          </div>
        );
      })}
    </div>
  );
}

/** Bản dự phòng: không có WebGL hoặc người dùng giảm chuyển động → ảnh tĩnh + chữ, không dính đoạn dài. */
function BanTinh({ cfg, id, botNuoc, veNut }: { cfg: CauHinhLopoe3D; id?: string; botNuoc: BotNuoc | null; veNut: VeNut3D }) {
  const anh: Record<string, string> = { srm: cfg.tai_san.sua_rua_mat, amp: cfg.tai_san.ampoule_than, kem: cfg.tai_san.kem_duong };
  return (
    <section id={id} aria-label="LOPOE Better Balance" className="bg-lopoe-nen px-5 md:px-16 py-16 flex flex-col gap-16">
      {cfg.khoi.map((k) => {
        const sp = k.id.startsWith("srm") ? "srm" : k.id.startsWith("amp") ? "amp" : "kem";
        if (botNuoc && k.id === "amp-thanh-phan") {
          // W072, giảm chuyển động: chữ + 2 nút căn trái, 4 bọt hiện sẵn (không mờ dần, không bay)
          const nut = cfg.khoi.find((x) => x.id === "ket")?.nut ?? [];
          return (
            <div key={k.id} data-khoi={k.id} className="max-w-[980px] mx-auto w-full">
              <div className="grid md:grid-cols-[200px_1fr] gap-6 items-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={anh[sp]} alt="" className="h-[220px] w-auto object-contain mx-auto" />
                <div>
                  {k.ten_nho && <p className="m-0 text-[12px] font-semibold tracking-[0.1em] uppercase text-xam">{k.ten_nho}</p>}
                  {k.tu_khoa && <h3 className="m-0 mt-2 text-[40px] font-bold tracking-[-0.03em] leading-none">{k.tu_khoa.replace("|", " ")}</h3>}
                  {k.cau && <p className="m-0 mt-2 text-[20px] font-medium">{chuNghieng(k.cau)}</p>}
                  {nut.length > 0 && <div data-nut-khoi className="mt-5 flex flex-wrap items-center gap-3.5">{nut.map((n, i) => veNut(n, i))}</div>}
                </div>
              </div>
              <div data-bot-nuoc className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-6">
                {cfg.thanh_phan.ampoule.map((t, i) => {
                  const a = anhBot(cfg, botNuoc, t.loai);
                  return (
                    <div key={t.loai + i} data-bot={t.loai} className="flex flex-col items-center text-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {a && <img data-bot-anh src={a} alt="" width={512} height={512} loading="lazy" decoding="async" className="block w-[min(36vw,160px)] h-auto" />}
                      <ChuBot ten={t.ten} loi={t.loi} />
                    </div>
                  );
                })}
              </div>
            </div>
          );
        }
        return (
          <div key={k.id} className="grid md:grid-cols-[200px_1fr] gap-6 items-center max-w-[980px] mx-auto w-full">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={anh[sp]} alt="" className="h-[220px] w-auto object-contain mx-auto" />
            <div>
              {k.huy_hieu && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={k.huy_hieu.anh} alt={k.huy_hieu.mo_ta} width={211} height={212} loading="lazy" className="block w-[96px] h-auto mb-3" />
              )}
              {k.ten_nho && <p className="m-0 text-[12px] font-semibold tracking-[0.1em] uppercase text-xam">{k.ten_nho}</p>}
              {k.lon_nghieng && <p className="m-0 font-serif italic text-[56px] leading-none">{k.lon_nghieng}</p>}
              {k.tu_khoa && <h3 className="m-0 mt-2 text-[40px] font-bold tracking-[-0.03em] leading-none">{k.tu_khoa.replace("|", " ")}</h3>}
              {k.cau && <p className="m-0 mt-2 text-[20px] font-medium">{chuNghieng(k.cau)}</p>}
              {k.chips.length > 0 && <p className="m-0 mt-3 flex flex-wrap gap-2">{k.chips.map((c) => <span key={c} className="text-[13px] px-3 py-1 rounded-full bg-trang">{c}</span>)}</p>}
            </div>
          </div>
        );
      })}
    </section>
  );
}

export function CuonLopoe3D({ cfg, id, veNut = veNutMacDinh }: { cfg: CauHinhLopoe3D; id?: string; veNut?: VeNut3D }) {
  const tTienTrinh = useTranslations("trang-chu.lopoe.tienTrinh");
  const doan = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const lop = useRef<HTMLDivElement>(null);
  const [cheDo, setCheDo] = useState<"cho" | "3d" | "khung" | "video" | "tinh">("cho");
  // BOD 06/12: điện thoại phát video ngắn theo điểm nghỉ (phat-video.ts): ảnh tĩnh nền + ảnh phủ (chuyển mờ) + 2 thẻ video (tới, lui)
  const anhNen = useRef<HTMLImageElement>(null), anhPhu = useRef<HTMLImageElement>(null);
  const videoToi = useRef<HTMLVideoElement>(null), videoLui = useRef<HTMLVideoElement>(null);
  const [daTai, setDaTai] = useState(false);
  // W072: bố cục bọt nước cho đoạn 4 hoạt chất: bật bằng yaml (bot_nuoc.bat) hoặc ?bot-nuoc=1 (xem trước, đọc phía client)
  const [botNuoc, setBotNuoc] = useState(!!cfg.bot_nuoc?.bat);
  const bn = botNuoc && cfg.bot_nuoc ? cfg.bot_nuoc : null;
  // W073: chai ampoule 3D GLB (cảnh three.js, máy tính): bật bằng yaml (glb.bat) hoặc ?glb=1 (xem trước, đọc phía client)
  const [glb, setGlb] = useState(!!cfg.glb?.bat);
  // #175: thân ampoule là chuỗi ảnh xoay dựng sẵn (cảnh three.js, máy tính): bật bằng yaml (xoay_anh.bat) hoặc ?xoay=1 (đọc phía client)
  const [xoay, setXoay] = useState(!!cfg.xoay_anh?.bat);
  // W083: chuỗi dày 141 ảnh (−35°..+35° bước 0,5°): bật bằng yaml (xoay_muot.bat), tắt bằng ?xoay=0 hoặc ?xoay-muot=0
  const [xoayMuot, setXoayMuot] = useState(!!cfg.xoay_muot?.bat);
  // Bộ ảnh rút nắp v6b (chờ BOD duyệt): bật bằng yaml (xoay_anh.nhac.bat) hoặc ?nhac=1
  const [rutNap, setRutNap] = useState(!!cfg.xoay_anh?.nhac?.bat);
  // BOD 06/12: bỏ hiệu ứng nhấc nắp + nhỏ giọt, chai ampoule chỉ xoay. Kịch bản cũ còn sau công tắc yaml nho_giot.bat hoặc ?nho-giot=1 (và khi bật GLB)
  const [nhoGiot, setNhoGiot] = useState(!!cfg.nho_giot?.bat);
  // BOD 06/12: điện thoại phát chuỗi khung theo đoạn (mỗi lần vuốt 1 đoạn, chạy theo thời gian): yaml khung_dien_thoai.doan.bat, ?doan=0 tắt, ?doan=1 bật
  const [phatDoan, setPhatDoan] = useState(!!cfg.khung_dien_thoai?.doan?.bat);
  // W073 phần B: ?fps=1 hiện số khung/giây ở góc (đo hiệu năng); chữ ghi bằng textContent, không phải chữ cho khách
  const oFps = useRef<HTMLDivElement>(null);
  const [hienFps, setHienFps] = useState(false);

  useEffect(() => {
    const giam = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let coWebGL = false;
    try { coWebGL = !!document.createElement("canvas").getContext("webgl2"); } catch { coWebGL = false; }
    // ?ba-chieu=1: ép chạy three.js trên điện thoại (chỉ dùng khi chụp lại chuỗi ảnh khung)
    const thamSo = new URLSearchParams(location.search);
    const epBaChieu = thamSo.has("ba-chieu");
    const dungKhung = !!cfg.khung_dien_thoai && innerWidth < 768 && !epBaChieu;
    // Video điện thoại: yaml video_dien_thoai.bat, ?video=0 tắt (về chuỗi ảnh khung), ?video=1 bật. Không dùng khi đang xem thử bọt nước / GLB.
    const vd = cfg.video_dien_thoai;
    const dungVideo = !!vd && innerWidth < 768 && !epBaChieu && !cfg.bot_nuoc?.bat && !cfg.glb?.bat && !thamSo.has("bot-nuoc") && !thamSo.has("glb") && thamSo.get("doan") !== "1"
      && (thamSo.get("video") === "0" ? false : vd.bat || thamSo.get("video") === "1");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCheDo(giam ? "tinh" : dungVideo ? "video" : dungKhung ? "khung" : coWebGL ? "3d" : "tinh");
    if (cfg.bot_nuoc && (cfg.bot_nuoc.bat || thamSo.get("bot-nuoc") === "1")) setBotNuoc(true);
    if (cfg.glb && (cfg.glb.bat || thamSo.get("glb") === "1")) setGlb(true);
    // #180: mặc định bật trong yaml; ?xoay=0 tắt để so với bản cũ
    if (cfg.xoay_anh) setXoay(thamSo.get("xoay") === "0" ? false : cfg.xoay_anh.bat || thamSo.get("xoay") === "1");
    if (cfg.xoay_muot) setXoayMuot(thamSo.get("xoay") === "0" || thamSo.get("xoay-muot") === "0" ? false : cfg.xoay_muot.bat || thamSo.get("xoay-muot") === "1");
    if (cfg.xoay_anh?.nhac) setRutNap(thamSo.get("nhac") === "0" ? false : cfg.xoay_anh.nhac.bat || thamSo.get("nhac") === "1");
    setNhoGiot(thamSo.get("nho-giot") === "0" ? false : !!cfg.nho_giot?.bat || thamSo.get("nho-giot") === "1");
    if (cfg.khung_dien_thoai?.doan) setPhatDoan(thamSo.get("doan") === "0" ? false : cfg.khung_dien_thoai.doan.bat || thamSo.get("doan") === "1");
    if (thamSo.has("fps")) setHienFps(true);
  }, [cfg.khung_dien_thoai, cfg.video_dien_thoai, cfg.bot_nuoc, cfg.glb, cfg.xoay_anh, cfg.xoay_muot, cfg.nho_giot]);

  // W073 phần B: đếm khung trình duyệt thật vẽ (rAF), số trung bình mỗi 0,5 giây + khung lâu nhất; ghi window.__lopoeFps cho e2e
  useEffect(() => {
    if (!hienFps) return;
    let raf = 0, truoc = 0, dem = 0, moc = 0, lauNhat = 0;
    const lich: number[] = [];
    (window as unknown as { __lopoeFps?: number[] }).__lopoeFps = lich;
    const buoc = (t: number) => {
      if (truoc) { const d = t - truoc; lich.push(d); dem++; lauNhat = Math.max(lauNhat, d); }
      else moc = t;
      truoc = t;
      if (t - moc >= 500 && oFps.current) {
        oFps.current.textContent = `${((dem * 1000) / (t - moc)).toFixed(0)} fps · max ${lauNhat.toFixed(0)} ms`;
        dem = 0; moc = t; lauNhat = 0;
      }
      raf = requestAnimationFrame(buoc);
    };
    raf = requestAnimationFrame(buoc);
    return () => cancelAnimationFrame(raf);
  }, [hienFps]);

  useEffect(() => {
    if ((cheDo !== "3d" && cheDo !== "khung" && cheDo !== "video") || !canvas.current || !doan.current || !lop.current) return;
    let canh: Canh | null = null;
    // W073 phần B: bật GLB và yaml có chuỗi khung GLB (glb.khung_dien_thoai) thì điện thoại dùng chuỗi đó; tắt thì chuỗi cũ
    const khungGlb = glb && !!cfg.glb?.khung_dien_thoai;
    const kd = cheDo === "khung" ? (khungGlb ? cfg.glb!.khung_dien_thoai! : cfg.khung_dien_thoai!) : null;
    const CK = khungGlb ? CHAI_KHUNG_GLB : CHAI_KHUNG; // chai trong khung đứng của đoạn bọt nước (đo theo từng chuỗi)
    // Ảnh nén (blob) giữ hết (~3 MB); ảnh đã giải mã (ImageBitmap) chỉ giữ một cửa sổ quanh vị trí cuộn:
    // trình duyệt tự bỏ ảnh đã giải mã của <img> nên vẽ lại phải giải mã lại (~30ms/khung trên máy chậm) → giật.
    const blobKhung: (Blob | null)[] = kd ? new Array(kd.so).fill(null) : [];
    const anhKhung: (ImageBitmap | null)[] = kd ? new Array(kd.so).fill(null) : [];
    const dangGiai = new Set<number>();
    const dangTaiBlob = new Set<number>();
    const daGiai = new Set<number>();
    let tamCuaSo = 0, huongCuon = 1, canCapNhatCuaSo = false, iDaVe = -1;
    let scrollYCu = -1, dichCu = -1, pChuCu = -1, pcChuCu = -1;
    let nhanKhung: ({ srm: (number[] | 0)[]; amp: (number[] | 0)[] })[] = [];
    let pKhung: number[] = []; // tiến trình p của từng khung (khung dày ở đoạn hình đổi nhiều, thưa ở đoạn đứng yên)
    let ctx2d: CanvasRenderingContext2D | null = null, khoaVe = -1;
    let raf = 0, hien = false, huy = false, p = 0, pc = 0, truoc = performance.now(), dangTai = false, vanTocP = 0;
    const MUOT_GIAY = 0.34; // thời gian làm mượt của máy tính (giây)
    let phat: TrangThaiPhat | null = null; // null = nhảy thẳng tới đích ở lần vẽ tới
    const elDoan = doan.current, elLop = lop.current, elCanvas = canvas.current;
    const chupKhung = new URLSearchParams(location.search).has("ba-chieu"); // ?ba-chieu=1: chế độ chụp lại chuỗi ảnh khung
    // W073 phần B: ?chup=1 (kèm ?ba-chieu=1): cảnh vẽ đủ tỉ lệ điểm ảnh của máy (390×844 @2x → 780×1688) để chụp chuỗi khung
    const chupDuDiem = chupKhung && new URLSearchParams(location.search).has("chup");
    // W072: mốc yaml của đoạn 4 hoạt chất đã nới; cảnh 3D và ảnh khung vẫn theo mốc gốc → đổi p sang pc (tiến trình cảnh).
    // Bọt nước trên điện thoại: ảnh khung đứng ở khung chưa có hạt + đường kẻ cũ suốt đoạn (giu).
    const kAmp = cfg.khoi.find((k) => k.id === "amp-thanh-phan");
    const aAmp = kAmp?.a ?? MOC_CANH_AMP.a, bAmp = kAmp?.b ?? MOC_CANH_AMP.b;
    const giu = !!kd && botNuoc;
    const sangCanh = (q: number) => pCanh(q, aAmp, bAmp, giu);
    // Phát theo đoạn: chỉ chuỗi khung thường (không bọt nước, không chuỗi GLB)
    const dc = phatDoan && kd && !giu && !khungGlb ? cfg.khung_dien_thoai?.doan ?? null : null;
    const bot = [...elLop.querySelectorAll<HTMLElement>("[data-bot]")].map((el) => ({
      el, anh: el.querySelector<HTMLElement>("[data-bot-anh]"), chu: el.querySelector<HTMLElement>("[data-bot-chu]"),
    }));
    // W072 phần B: chỗ đứng cuối của từng bọt (tâm ảnh, px trong lớp chữ = px màn hình khi khối đang dính), đo khi cần
    let dichBot: Diem[] | null = null;
    let vungChai: { x: number; tren: number; duoi: number } | null = null; // điện thoại: vùng trống giữa 2 nút và lưới bọt
    let mieng: Diem | null = null; // miệng chai trên màn hình (3D: chiếu từ cảnh; điện thoại: từ chai trong ảnh khung)
    const ghiChai = (h: { x: number; y: number; w: number; h: number }) => { if (bot.length) (window as unknown as { __chaiBotNuoc?: unknown }).__chaiBotNuoc = h; };
    const doBot = () => {
      const goc = elLop.getBoundingClientRect();
      dichBot = bot.map(({ el, anh }) => {
        const r = el.getBoundingClientRect();
        return anh ? { x: r.left - goc.left + anh.offsetLeft + anh.offsetWidth / 2, y: r.top - goc.top + anh.offsetTop + anh.offsetHeight / 2 } : { x: r.left - goc.left + r.width / 2, y: r.top - goc.top + r.height / 2 };
      });
      const kc = elLop.querySelector<HTMLElement>('[data-khoi="amp-thanh-phan"]'), nutKhoi = kc?.querySelector<HTMLElement>("[data-nut-khoi]");
      if (kc && nutKhoi) {
        const rk = kc.getBoundingClientRect();
        const tren = rk.top - goc.top + nutKhoi.offsetTop + nutKhoi.offsetHeight + 14;
        const duoi = Math.min(...bot.map(({ el }) => el.getBoundingClientRect().top - goc.top)) - 12;
        vungChai = { x: goc.width / 2, tren, duoi };
      }
      if (dichBot.some((d) => !Number.isFinite(d.x)) || goc.width === 0) dichBot = null;
    };
    /** Bọt bay từ miệng chai theo đường cong, nảy 1 lần rồi đứng đúng chỗ phần A; chữ bọt hiện khi bọt tới nơi. */
    const capNhatBot = (p: number) => {
      if (!bot.length || !kAmp) return;
      if (!dichBot) doBot();
      const q = (p - aAmp) / (bAmp - aAmp);
      const ra = 1 - seg(p, bAmp - 0.014, bAmp + 0.006);
      bot.forEach(({ el, anh, chu }, i) => {
        const t = tienTrinhBot(q, i);
        const o = t > 0 ? ra : 0;
        el.style.opacity = String(o);
        el.style.visibility = o < 0.01 ? "hidden" : "visible";
        if (o < 0.01 || !dichBot) return;
        const dich = dichBot[i];
        if (anh) {
          if (t >= 1) { anh.style.transform = "none"; anh.style.opacity = "1"; }
          else {
            const d = duongBay(t, mieng ?? dich, dich);
            anh.style.transform = `translate(${(d.x - dich.x).toFixed(1)}px,${(d.y - dich.y).toFixed(1)}px) scale(${d.s.toFixed(3)})`;
            anh.style.opacity = d.o.toFixed(3);
          }
        }
        if (chu) chu.style.opacity = String(seg(t, 0.75, 1));
      });
    };

    const moDau = elLop.querySelector<HTMLElement>("[data-mo-dau]");
    const khoi = cfg.khoi.map((k) => {
      const el = elLop.querySelector<HTMLElement>(`[data-khoi="${k.id}"]`)!;
      return { k, el, tus: [...el.querySelectorAll<HTMLElement>("[data-tu]")], con: [...el.querySelectorAll<HTMLElement>("[data-con]")] };
    });
    const nhanSrm = [...elLop.querySelectorAll<HTMLElement>("[data-nhom-nhan=srm] [data-nhan]")];
    const nhanAmp = [...elLop.querySelectorAll<HTMLElement>("[data-nhom-nhan=amp] [data-nhan]")];
    const vach = [...elLop.querySelectorAll<HTMLElement>("[data-vach]")];
    const dong = [...elLop.querySelectorAll<HTMLElement>("[data-dong]")];
    const tt = elLop.querySelector<HTMLElement>("[data-tien-trinh]");

    const tienTrinh = () => { const r = elDoan.getBoundingClientRect(); return kep(-r.top / (r.height - innerHeight)); };
    // BOD 07/12: danh sách hoạt chất ampoule (HTML) hiện lần lượt tại chỗ theo tiến trình cảnh; GLB giữ nhãn cũ bám theo hạt 3D
    const hatAmpHtml = !glb;
    const bieuTuongAmp = nhanAmp.map((el) => el.querySelector<HTMLElement>("[data-bieu-tuong]"));
    const datHoatChat = (pc: number) => {
      nhanAmp.forEach((el, i) => {
        const e = hienHoatChatAmp(pc, i);
        el.style.opacity = String(e);
        el.style.transform = e >= 1 ? "" : `translate3d(0,${(16 * (1 - e)).toFixed(2)}px,0)`;
        const bt = bieuTuongAmp[i];
        if (bt) bt.style.transform = e >= 1 ? "" : `scale(${(0.78 + 0.22 * e).toFixed(3)})`;
      });
    };
    const capNhatChu = (p: number, pc: number) => {
      if (Math.abs(p - pChuCu) < 1e-4 && Math.abs(pc - pcChuCu) < 1e-4) return;
      pChuCu = p; pcChuCu = pc;
      if (hatAmpHtml) datHoatChat(pc);
      if (moDau) {
        const o = 1 - seg(pc, 0.025, 0.045);
        moDau.style.opacity = String(o);
        moDau.style.transform = `translateY(${-30 * (1 - o)}px)`;
        moDau.style.visibility = o < 0.01 ? "hidden" : "visible";
      }
      for (const { k, el, tus, con } of khoi) {
        // khối cuối (b = 1) giữ nguyên tới khi nhả khung dính
        const vao = seg(p, k.a - 0.012, k.a + 0.012), ra = k.b >= 1 ? 1 : 1 - seg(p, k.b - 0.014, k.b + 0.006), op = Math.min(vao, ra);
        el.style.opacity = op > 0.01 ? "1" : "0";
        el.style.visibility = op < 0.01 ? "hidden" : "visible";
        if (op < 0.01) continue;
        const [dx, dy] = LECH[k.tu];
        const t = kep((p - k.a + 0.014) / 0.032);
        tus.forEach((w, i) => { const e = muot(kep(t * 1.6 - i * 0.18)) * ra; w.style.opacity = String(e); w.style.transform = `translate(${dx * (1 - e) * 0.5}px,${(dy || 18) * (1 - e)}px)`; });
        con.forEach((c, i) => { const e = muot(kep(t * 1.4 - 0.1 - i * 0.09)) * ra; c.style.opacity = String(e); c.style.transform = `translate(${dx * (1 - e)}px,${dy * (1 - e)}px)`; });
      }
      // Bọt nước (W072 phần B): bay từ miệng chai, mờ cùng khối chữ cuối đoạn
      capNhatBot(p);
      // thanh tiến trình bên phải theo mốc cảnh
      const khoang = [[0.045, 0.37], [0.37, 0.72], [0.72, 0.87]];
      if (tt) tt.style.opacity = String(seg(pc, 0.05, 0.08) * (1 - seg(pc, 0.87, 0.9)));
      khoang.forEach(([a, b], i) => { if (vach[i]) vach[i].style.transform = `scaleY(${kep((pc - a) / (b - a))})`; dong[i]?.classList.toggle("font-semibold", pc >= a && pc < b); });
    };
    const datNhan = (els: HTMLElement[], vt: { x: number; y: number; o: number }[], dx: number, dy: number, giua: boolean) => {
      els.forEach((el, i) => {
        const v = vt[i];
        if (!v || v.o < 0.01) { el.style.opacity = "0"; return; }
        el.style.opacity = String(v.o);
        el.style.textAlign = giua ? "center" : "left";
        el.style.transform = `translate(${v.x + dx}px,${v.y + dy}px) translate(${giua ? "-50%" : "0"},-50%)`;
      });
    };

    // ───── Điện thoại, chế độ video (BOD 06/12): toàn bộ phần hình do phat-video.ts lo; ở đây chỉ nối chữ và nhãn ─────
    const vd = cfg.video_dien_thoai;
    if (cheDo === "video" && vd && anhNen.current && anhPhu.current && videoToi.current && videoLui.current) {
      const elNen = anhNen.current;
      return chayVideo({
        elDoan, nen: elNen, phu: anhPhu.current, video: [videoToi.current, videoLui.current],
        thuMuc: vd.thu_muc, ke: vd.ke, duCuoi: vd.du_cuoi, tre: vd.tre,
        pChuTuCanh: (q) => pTuCanh(q, aAmp, bAmp),
        capNhatChu,
        datNhan: (n: NhanVideo) => {
          // vị trí nhãn trong bảng kê tính theo khung nhìn lúc chụp (vp_rong × vp_cao); hình phủ kín khung (cover) nên đổi cùng tỉ lệ
          const sc = Math.max(elNen.clientWidth / vd.vp_rong, elNen.clientHeight / vd.vp_cao);
          const cx = (elNen.clientWidth - vd.vp_rong * sc) / 2, cy = (elNen.clientHeight - vd.vp_cao * sc) / 2;
          const doi = (A: (number[] | 0)[]) => A.map((v) => (v ? { x: cx + v[0] * sc, y: cy + v[1] * sc, o: v[2] } : { x: 0, y: 0, o: 0 }));
          datNhan(nhanSrm, doi(n.srm), 0, 0, true);
          if (!hatAmpHtml) datNhan(nhanAmp, doi(n.amp), 0, 0, true);
        },
        khiCoHinh: () => setDaTai(true),
      });
    }

    let soKhungRanh = 0, sanSangVe = false;
    const khung = (time: number) => {
      if (huy) return;
      // Đứng yên (không cuộn): vẽ 1/4 số khung để máy đỡ nóng và không giật
      if (kd && dc) {
        buocDoan(time);
        if (hien) raf = requestAnimationFrame(khung);
        return;
      }
      if (kd) {
        // Chế độ khung ảnh: khung bám vị trí cuộn bằng lò xo giảm chấn (~0,1 giây): theo tay ngay, dừng khi trang dừng,
        // tốc độ hình đổi liền mạch nên đổi nhịp tay hay nhấc tay không làm hình giật cục
        const dt = Math.min(0.1, (time - truoc) / 1000);
        truoc = time;
        const dich = scrollY === scrollYCu && dichCu >= 0 ? dichCu : (scrollYCu = scrollY, dichCu = tienTrinh());
        const dichCanh = sangCanh(dich);
        if (canCapNhatCuaSo) { canCapNhatCuaSo = false; capNhatCuaSo(); }
        let daDung = false;
        if (pKhung.length < 2 || !phat) {
          // lần đầu hoặc vừa quay lại khối: hiện đúng chỗ đang cuộn
          if (pKhung.length >= 2) phat = { f: khungTuP(pKhung, dichCanh), v: 0 };
          pc = dichCanh;
          p = dich;
        } else {
          const dichKhung = khungTuP(pKhung, dichCanh);
          daDung = Math.abs(dichKhung - phat.f) < 0.01 && Math.abs(phat.v) < 0.5;
          if (!daDung) {
            phat = buocBam(phat, dichKhung, dt);
            pc = pTuKhung(pKhung, phat.f);
          } else {
            phat = { f: dichKhung, v: 0 };
            pc = dichCanh;
          }
          // đang đứng khung ở đoạn bọt nước: chữ theo vị trí cuộn
          p = giu && pc >= MOC_CANH_AMP.a && pc <= MOC_CANH_AMP.het ? kep(dich, aAmp, bAmp) : pTuCanh(pc, aAmp, bAmp, giu);
        }
        if (!daDung || khoaVe === -1 || Math.abs(p - pChuCu) >= 1e-4) {
          // đang đứng ở khung đoạn bọt nước: vẽ ghép (nền sạch + chai dời/thu nhỏ), q = tiến trình trong đoạn
          veAnh(pc, giu && pc >= MOC_CANH_AMP.a && pc <= MOC_CANH_AMP.het ? (p - aAmp) / (bAmp - aAmp) : -1);
          capNhatChu(p, pc);
        }
        if (hien) raf = requestAnimationFrame(khung);
        return;
      }
      const dich = tienTrinh();
      if (Math.abs(dich - p) < 1e-5 && sanSangVe) {
        soKhungRanh += 1;
        if (soKhungRanh % 4 !== 0) { if (hien) raf = requestAnimationFrame(khung); return; }
      } else soKhungRanh = 0;
      const dt = Math.min(0.1, (time - truoc) / 1000);
      truoc = time;
      // BOD 07/12 ("hoạt cảnh hơi ngắn mỗi lần kéo, cho dài hơn 1 chút"): bám vị trí cuộn kiểu lò xo tắt dần tới hạn (vào êm, ra êm,
      // ~0,9 giây mới dừng hẳn) thay cho bám theo hàm mũ 1/6 giây (khựng ngay khi ngừng lăn chuột)
      {
        const om = 2 / MUOT_GIAY, x = om * dt, giam = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
        const lech = p - dich, tam = (vanTocP + om * lech) * dt;
        vanTocP = (vanTocP - om * tam) * giam;
        p = dich + (lech + tam) * giam;
      }
      if (Math.abs(dich - p) < 1e-5 && Math.abs(vanTocP) < 1e-4) { p = dich; vanTocP = 0; }
      const ep = (window as unknown as { __p?: number }).__p; // chỉ dùng khi kiểm thử
      if (typeof ep === "number") p = ep;
      pc = sangCanh(p);
      if (canh) {
        const vt = canh.ve(pc, time);
        if (chupKhung) (window as unknown as { __vt?: unknown }).__vt = vt;
        mieng = vt.mieng;
        ghiChai(vt.chai);
        const dienThoai = innerWidth < 768;
        datNhan(nhanSrm, vt.srm, 0, dienThoai ? 40 : 72, true);
        // Điện thoại: nhãn nằm dưới từng hạt, canh giữa; máy tính: nhãn bên phải hạt
        if (!hatAmpHtml) datNhan(nhanAmp, vt.amp, dienThoai ? 0 : 48, dienThoai ? 46 : 0, dienThoai);
      }
      capNhatChu(p, pc);
      if (hien) raf = requestAnimationFrame(khung);
    };

    const gan = (i: number) => {
      for (let d = 0; d < anhKhung.length; d++) { if (anhKhung[i - d]) return anhKhung[i - d]; if (anhKhung[i + d]) return anhKhung[i + d]; }
      return null;
    };
    const doiCoKhung = () => {
      const dpr = 2; // canvas đúng cỡ ảnh gốc (780 = 390×2): vẽ không phải co giãn ảnh, rẻ nhất
      elCanvas.width = Math.round(elCanvas.clientWidth * dpr);
      elCanvas.height = Math.round(elCanvas.clientHeight * dpr);
      khoaVe = -1; anhDaVe = null; ghep = null; khoaGhep = "";
      D.canVe = true;
    };
    // W072 phần B, điện thoại: ảnh khung đoạn bọt nước tách 2 lớp (dựng 1 lần cho mỗi ảnh / cỡ canvas):
    // nền sạch (nửa phải lật sang trái, nền cảnh đối xứng) và mảng chai cắt từ ảnh, mép mờ dần để ghép không lộ đường cắt.
    let ghep: { i: number; W: number; H: number; nen: HTMLCanvasElement; chai: HTMLCanvasElement } | null = null;
    let khoaGhep = "";
    const dungGhep = (i: number, a: ImageBitmap, W: number, H: number, s: number) => {
      const w = kd!.rong * s, h = kd!.cao * s, ox = (W - w) / 2, oy = (H - h) / 2;
      const nen = document.createElement("canvas");
      nen.width = W; nen.height = H;
      const g = nen.getContext("2d")!;
      g.drawImage(a, ox, oy, w, h);
      g.save(); g.beginPath(); g.rect(0, 0, W / 2, H); g.clip(); g.translate(W, 0); g.scale(-1, 1); g.drawImage(a, ox, oy, w, h); g.restore();
      // Mảng chai (độ phân giải ảnh gốc): tách khỏi nền bằng độ lệch với nền sạch (ảnh lật), điểm giống nền → trong suốt,
      // rồi bù màu theo độ trong (khử viền nền cũ). Kính trong vẫn thấy nền mới phía sau như thật.
      const kAnh = kd!.rong / kd!.vp_rong, c = CK.cat;
      const sx = Math.round(c.x0 * kAnh), sy = Math.round(c.y0 * kAnh), pw = Math.round((c.x1 - c.x0) * kAnh), ph = Math.round((c.y1 - c.y0) * kAnh);
      const chai = document.createElement("canvas");
      chai.width = pw; chai.height = ph;
      const g2 = chai.getContext("2d", { willReadFrequently: true })!;
      g2.save(); g2.translate(pw, 0); g2.scale(-1, 1); g2.drawImage(a, kd!.rong - sx - pw, sy, pw, ph, 0, 0, pw, ph); g2.restore();
      const nenCu = g2.getImageData(0, 0, pw, ph).data;
      g2.clearRect(0, 0, pw, ph);
      g2.drawImage(a, sx, sy, pw, ph, 0, 0, pw, ph);
      const im = g2.getImageData(0, 0, pw, ph), d = im.data;
      for (let i = 0; i < d.length; i += 4) {
        const lech = Math.abs(d[i] - nenCu[i]) + Math.abs(d[i + 1] - nenCu[i + 1]) + Math.abs(d[i + 2] - nenCu[i + 2]);
        const al = Math.min(1, Math.max(0, (lech - 6) / 34));
        if (al > 0 && al < 1) for (let k = 0; k < 3; k++) d[i + k] = Math.max(0, Math.min(255, (d[i + k] - (1 - al) * nenCu[i + k]) / al));
        d[i + 3] = Math.round(al * 255);
      }
      g2.putImageData(im, 0, 0);
      g2.globalCompositeOperation = "destination-in";
      const mo = (x0: number, y0: number, x1: number, y1: number, f: number) => {
        const gr = g2.createLinearGradient(x0, y0, x1, y1);
        gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(f, "rgba(0,0,0,1)"); gr.addColorStop(1 - f, "rgba(0,0,0,1)"); gr.addColorStop(1, "rgba(0,0,0,0)");
        g2.fillStyle = gr; g2.fillRect(0, 0, pw, ph);
      };
      mo(0, 0, pw, 0, CK.mo.x / (c.x1 - c.x0));
      mo(0, 0, 0, ph, CK.mo.y / (c.y1 - c.y0));
      ghep = { i, W, H, nen, chai };
      return ghep;
    };
    const coGhep = (i: number) => !!ghep && ghep.i === i && ghep.W === elCanvas.width && ghep.H === elCanvas.height;
    // dựng sẵn lớp ghép lúc rảnh (khi ảnh khung đứng của đoạn đã giải mã), để lần vẽ đầu trong đoạn không bị khựng
    let henGhep = 0;
    const dungGhepKhiRanh = () => {
      if (!giu || !kd || henGhep || pKhung.length < 2) return;
      const i = khungTuP(pKhung, MOC_CANH_AMP.a), iGan = Math.round(i);
      const a = anhKhung[iGan];
      if (!a || coGhep(iGan)) return;
      const chay = () => { henGhep = 0; const b = anhKhung[iGan]; if (!huy && b && !coGhep(iGan)) dungGhep(iGan, b, elCanvas.width, elCanvas.height, Math.max(elCanvas.width / kd.rong, elCanvas.height / kd.cao)); };
      henGhep = typeof requestIdleCallback === "function" ? requestIdleCallback(chay, { timeout: 2000 }) : window.setTimeout(chay, 200);
    };
    /** Vẽ ghép khung đoạn bọt nước tại q; trả false nếu chai đang ở chỗ gốc (vẽ ảnh khung như thường). */
    const veGhep = (iKhung: number, a: ImageBitmap, q: number) => {
      if (!kd || !ctx2d) return false;
      const W = elCanvas.width, H = elCanvas.height, cw = elCanvas.clientWidth, ch = elCanvas.clientHeight;
      const sc = Math.max(cw / kd.vp_rong, ch / kd.vp_cao), cx = (cw - kd.vp_rong * sc) / 2, cy = (ch - kd.vp_cao * sc) / 2;
      const goc = { x: cx + CK.x * sc, tren: cy + CK.tren * sc, day: cy + CK.day * sc };
      if (!vungChai) doBot();
      const c = vungChai ? chaiDienThoai(q, goc, vungChai) : { x: goc.x, y: goc.day, k: 1, e: 0 };
      // tâm đáy chai dời (x, y), tỉ lệ k: điểm P của ảnh gốc → c + (P − đáy gốc)·k
      const doi = (px: number, py: number) => ({ x: c.x + (cx + px * sc - goc.x) * c.k, y: c.y + (cy + py * sc - goc.day) * c.k });
      mieng = doi(CK.x, CK.mieng);
      const dinh = doi(CK.x, CK.tren), rong = CK.nua * sc * c.k;
      ghiChai({ x: dinh.x - rong, y: dinh.y, w: rong * 2, h: c.y - dinh.y });
      if (c.e <= 0) return false;
      const khoa = `${c.x.toFixed(1)},${c.y.toFixed(1)},${c.k.toFixed(4)}`;
      if (khoa === khoaGhep && ghep?.i === iKhung) return true;
      const r = W / cw;
      const gh = coGhep(iKhung) ? ghep! : dungGhep(iKhung, a, W, H, Math.max(W / kd.rong, H / kd.cao));
      ctx2d.drawImage(gh.nen, 0, 0);
      const tl = doi(CK.cat.x0, CK.cat.y0);
      const sAnh = Math.max(W / kd.rong, H / kd.cao) * c.k; // điểm ảnh gốc → điểm canvas
      ctx2d.drawImage(gh.chai, tl.x * r, tl.y * r, gh.chai.width * sAnh, gh.chai.height * sAnh);
      khoaGhep = khoa; anhDaVe = null; khoaVe = -1;
      if (!daVeDau) { daVeDau = true; setDaTai(true); }
      return true;
    };
    /** Khung có p ≤ pp (tìm nhị phân) */
    const timKhung = (pp: number) => {
      let lo = 0, hi = pKhung.length - 1;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (pKhung[m] <= pp) lo = m; else hi = m - 1; }
      return lo;
    };
    const veAnh = (pp: number, qBot = -1) => {
      if (!kd || !ctx2d || pKhung.length < 2) return;
      const i = timKhung(pp), j = Math.min(pKhung.length - 1, i + 1);
      const t = j > i ? kep((pp - pKhung[i]) / (pKhung[j] - pKhung[i])) : 0;
      const gan1 = t < 0.5 ? i : j; // khung gần nhất, không hoà trộn (hoà trộn tạo bóng mờ khi dừng giữa 2 khung)
      if (khungGlb) (window as unknown as { __lopoeKhung?: unknown }).__lopoeKhung = { thuMuc: kd.thu_muc, i: gan1 }; // W073 phần B, cho e2e: khung GLB đang hiện
      if (gan1 !== tamCuaSo) { huongCuon = gan1 > tamCuaSo ? 1 : -1; tamCuaSo = gan1; canCapNhatCuaSo = true; }
      if (qBot >= 0) {
        const a = anhKhung[gan1];
        if (a && veGhep(gan1, a, qBot)) { iDaVe = gan1; return; }
        khoaGhep = "";
      } else if (bot.length) { mieng = null; dungGhepKhiRanh(); }
      const khoa = gan1 * 1000 + Math.round(t * 20); // nhãn vẫn nội suy mượt giữa 2 khung
      if (khoa === khoaVe) return;
      const a = gan(gan1);
      if (a && a !== anhDaVe) {
        const W = elCanvas.width, H = elCanvas.height;
        const s = Math.max(W / kd.rong, H / kd.cao), w = kd.rong * s, h = kd.cao * s;
        ctx2d.drawImage(a, (W - w) / 2, (H - h) / 2, w, h);
        anhDaVe = a;
        iDaVe = gan1;
        if (!daVeDau) { daVeDau = true; setDaTai(true); }
      }
      khoaVe = khoa;
      const n0 = nhanKhung[i], n1 = nhanKhung[j] ?? n0;
      if (!n0) return;
      const sc = Math.max(elCanvas.clientWidth / kd.vp_rong, elCanvas.clientHeight / kd.vp_cao);
      const cx = (elCanvas.clientWidth - kd.vp_rong * sc) / 2, cy = (elCanvas.clientHeight - kd.vp_cao * sc) / 2;
      const noi = (A: (number[] | 0)[], B: (number[] | 0)[]) => A.map((v, k) => {
        const u = B[k];
        if (!v && !u) return { x: 0, y: 0, o: 0 };
        const va = v || (u as number[]), vb = u || va;
        const o = (v ? (v as number[])[2] : 0) * (1 - t) + (u ? (u as number[])[2] : 0) * t;
        return { x: cx + (va[0] * (1 - t) + vb[0] * t) * sc, y: cy + (va[1] * (1 - t) + vb[1] * t) * sc, o };
      });
      datNhan(nhanSrm, noi(n0.srm, n1.srm), 0, 0, true);
      if (!hatAmpHtml) datNhan(nhanAmp, noi(n0.amp, n1.amp), 0, 0, true);
    };
    let anhDaVe: ImageBitmap | null = null;
    let daVeDau = false;
    const TRUOC = 18, SAU = 8; // W074: nới cửa sổ giải mã + vùng trễ ±8 tránh giải mã lặp lúc quán tính
    const ngoaiCuaSo = (i: number) => (i - tamCuaSo) * huongCuon > TRUOC + 8 || (tamCuaSo - i) * huongCuon > SAU + 8;
    const giaiMa = (i: number) => {
      const bl = blobKhung[i];
      const gioiHan = Math.abs(phat?.v ?? 0) > 100 ? 2 : 4;
      if (!bl || anhKhung[i] || dangGiai.has(i) || huy || dangGiai.size >= gioiHan) return;
      dangGiai.add(i);
      createImageBitmap(bl).then((bm) => {
        dangGiai.delete(i);
        if (huy || (dc ? !giuDoan.has(i) : ngoaiCuaSo(i))) { bm.close(); } else {
          anhKhung[i] = bm;
          daGiai.add(i);
          if (i === tamCuaSo || iDaVe < 0 || Math.abs(i - tamCuaSo) < Math.abs(iDaVe - tamCuaSo)) khoaVe = -1;
          dungGhepKhiRanh();
        }
        canCapNhatCuaSo = true;
      }, () => dangGiai.delete(i));
    };
    const capNhatCuaSo = () => {
      if (!kd) return;
      const c = tamCuaSo;
      for (const i of daGiai) {
        if (anhKhung[i] && ngoaiCuaSo(i) && i !== 0) { anhKhung[i]!.close(); anhKhung[i] = null; daGiai.delete(i); }
      }
      const buoc = buocGiaiMa(phat?.v ?? 0);
      // gần trước, rồi xa dần theo bước nhảy vận tốc, ưu tiên hướng đang cuộn
      for (let d = 0; d <= TRUOC; d += d === 0 ? 1 : buoc) {
        const a = c + d * huongCuon;
        if (a >= 0 && a < kd.so) giaiMa(a);
        if (d <= SAU && d > 0) {
          const b = c - d * huongCuon;
          if (b >= 0 && b < kd.so) giaiMa(b);
        }
      }
    };
    const hongTai = new Set<number>();
    const tai = (i: number) => {
      if (!kd || blobKhung[i] || dangTaiBlob.has(i) || huy) return Promise.resolve();
      dangTaiBlob.add(i);
      return fetch(`${kd.thu_muc}/${String(i).padStart(3, "0")}.webp`)
        .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); })
        .then((bl) => { blobKhung[i] = bl; canCapNhatCuaSo = true; }, () => { hongTai.add(i); setTimeout(() => { hongTai.delete(i); canCapNhatCuaSo = true; }, 3000); })
        .finally(() => dangTaiBlob.delete(i));
    };

    // ───── Phát theo đoạn (điện thoại, BOD 06/12; xem phat-doan.ts) ─────
    // F: khung của từng điểm nghỉ; lich / nguoc: lịch phát xuôi / ngược của đoạn c (giữa điểm nghỉ c và c + 1);
    // chu: tiến trình chữ tại điểm nghỉ; tn: mốc chữ tự nhiên của khung điểm nghỉ. k: điểm nghỉ đang đứng; dang: đoạn đang phát.
    // vu: đã sẵn sàng nhận lần vuốt kế (ref = vị trí cuộn lúc sẵn sàng); ghim: khối đang dính kín màn hình.
    const D = {
      san: false, F: [] as number[], lich: [] as LichDoan[], nguoc: [] as number[][], chu: [] as number[], tn: [] as number[],
      k: 0, canVe: true, vu: false, ref: 0, ghim: false,
      dang: null as null | { tu: number; den: number; khung: number[]; T: number; t0: number; goi: number; j: number; jVe: number },
    };
    let cham = false, lanCuon = -1e9, giuDoan = new Set<number>(), tatCaDoan: number[] = [];
    const TRUOC_D = 16, SAU_D = 10; // số khung giải mã sẵn phía trước / giữ lại phía sau (đoạn ngược)
    const ghiDoan = () => {
      (window as unknown as { __lopoeDoan?: unknown }).__lopoeDoan = { bat: true, san: D.san, k: D.k, so: D.F.length, dang: D.dang ? { tu: D.dang.tu, den: D.dang.den } : null, vu: D.vu, khung: iDaVe, moc: D.F };
    };
    const datMocTheoViTri = () => {
      const r = elDoan.getBoundingClientRect(), n = D.F.length;
      // phía trên khối: điểm nghỉ đầu; đã qua khối: điểm nghỉ cuối; vào giữa khối (khôi phục vị trí cuộn): điểm nghỉ ứng với chỗ đang cuộn
      D.k = r.top > 0 ? 0 : r.bottom < innerHeight ? n - 1 : mocTheoCuon(-r.top / Math.max(1, r.height - innerHeight), n, dc?.du_cuoi);
      D.dang = null; D.vu = false; D.canVe = true; D.ghim = false;
      canCapNhatCuaSo = true;
    };
    const khoiDongDoan = () => {
      if (!dc || D.san || pKhung.length < 2) return;
      D.F = khungMoc(pKhung, dc.moc);
      D.lich = D.F.slice(0, -1).map((f, c) => lichDoan(f, D.F[c + 1], dc));
      D.nguoc = D.lich.map((l) => [...l.khung].reverse());
      D.tn = D.F.map((f) => pTuCanh(pKhung[f], aAmp, bAmp));
      D.chu = dc.moc.map((m, c) => m.chu ?? D.tn[c]);
      tatCaDoan = [...new Set([...D.F, ...D.lich.flatMap((l) => l.khung)])];
      D.san = true;
      datMocTheoViTri();
    };
    const lichTu = (k: number, h: number) => (h > 0 ? (k < D.F.length - 1 ? D.lich[k].khung : []) : k > 0 ? D.nguoc[k - 1] : []);
    /** Khung cần có sẵn, theo thứ tự ưu tiên. */
    const dsCan = (): number[] => {
      if (!D.san) return [];
      const c = D.dang;
      if (c) {
        const j = Math.max(0, c.jVe), ra = c.khung.slice(j, j + TRUOC_D + 1);
        // sắp hết đoạn: chuẩn bị đầu đoạn kế cùng hướng
        if (j + TRUOC_D >= c.khung.length - 1) ra.push(...lichTu(c.den, c.den > c.tu ? 1 : -1).slice(0, 8));
        ra.push(...c.khung.slice(Math.max(0, j - SAU_D), j));
        return ra;
      }
      return [D.F[D.k], ...lichTu(D.k, 1).slice(0, TRUOC_D), ...lichTu(D.k, -1).slice(0, SAU_D)];
    };
    const capNhatDoan = () => {
      const can = dsCan();
      giuDoan = new Set(can);
      for (const i of daGiai) {
        if (!giuDoan.has(i) && anhKhung[i]) { if (anhKhung[i] === anhDaVe) anhDaVe = null; anhKhung[i]!.close(); anhKhung[i] = null; daGiai.delete(i); }
      }
      for (const i of can) { if (blobKhung[i]) giaiMa(i); else if (dangTaiBlob.size < 8 && !hongTai.has(i)) void tai(i); }
    };
    /** Khung kế cần tải: trước hết các khung sắp phát, rồi mọi khung của các đoạn (chỉ ~1/3 chuỗi, không tải khung không dùng). */
    const chonTaiDoan = () => {
      const chua = (i: number) => !blobKhung[i] && !dangTaiBlob.has(i) && !hongTai.has(i);
      for (const i of dsCan()) if (chua(i)) return i;
      for (const i of tatCaDoan) if (chua(i)) return i;
      return -1;
    };
    /** Tiến trình chữ của khung i thuộc đoạn c. */
    const chuKhung = (i: number, c: number) =>
      i <= D.F[c] ? D.chu[c] : i >= D.F[c + 1] ? D.chu[c + 1] : chuTaiKhung(pTuCanh(pKhung[i], aAmp, bAmp), [D.tn[c], D.tn[c + 1]], [D.chu[c], D.chu[c + 1]]);
    const veKhungDoan = (i: number, pChu: number) => {
      const a = anhKhung[i];
      if (!a || !ctx2d || !kd) return false;
      if (a !== anhDaVe) {
        const W = elCanvas.width, H = elCanvas.height;
        const s = Math.max(W / kd.rong, H / kd.cao), w = kd.rong * s, h = kd.cao * s;
        ctx2d.drawImage(a, (W - w) / 2, (H - h) / 2, w, h);
        anhDaVe = a; iDaVe = i;
        if (!daVeDau) { daVeDau = true; setDaTai(true); }
      }
      const n0 = nhanKhung[i];
      if (n0) {
        const sc = Math.max(elCanvas.clientWidth / kd.vp_rong, elCanvas.clientHeight / kd.vp_cao);
        const cx = (elCanvas.clientWidth - kd.vp_rong * sc) / 2, cy = (elCanvas.clientHeight - kd.vp_cao * sc) / 2;
        const doi = (A: (number[] | 0)[]) => A.map((v) => (v ? { x: cx + v[0] * sc, y: cy + v[1] * sc, o: v[2] } : { x: 0, y: 0, o: 0 }));
        datNhan(nhanSrm, doi(n0.srm), 0, 0, true);
        if (!hatAmpHtml) datNhan(nhanAmp, doi(n0.amp), 0, 0, true);
      }
      capNhatChu(pChu, pKhung[i]);
      return true;
    };
    /**
     * Đưa vị trí cuộn về đúng chỗ của điểm nghỉ k (khối đang dính kín màn hình nên khách không thấy gì đổi). Trả true nếu có cuộn.
     * Điểm nghỉ cuối có quãng dư phía sau để cuộn tiếp ra khỏi khối: đã cuộn quá thì không kéo ngược lại.
     */
    const neoLai = (k: number, r: DOMRect) => {
      if (!dc) return false;
      const n = D.F.length, y = scrollY + r.top + viTriMoc(k, n, r.height - innerHeight, dc.du_cuoi);
      if (Math.abs(scrollY - y) <= 2 || (k === n - 1 && scrollY > y)) return false;
      try { scrollTo({ top: y, behavior: "instant" }); } catch { scrollTo(0, y); }
      return true;
    };
    const batDauDoan = (tu: number, den: number, time: number) => {
      const c = Math.min(tu, den);
      D.dang = { tu, den, khung: den > tu ? D.lich[c].khung : D.nguoc[c], T: D.lich[c].T, t0: -1, goi: time, j: -1, jVe: 0 };
      canCapNhatCuaSo = true;
    };
    const buocDoan = (time: number) => {
      if (!dc || pKhung.length < 2) return;
      if (!D.san) khoiDongDoan();
      if (canCapNhatCuaSo) { canCapNhatCuaSo = false; capNhatDoan(); }
      const r = elDoan.getBoundingClientRect(), n = D.F.length;
      const ghim = r.top <= 1 && r.bottom >= innerHeight - 1;
      const c = D.dang;
      if (c) {
        // Đang phát 1 đoạn: chạy theo đồng hồ, không nhìn vị trí cuộn (cuộn thêm lúc này không đổi tốc độ, không xếp hàng)
        const L = c.khung.length - 1;
        if (c.t0 < 0) {
          // chờ vài khung đầu giải mã xong rồi mới chạy (tối đa 0,5 giây) để đoạn không khựng giữa chừng
          let du = true;
          for (let j = 1; j <= Math.min(L, 6); j++) if (!anhKhung[c.khung[j]]) { du = false; break; }
          // khung đã tải, chỉ chờ giải mã: tối đa 0,5 giây; mạng chậm chưa tải kịp: chờ tới 1,2 giây rồi vẫn chạy (không treo lần vuốt)
          if (!du && time - c.goi < (blobKhung[c.khung[1]] ? 500 : 1200)) { D.ghim = ghim; ghiDoan(); return; }
          c.t0 = time;
        }
        const j = Math.min(L, Math.floor(((time - c.t0) / 1000) * dc.fps));
        if (j !== c.j) {
          c.j = j;
          let jj = j;
          while (jj > c.jVe && !anhKhung[c.khung[jj]]) jj--; // khung chưa kịp giải mã: giữ khung gần nhất đã có
          if (jj > c.jVe && veKhungDoan(c.khung[jj], chuKhung(c.khung[jj], Math.min(c.tu, c.den)))) { c.jVe = jj; canCapNhatCuaSo = true; }
        }
        if (j >= L && (c.jVe >= L || time - c.t0 > c.T * 1000 + 400)) {
          D.k = c.den; D.dang = null; D.canVe = c.jVe < L;
          // phát xong: ngón tay còn trên màn hình thì nhận ngay lần kéo kế; đã nhấc tay (trang còn trôi theo quán tính) thì chờ trang đứng hoặc lần chạm mới
          D.vu = cham; D.ref = scrollY;
          canCapNhatCuaSo = true;
        }
        D.ghim = ghim; ghiDoan();
        return;
      }
      // Đang nghỉ ở điểm nghỉ k
      if (D.canVe) { if (veKhungDoan(D.F[D.k], D.chu[D.k])) D.canVe = false; else capNhatChu(D.chu[D.k], pKhung[D.F[D.k]]); }
      const dung = !cham && time - lanCuon > 130;
      if (ghim) {
        if (!D.ghim) { D.ref = scrollY; D.vu = cham; } // khối vừa dính: tay đang kéo thì tính tiếp từ đây, đang trôi quán tính thì chờ đứng
        if (dung) {
          // trang đã đứng: đưa vị trí cuộn về đúng chỗ của điểm nghỉ (khối đang dính nên không thấy gì đổi), rồi sẵn sàng
          if (neoLai(D.k, r)) lanCuon = time;
          else { D.vu = true; D.ref = scrollY; }
        }
        if (D.vu) { const h = huongVuot(scrollY - D.ref, dc.nguong, D.k, n); if (h) batDauDoan(D.k, D.k + h, time); }
      } else if (r.top > innerHeight * 0.3 && D.k > 0) batDauDoan(D.k, D.k - 1, time); // rời khối lên trên: hình tự lùi về đầu
      else if (r.bottom < innerHeight * 0.7 && D.k < n - 1) batDauDoan(D.k, D.k + 1, time); // rời khối xuống dưới: hình chạy nốt tới cuối
      D.ghim = ghim; ghiDoan();
    };
    const khiCuon = () => { lanCuon = performance.now(); };
    // Chạm ngón tay (quán tính dừng ngay lúc chạm): đưa vị trí cuộn về đúng chỗ của điểm nghỉ để các lần vuốt liên tiếp
    // không dồn lệch (vuốt mạnh thì trang trôi xa hơn 1 bước, vuốt nhẹ thì ngắn hơn), rồi tính lần vuốt mới từ đây.
    const khiCham = () => {
      cham = true;
      if (!D.san) return;
      const r = elDoan.getBoundingClientRect();
      if (r.top <= 1 && r.bottom >= innerHeight - 1) neoLai(D.dang ? D.dang.den : D.k, r);
      if (!D.dang) { D.vu = true; D.ref = scrollY; }
    };
    const khiTha = (e: TouchEvent) => { if (e.touches.length === 0) cham = false; };
    if (dc) {
      addEventListener("scroll", khiCuon, { passive: true });
      addEventListener("touchstart", khiCham, { passive: true });
      addEventListener("touchend", khiTha, { passive: true });
      addEventListener("touchcancel", khiTha, { passive: true });
    }

    const taiAnhKhung = () => {
      if (!kd || dangTai) return;
      dangTai = true;
      ctx2d = elCanvas.getContext("2d", { alpha: false });
      doiCoKhung();
      (async () => {
        try { const j = await (await fetch(kd.nhan)).json(); pKhung = j.p; nhanKhung = j.nhan; khoaVe = -1; } catch { return; }
        tamCuaSo = timKhung(pc);
        khoiDongDoan();
        await tai(dc ? D.F[D.k] : 0);
        // W074: chọn động khung chưa tải gần tamCuaSo nhất theo hướng cuộn (4 luồng)
        const luong = async () => {
          while (!huy) {
            const tiep = dc ? chonTaiDoan() : chonKhungTaiTiep(blobKhung, dangTaiBlob, tamCuaSo, huongCuon);
            if (tiep < 0) break;
            await tai(tiep);
          }
        };
        await Promise.all([luong(), luong(), luong(), luong()]);
      })();
    };

    // Tải three.js + mô hình khi khối sắp vào khung nhìn (không tranh tải với ảnh đầu trang)
    const taiCanh = () => {
      if (dangTai) return;
      dangTai = true;
      import("./canh").then(({ taoCanh }) => {
        if (huy) return;
        canh = taoCanh(elCanvas, {
          taiSan: cfg.tai_san,
          hatSrm: cfg.thanh_phan.sua_rua_mat.map((t) => t.loai as LoaiHat),
          hatAmp: cfg.thanh_phan.ampoule.map((t) => t.loai as LoaiHat),
          anhHat: cfg.anh_thanh_phan,
          so1: cfg.so_1,
          hienSo1: cfg.khoi.some((k) => k.id === "amp-giai-thuong"),
          giamChuyenDong: false,
          thoiGianTheoP: chupKhung,
          tiLeDiemAnh: chupDuDiem ? devicePixelRatio : undefined,
          anHatAmp: botNuoc,
          hatAmpHtml: !glb,
          // BOD 06/12: mặc định không nhấc nắp, nhỏ giọt. GLB (đang tắt) giữ kịch bản cũ: chuỗi khung GLB và bài kiểm của nó chụp theo kịch bản đó
          nhoGiot: nhoGiot || glb,
          // W073: chỉ cảnh three.js (máy tính, hoặc ?ba-chieu) dùng GLB; điện thoại chạy chuỗi ảnh khung (chuỗi GLB chụp sẵn) nên không tải GLB
          glb: glb && cfg.glb ? { ampoule: cfg.glb.ampoule, srm: cfg.glb.srm, kem: cfg.glb.kem } : undefined,
          // #175: chỉ cảnh three.js dùng chuỗi ảnh xoay; điện thoại (chuỗi khung) không tải
          xoay: xoay && cfg.xoay_anh ? { thuMuc: cfg.xoay_anh.thu_muc, so: cfg.xoay_anh.so, thanMo: nhoGiot || glb ? cfg.xoay_anh.than_mo : undefined, nap: cfg.xoay_anh.nap, co: cfg.xoay_anh.co, nhac: rutNap && cfg.xoay_anh.nhac ? { thuMuc: cfg.xoay_anh.nhac.thu_muc, so: cfg.xoay_anh.nhac.so, nap: cfg.xoay_anh.nhac.nap } : undefined, muot: xoayMuot && cfg.xoay_muot ? { thuMuc: cfg.xoay_muot.thu_muc, gocTu: cfg.xoay_muot.goc_tu, gocDen: cfg.xoay_muot.goc_den, buoc: cfg.xoay_muot.buoc } : undefined } : undefined,
          onSanSang: () => { sanSangVe = true; setDaTai(true); },
        });
        p = tienTrinh();
        thuNapGlb();
      });
    };
    // W073: GLB + Draco chỉ tải khi khách đã cuộn (scrollY > 0) và khối cách khung nhìn ≤ 1 màn; mở trang mà chưa cuộn thì không tải
    // #175: 47 ảnh xoay còn lại nạp cùng chỗ, cùng điều kiện
    let ganGlb = false, daNapGlb = !glb && !xoay;
    const thuNapGlb = () => {
      if (daNapGlb || !canh || !ganGlb || scrollY <= 0) return;
      daNapGlb = true;
      canh.napGlb();
      canh.napXoay();
      ioGlb?.disconnect();
      removeEventListener("scroll", thuNapGlb);
    };
    const ioGlb = daNapGlb ? null : new IntersectionObserver(([e]) => { ganGlb = e.isIntersecting; thuNapGlb(); }, { rootMargin: "150% 0px" });
    if (ioGlb) { ioGlb.observe(elDoan); addEventListener("scroll", thuNapGlb, { passive: true }); }
    // Điều kiện: khối đã gần khung nhìn VÀ (người dùng đã tương tác hoặc trang rảnh 3s sau khi tải xong)
    let ganKhung = false, sanSang = false;
    const thu = () => { if (!ganKhung || !sanSang) return; if (kd) taiAnhKhung(); else taiCanh(); };
    const ioTai = new IntersectionObserver(([e]) => { ganKhung = e.isIntersecting; if (ganKhung) thu(); if (dangTai) ioTai.disconnect(); }, { rootMargin: "120% 0px" });
    ioTai.observe(elDoan);
    const suKien = ["scroll", "wheel", "touchstart", "keydown", "pointerdown"] as const;
    const kichHoat = () => { sanSang = true; suKien.forEach((t) => removeEventListener(t, kichHoat)); thu(); };
    suKien.forEach((t) => addEventListener(t, kichHoat, { passive: true }));
    let henRanh = 0;
    const khiTaiXong = () => { henRanh = window.setTimeout(kichHoat, 3000); };
    if (document.readyState === "complete") khiTaiXong(); else addEventListener("load", khiTaiXong, { once: true });

    // Chỉ vẽ khi khối đang trong khung nhìn
    const io = new IntersectionObserver(([e]) => {
      const truocDo = hien;
      hien = e.isIntersecting;
      if (hien && !truocDo) { truoc = performance.now(); phat = null; scrollYCu = -1; dichCu = -1; if (D.san) datMocTheoViTri(); raf = requestAnimationFrame(khung); }
    });
    io.observe(elDoan);

    let wTruoc = innerWidth, hTruoc = innerHeight;
    const doiCo = () => {
      // Thanh địa chỉ điện thoại ẩn/hiện làm innerHeight đổi vài chục px: bỏ qua để canvas không vẽ lại, tránh giật
      if (innerWidth === wTruoc && Math.abs(innerHeight - hTruoc) < 140) return;
      wTruoc = innerWidth; hTruoc = innerHeight;
      scrollYCu = -1; dichCu = -1; dichBot = null; vungChai = null;
      if (kd) doiCoKhung(); else canh?.doiCo();
    };
    addEventListener("resize", doiCo);

    return () => {
      huy = true;
      anhKhung.forEach((b) => b?.close());
      cancelAnimationFrame(raf);
      io.disconnect();
      ioTai.disconnect();
      ioGlb?.disconnect();
      removeEventListener("scroll", thuNapGlb);
      suKien.forEach((t) => removeEventListener(t, kichHoat));
      removeEventListener("load", khiTaiXong);
      clearTimeout(henRanh);
      removeEventListener("resize", doiCo);
      removeEventListener("scroll", khiCuon);
      removeEventListener("touchstart", khiCham);
      removeEventListener("touchend", khiTha);
      removeEventListener("touchcancel", khiTha);
      canh?.huy();
    };
  }, [cheDo, cfg, botNuoc, glb, xoay, xoayMuot, rutNap, nhoGiot, phatDoan]);

  if (cheDo === "tinh") return <BanTinh cfg={cfg} id={id} botNuoc={bn} veNut={veNut} />;
  const nutKet = cfg.khoi.find((k) => k.id === "ket")?.nut ?? [];
  // Chế độ video: mỗi điểm nghỉ cách nhau ~75% chiều cao màn hình (9 điểm nghỉ + quãng dư cuối), khối ngắn hơn hẳn chuỗi ảnh khung
  const thapDienThoai = cheDo === "video" || (cheDo === "cho" && !!cfg.video_dien_thoai?.bat);

  return (
    <section ref={doan} id={id} aria-label="LOPOE Better Balance" data-bot-nuoc-bat={bn ? "1" : undefined} data-che-do={cheDo} className={`relative ${thapDienThoai ? "h-[745vh]" : "h-[1600vh]"} md:h-[1500vh] bg-lopoe-nen`}>
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <canvas ref={canvas} aria-hidden="true" className={`absolute inset-0 w-full h-full block transition-opacity duration-700 ${daTai ? "opacity-100" : "opacity-0"}`} />
        {cheDo === "video" && (
          // isolate: thứ tự lớp bên trong (video dưới, ảnh tĩnh nền, ảnh phủ) không lấn lên lớp chữ phía sau
          <div aria-hidden="true" className="absolute inset-0 isolate pointer-events-none">
            {/* 2 video ở dưới cùng, luôn hiện về mặt CSS, chỉ bị ảnh tĩnh che (xem phat-video.ts) */}
            <video ref={videoLui} muted playsInline preload="auto" tabIndex={-1} className="absolute inset-0 z-[1] w-full h-full object-cover" />
            <video ref={videoToi} muted playsInline preload="auto" tabIndex={-1} className="absolute inset-0 z-[1] w-full h-full object-cover" />
            {/* eslint-disable @next/next/no-img-element */}
            <img ref={anhNen} alt="" data-video-nen className="absolute inset-0 z-[3] w-full h-full object-cover opacity-0 transition-opacity duration-500" />
            <img ref={anhPhu} alt="" className="absolute inset-0 z-[4] w-full h-full object-cover opacity-0" />
            {/* eslint-enable @next/next/no-img-element */}
          </div>
        )}
        {/* Ảnh tĩnh bộ 3 trong lúc tải cảnh 3D, cùng vị trí với khung đầu của cảnh */}
        <div aria-hidden="true" className={`absolute inset-x-0 bottom-[33vh] md:bottom-[18vh] flex items-end justify-center gap-[3vw] md:gap-[6.5vw] transition-opacity duration-700 ${daTai ? "opacity-0" : "opacity-100"}`}>
          {/* eslint-disable @next/next/no-img-element */}
          <img src={cfg.tai_san.sua_rua_mat} alt="" width={366} height={989} loading="lazy" decoding="async" className="h-[33vh] md:h-[47vh] w-auto" />
          <span className="relative flex flex-col items-center">
            {/* Ảnh nắp gồm cả ống nhỏ giọt: chỉ lộ phần nắp (365/1227 chiều cao), ống nằm sau thân */}
            <span className="block overflow-hidden h-[12.2vh] md:h-[17.3vh]">
              <img src={cfg.tai_san.ampoule_nap} alt="" width={294} height={975} loading="lazy" decoding="async" className="h-[32.5vh] md:h-[46.2vh] w-auto" />
            </span>
            <img src={cfg.tai_san.ampoule_than} alt="" width={294} height={654} loading="lazy" decoding="async" className="h-[21.8vh] md:h-[31vh] w-auto -mt-[0.3vh]" />
          </span>
          <img src={cfg.tai_san.kem_duong} alt="" width={368} height={980} loading="lazy" decoding="async" className="h-[33vh] md:h-[47vh] w-auto" />
          {/* eslint-enable @next/next/no-img-element */}
        </div>
        {hienFps && <div ref={oFps} data-fps aria-hidden="true" className="absolute left-2 top-2 z-10 rounded bg-den/70 px-2 py-1 font-mono text-[11px] text-trang pointer-events-none" />}
        <div ref={lop} className="absolute inset-0 pointer-events-none">
          <div data-mo-dau className="absolute left-0 right-0 top-[8vh] md:top-[9vh] text-center px-6">
            <p className="m-0 mb-1.5 text-[15px] md:text-[17px] text-xam font-medium">{cfg.mo_dau.nho}</p>
            <h2 className="m-0 text-[34px] md:text-[56px] font-semibold tracking-[-0.015em] leading-[1.07]">{cfg.mo_dau.tieu_de}</h2>
            <p className="m-0 mt-1.5 text-[19px] md:text-[28px] leading-[1.14]">{chuNghieng(cfg.mo_dau.cau)}</p>
            <div className="mt-[18px] flex justify-center items-center gap-3.5 flex-wrap pointer-events-auto">
              {cfg.mo_dau.nut.map((n, i) => veNut(n, i))}
            </div>
          </div>
          {cfg.khoi.map((k) => {
            const kieuBot = !!bn && k.id === "amp-thanh-phan";
            return <KhoiChu key={k.id} k={k} veNut={veNut} botNuoc={kieuBot} nutThem={kieuBot ? nutKet : []} />;
          })}
          {bn && <LopBotNuoc cfg={cfg} bn={bn} />}
          <div data-nhom-nhan="srm">{cfg.thanh_phan.sua_rua_mat.map((t) => <NhanThanhPhan key={t.ten} ten={t.ten} loi={t.loi} giua />)}</div>
          {/* GLB (đang tắt): chuỗi khung GLB chụp sẵn còn hạt 3D + đường kẻ nên giữ nhãn cũ; còn lại dùng danh sách mới */}
          {!bn && glb && <div data-nhom-nhan="amp">{cfg.thanh_phan.ampoule.map((t) => <NhanThanhPhan key={t.ten} ten={t.ten} loi={t.loi} giua={false} />)}</div>}
          {!bn && !glb && (
            <ul data-nhom-nhan="amp" data-kieu="danh-sach" className="absolute m-0 p-0 list-none left-[47%] right-3 top-[13.5%] md:left-[46vw] md:right-auto md:top-[34vh] md:w-[min(36vw,430px)]">
              {cfg.thanh_phan.ampoule.map((t) => (
                <HoatChatAmp key={t.ten} ten={t.ten} loi={t.loi} anh={cfg.bot_nuoc?.anh?.[t.loai as keyof BotNuoc["anh"]] ?? cfg.anh_thanh_phan[t.loai as keyof CauHinhLopoe3D["anh_thanh_phan"]]} />
              ))}
            </ul>
          )}
          <div data-tien-trinh aria-hidden="true" className="hidden md:grid absolute right-7 top-1/2 -translate-y-1/2 gap-3.5 opacity-0">
            {[tTienTrinh("suaRuaMat"), tTienTrinh("ampoule"), tTienTrinh("kemDuong")].map((t) => (
              <div key={t} data-dong className="flex items-center justify-end gap-2.5 text-[11px] tracking-[0.06em] text-xam">
                {t}
                <i className="relative w-[3px] h-[34px] rounded-sm bg-den/15 overflow-hidden"><span data-vach className="absolute inset-0 bg-den origin-top scale-y-0" /></i>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
