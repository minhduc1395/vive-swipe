import { chuTaiKhung } from "./phat-doan";

/**
 * Khối LOPOE trên điện thoại bằng VIDEO (BOD 06/12, sau khi chuỗi ảnh khung giật và bản "phát theo đoạn" hỏng trên iPhone thật).
 *
 * Nguyên tắc (như các trang sản phẩm của Apple trên điện thoại):
 * - Trang cuộn hoàn toàn theo trình duyệt: không đổi vị trí cuộn bằng mã, không chặn sự kiện chạm, không phụ thuộc sự kiện chạm.
 * - Khối dính (position: sticky) chia thành các ĐIỂM NGHỈ theo vị trí cuộn. Sang điểm nghỉ kế thì phát 1 video ngắn dựng sẵn
 *   (H.264, giải mã bằng phần cứng của máy, chạy theo thời gian như video thường) rồi đứng ở ảnh tĩnh của điểm nghỉ đó.
 * - Đang phát thì không nhận tín hiệu cuộn; phát xong mới xét điểm nghỉ kế. Cuộn vọt qua nhiều điểm nghỉ thì chuyển mờ thẳng tới nơi.
 * - Video không phát được (Chế độ nguồn điện thấp của iPhone chặn tự phát, máy không có bộ giải mã, mạng chưa tải kịp):
 *   chuyển mờ giữa các ảnh tĩnh, chữ vẫn chạy. Khối luôn đổi theo cuộn, không bao giờ đứng im.
 */
export type NhanVideo = { srm: (number[] | 0)[]; amp: (number[] | 0)[] };
export type KeVideo = {
  fps: number;
  /** điểm nghỉ: p = tiến trình cảnh, chu = tiến trình chữ khi khác mốc tự nhiên */
  moc: { p: number; chu?: number }[];
  /** đoạn c đi từ điểm nghỉ c tới c + 1: T giây, p và vị trí nhãn của từng hình trong video */
  doan: { T: number; p: number[]; nhan: NhanVideo[] }[];
};

/**
 * Điểm nghỉ đích theo vị trí cuộn. s = quãng đã cuộn trong khối tính theo "bước" (0 = điểm nghỉ đầu, soMoc − 1 = điểm nghỉ cuối).
 * Có vùng trễ: phải đi quá `tre` bước (> 0,5) mới sang điểm nghỉ kế, nên đứng lưng chừng giữa 2 điểm nghỉ không bị nhảy qua nhảy lại.
 */
export function mocDich(c: number, s: number, soMoc: number, tre = 0.55): number {
  let t = Math.max(0, Math.min(soMoc - 1, c));
  while (t < soMoc - 1 && s >= t + tre) t++;
  while (t > 0 && s <= t - tre) t--;
  return t;
}

/** Điểm nghỉ khi vào khối không qua chuyển động (mở trang giữa khối, quay lại khối): gần vị trí cuộn nhất. */
export const mocGanNhat = (s: number, soMoc: number) => Math.max(0, Math.min(soMoc - 1, Math.round(s)));

/** Hình thứ mấy của đoạn (0..N) ứng với thời gian video t giây; đoạn ngược đọc bảng từ cuối về đầu. */
export function hinhTaiGiay(t: number, fps: number, soHinh: number, nguoc: boolean): number {
  const j = Math.max(0, Math.min(soHinh - 1, Math.round(t * fps)));
  return nguoc ? soHinh - 1 - j : j;
}

export type ThamSoVideo = {
  elDoan: HTMLElement;
  /**
   * Thứ tự lớp từ dưới lên: 2 thẻ video → ảnh tĩnh nền (điểm nghỉ đang đứng) → ảnh phủ (dùng khi chuyển mờ).
   * Video luôn "hiện" về mặt CSS (không opacity 0, không display none) và chỉ bị ảnh tĩnh che: Safari trên iPhone tạm dừng
   * video tự phát khi nó không hiển thị, nên muốn lộ video thì làm mờ ảnh tĩnh bên trên chứ không bật tắt chính thẻ video.
   */
  nen: HTMLImageElement;
  phu: HTMLImageElement;
  /** 2 thẻ video: [0] cho đoạn đi tới, [1] cho đoạn đi lui */
  video: [HTMLVideoElement, HTMLVideoElement];
  thuMuc: string;
  ke: string;
  /** số bước cuộn dư sau điểm nghỉ cuối (khối còn dính, đứng ở hình kết) */
  duCuoi: number;
  tre: number;
  /** đổi tiến trình cảnh sang tiến trình chữ (mốc yaml đã nới đoạn 4 hoạt chất) */
  pChuTuCanh: (pc: number) => number;
  capNhatChu: (pChu: number, pc: number) => void;
  datNhan: (n: NhanVideo) => void;
  khiCoHinh: () => void;
};

type TrangThai = {
  bat: true; san: boolean; c: number; so: number;
  dang: { tu: number; den: number; kieu: "video" | "mo" } | null;
  dinhDang: "mp4" | "webm" | null; daTai: number; loiPhat: number; tatVideo: boolean; moKhoa: number;
};

const MO_MS = 450; // chuyển mờ giữa 2 ảnh tĩnh
const CHO_HINH_MS = 900; // quá chừng này mà video chưa ra hình thì chuyển mờ thay
const LOI_TOI_DA = 2; // số lần liên tiếp video không phát được thì thôi dùng video trong phiên này

export function chayVideo(o: ThamSoVideo): () => void {
  const { elDoan, nen, phu, video } = o;
  let huy = false, hien = false, raf = 0, ke: KeVideo | null = null, daBatDauTai = false;
  // tatVideo: play() hỏng 2 lần liền (thường là iPhone ở Chế độ nguồn điện thấp) → chuyển mờ, tới khi khách chạm mở khoá được.
  // hongNang: có lỗi bất ngờ trong vòng vẽ → bỏ hẳn video trong phiên này.
  let c = 0, daDat = false, loiLienTiep = 0, tatVideo = false, hongNang = false, pChuCu = -1;
  let dang: null | { tu: number; den: number; kieu: "video" | "mo"; v: HTMLVideoElement | null; t0: number; daHien: boolean; xong: boolean } = null;
  const url = new Map<string, string>(); // "toi-3" | "lui-3" → blob URL
  const dangTai = new Set<string>();
  const taiHong = new Map<string, number>(); // đoạn tải lỗi → số lần đã thử (quá 2 lần thì thôi, đoạn đó chuyển mờ)
  const nguon: (string | null)[] = [null, null]; // đoạn đang nạp sẵn trong từng thẻ video
  const tt: TrangThai = { bat: true, san: false, c: 0, so: 0, dang: null, dinhDang: null, daTai: 0, loiPhat: 0, tatVideo: false, moKhoa: 0 };
  const daMo = new Set<HTMLVideoElement>(); // thẻ video đã phát được ít nhất 1 lần
  (window as unknown as { __lopoeVideo?: TrangThai }).__lopoeVideo = tt;

  const thu = document.createElement("video");
  const dinhDang: "mp4" | "webm" | null =
    thu.canPlayType('video/mp4; codecs="avc1.64002A"') ? "mp4" : thu.canPlayType('video/webm; codecs="vp9"') ? "webm" : null;
  tt.dinhDang = dinhDang;
  for (const v of video) {
    // iOS chỉ cho tự phát khi video tắt tiếng và phát ngay trong trang (đặt cả thuộc tính lẫn property: React không ghi thuộc tính muted)
    v.muted = true; v.defaultMuted = true; v.playsInline = true; v.preload = "auto"; v.controls = false; v.loop = false;
    v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", "");
    v.disablePictureInPicture = true;
    v.setAttribute("disableremoteplayback", ""); v.setAttribute("x-webkit-airplay", "deny");
  }

  // Ứng dụng nhúng trình duyệt mà không cho phát trong trang (video bật toàn màn hình): thoát ngay và bỏ video trong phiên này.
  const khiToanManHinh = (e: Event) => {
    const v = e.currentTarget as HTMLVideoElement & { webkitExitFullscreen?: () => void };
    hongNang = true;
    try { v.pause(); v.webkitExitFullscreen?.(); } catch { /* bỏ qua */ }
    if (ke) datThang(mocGanNhat(buoc(), ke.moc.length));
  };
  for (const v of video) v.addEventListener("webkitbeginfullscreen", khiToanManHinh);

  const anhMoc = (k: number) => `${o.thuMuc}/moc-${k}.jpg`;
  const ten = (tu: number, den: number) => (den > tu ? `toi-${tu}` : `lui-${den}`);
  const ghi = () => { tt.san = !!ke && daDat; tt.c = c; tt.so = ke?.moc.length ?? 0; tt.dang = dang ? { tu: dang.tu, den: dang.den, kieu: dang.kieu } : null; tt.daTai = url.size; tt.tatVideo = tatVideo || hongNang; tt.moKhoa = daMo.size; };

  // ───── Tải: bảng kê, ảnh tĩnh các điểm nghỉ, rồi video (đoạn sát điểm nghỉ đang đứng trước) ─────
  const taiDoan = async (t: string) => {
    if (!dinhDang || url.has(t) || dangTai.has(t) || huy) return;
    dangTai.add(t);
    try {
      const r = await fetch(`${o.thuMuc}/${t}.${dinhDang}`);
      if (!r.ok) throw new Error(String(r.status));
      const b = await r.blob();
      if (!huy) url.set(t, URL.createObjectURL(new Blob([b], { type: dinhDang === "mp4" ? "video/mp4" : "video/webm" })));
    } catch { taiHong.set(t, (taiHong.get(t) ?? 0) + 1); /* thiếu video thì chuyển mờ */ }
    dangTai.delete(t);
    napSan();
  };
  const thuTuTai = () => {
    const n = (ke?.moc.length ?? 1) - 1, ra: string[] = [];
    for (let d = 0; d < n; d++) for (const k of [c + d, c - 1 - d]) if (k >= 0 && k < n) ra.push(`toi-${k}`, `lui-${k}`);
    return ra;
  };
  let dangChayTai = false;
  const taiVideo = async () => {
    // máy không phát được định dạng nào: không tải video, cả khối chạy bằng chuyển mờ ảnh tĩnh
    if (dangChayTai || !dinhDang) return;
    dangChayTai = true;
    const luong = async () => {
      while (!huy && !hongNang) {
        const t = thuTuTai().find((x) => !url.has(x) && !dangTai.has(x) && (taiHong.get(x) ?? 0) < 2);
        if (!t) break;
        await taiDoan(t);
      }
    };
    await Promise.all([luong(), luong()]);
    dangChayTai = false;
  };
  /** Nạp sẵn đoạn đi tới và đi lui của điểm nghỉ đang đứng vào 2 thẻ video để lúc cần phát không phải chờ. */
  /**
   * Phát thử rồi dừng ngay 1 thẻ video đang nằm khuất dưới ảnh tĩnh: làm nóng bộ giải mã để lúc cần là có hình liền,
   * và nếu gọi trong lúc khách chạm thì trình duyệt cho thẻ đó phát theo lệnh về sau (iPhone ở Chế độ nguồn điện thấp).
   * Bị từ chối thì thôi, không tính là lỗi.
   */
  const moi = (v: HTMLVideoElement) => {
    if (huy || hongNang || !v.getAttribute("src") || dang?.v === v || !v.paused) return;
    let p: Promise<void> | undefined;
    try { p = v.play(); } catch { return; }
    if (!p || typeof p.then !== "function") return;
    p.then(() => {
      if (huy) return;
      daMo.add(v);
      if (dang?.v !== v) { try { v.pause(); v.currentTime = 0; } catch { /* bỏ qua */ } }
      if (tatVideo) { tatVideo = false; loiLienTiep = 0; }
    }).catch(() => undefined);
  };
  const napSan = () => {
    if (!ke || dang || hongNang) return;
    const n = ke.moc.length;
    [c < n - 1 ? ten(c, c + 1) : null, c > 0 ? ten(c, c - 1) : null].forEach((t, i) => {
      const u = t ? url.get(t) : undefined;
      if (!t || !u || nguon[i] === t) return;
      nguon[i] = t;
      video[i].src = u;
      try { video[i].load(); } catch { /* bỏ qua */ }
      moi(video[i]);
    });
  };
  const giaiMa = (el: HTMLImageElement, src: string) => {
    if (el.getAttribute("src") !== src) el.src = src;
    return (el.decode ? el.decode() : Promise.resolve()).catch(() => undefined);
  };
  const batDauTai = async () => {
    if (daBatDauTai) return;
    daBatDauTai = true;
    try {
      const r = await fetch(o.ke);
      if (!r.ok) throw new Error(String(r.status));
      ke = (await r.json()) as KeVideo;
    } catch {
      // mạng chập chờn: thử lại sau 3 giây (khối vẫn hiện ảnh bộ 3 và chữ mở đầu trong lúc chờ)
      daBatDauTai = false;
      if (!huy) setTimeout(() => { if (!huy) void batDauTai(); }, 3000);
      return;
    }
    if (huy) return;
    datThang(mocGanNhat(buoc(), ke.moc.length));
    // ảnh tĩnh của mọi điểm nghỉ (nhẹ) tải trước để chuyển mờ luôn sẵn
    ke.moc.forEach((_, k) => { const a = new Image(); a.decoding = "async"; a.src = anhMoc(k); });
    void taiVideo();
  };

  // ───── Vị trí cuộn → bước ─────
  const buoc = () => {
    const r = elDoan.getBoundingClientRect(), n = ke?.moc.length ?? 2;
    const quang = Math.max(1, r.height - innerHeight);
    return (-r.top / quang) * (n - 1 + o.duCuoi);
  };

  // ───── Chữ và nhãn ─────
  const chuMoc = (k: number) => ke!.moc[k].chu ?? o.pChuTuCanh(ke!.moc[k].p);
  const nhanMoc = (k: number): NhanVideo => (k < ke!.doan.length ? ke!.doan[k].nhan[0] : ke!.doan[k - 1].nhan[ke!.doan[k - 1].nhan.length - 1]);
  const veChuMoc = (k: number) => { pChuCu = chuMoc(k); o.capNhatChu(pChuCu, ke!.moc[k].p); o.datNhan(nhanMoc(k)); };
  /** Chữ và nhãn tại hình i của đoạn d (đoạn giữa điểm nghỉ d và d + 1). */
  const veChuHinh = (d: number, i: number) => {
    const D = ke!.doan[d], pc = D.p[i];
    const pChu = chuTaiKhung(o.pChuTuCanh(pc), [o.pChuTuCanh(ke!.moc[d].p), o.pChuTuCanh(ke!.moc[d + 1].p)], [chuMoc(d), chuMoc(d + 1)]);
    if (Math.abs(pChu - pChuCu) > 1e-5) { pChuCu = pChu; o.capNhatChu(pChu, pc); }
    o.datNhan(D.nhan[i]);
  };

  // ───── Hình ─────
  let daCoHinh = false;
  /** Đứng thẳng ở điểm nghỉ k, không chuyển động (lần đầu, hoặc quay lại khối). */
  const datThang = (k: number) => {
    c = k; dang = null; daDat = true;
    for (const v of video) { try { v.pause(); } catch { /* bỏ qua */ } }
    phu.style.transition = "none"; phu.style.opacity = "0";
    void giaiMa(nen, anhMoc(k)).then(() => {
      if (huy) return;
      if (daCoHinh) nen.style.transition = "none"; // lần đầu: hiện dần theo lớp CSS sẵn có
      nen.style.opacity = "1";
      if (!daCoHinh) { daCoHinh = true; o.khiCoHinh(); }
    });
    veChuMoc(k);
    napSan();
    ghi();
  };
  const ketThuc = (den: number) => {
    c = den; dang = null;
    veChuMoc(den);
    // chờ ảnh tĩnh che kín video vừa phát rồi mới đổi nguồn của nó sang đoạn kế
    setTimeout(() => { if (!huy) napSan(); }, 200);
    void taiVideo();
    ghi();
  };
  /** Chuyển mờ từ ảnh tĩnh đang đứng sang ảnh tĩnh của điểm nghỉ `den`. */
  const chuyenMo = (tu: number, den: number, time: number) => {
    const d = { tu, den, kieu: "mo" as const, v: null, t0: time, daHien: true, xong: false };
    dang = d;
    // ảnh phủ giữ hình cũ, ảnh nền đổi sang hình mới bên dưới, rồi ảnh phủ mờ dần
    void giaiMa(phu, anhMoc(tu)).then(() => {
      if (huy || dang !== d) return;
      phu.style.transition = "none"; phu.style.opacity = "1";
      return giaiMa(nen, anhMoc(den));
    }).then(() => {
      if (huy || dang !== d) return;
      nen.style.transition = "none"; nen.style.opacity = "1";
      d.t0 = performance.now();
      phu.style.transition = `opacity ${MO_MS}ms ease`;
      requestAnimationFrame(() => { phu.style.opacity = "0"; });
      setTimeout(() => { if (!huy && dang === d) d.xong = true; }, MO_MS + 40);
    });
    ghi();
  };
  const hongVideo = (d: NonNullable<typeof dang>, time: number) => {
    if (dang !== d || d.kieu !== "video") return;
    loiLienTiep++; tt.loiPhat++;
    if (loiLienTiep >= LOI_TOI_DA) tatVideo = true;
    try { d.v?.pause(); } catch { /* bỏ qua */ }
    // ảnh tĩnh vẫn đang che video (chỉ mờ đi khi video đã có hình) nên không lộ gì; chuyển mờ sang ảnh tĩnh đích
    chuyenMo(d.tu, d.den, time);
  };
  const phatVideo = (tu: number, den: number, time: number) => {
    const t = ten(tu, den), i = den > tu ? 0 : 1, v = video[i], u = url.get(t);
    if (!u || tatVideo || hongNang) { chuyenMo(tu, den, time); return; }
    if (nguon[i] !== t) { nguon[i] = t; v.src = u; }
    const d = { tu, den, kieu: "video" as const, v, t0: time, daHien: false, xong: false };
    dang = d;
    v.style.zIndex = "2"; video[1 - i].style.zIndex = "1";
    v.playbackRate = 1;
    try { v.currentTime = 0; } catch { /* chưa có dữ liệu: play() sẽ bắt đầu từ 0 */ }
    const p = v.play();
    if (p && typeof p.catch === "function") p.catch(() => hongVideo(d, performance.now()));
    ghi();
  };

  const khung = (time: number) => {
    if (huy) return;
    try { buocKhung(time); } catch {
      // có gì bất ngờ (trình duyệt lạ): bỏ video, đứng ở ảnh tĩnh theo vị trí cuộn; khối vẫn đổi theo cuộn bằng chuyển mờ
      hongNang = true;
      if (ke) datThang(mocGanNhat(buoc(), ke.moc.length));
    }
    if (hien) raf = requestAnimationFrame(khung);
  };
  const buocKhung = (time: number) => {
    if (ke && daDat) {
      const n = ke.moc.length, d = dang;
      if (d && d.kieu === "video" && d.v) {
        const v = d.v, doanSo = Math.min(d.tu, d.den), D = ke.doan[doanSo], nguoc = d.den < d.tu;
        if (!d.daHien) {
          // video đã thật sự chạy (có hình): hiện đè lên ảnh tĩnh. Hình đầu của video trùng ảnh tĩnh nên không thấy chỗ nối.
          if (v.currentTime > 0.001 && !v.paused && v.readyState >= 2) {
            d.daHien = true;
            nen.style.transition = "opacity 90ms linear"; nen.style.opacity = "0";
          } else if (time - d.t0 > CHO_HINH_MS) hongVideo(d, time);
        } else {
          loiLienTiep = 0;
          veChuHinh(doanSo, hinhTaiGiay(v.currentTime, ke.fps, D.p.length, nguoc));
          // khách đã cuộn xa hơn 1 điểm nghỉ: chạy nhanh gấp đôi cho kịp
          const xa = Math.abs(mocDich(d.den, buoc(), n, o.tre) - d.den) >= 1;
          const tocDo = xa ? 2 : 1;
          if (v.playbackRate !== tocDo) { try { v.playbackRate = tocDo; } catch { /* bỏ qua */ } }
          if (!d.xong && (v.ended || v.currentTime >= (v.duration || D.T) - 0.02 || time - d.t0 > (D.T + 2.5) * 1000)) {
            d.xong = true;
            // ảnh tĩnh (đang ẩn) đổi sang hình của điểm nghỉ đích rồi hiện lại đè lên hình cuối của video (2 hình trùng nhau)
            void giaiMa(nen, anhMoc(d.den)).then(() => {
              if (huy || dang !== d) return;
              nen.style.transition = "opacity 120ms linear"; nen.style.opacity = "1";
              ketThuc(d.den);
            });
          }
        }
      } else if (d && d.kieu === "mo") {
        // chuyển mờ: 2 điểm nghỉ liền nhau thì chữ và nhãn vẫn chạy theo bảng của đoạn; nhảy xa thì đổi chữ giữa chừng
        const u = Math.max(0, Math.min(1, (performance.now() - d.t0) / MO_MS));
        if (Math.abs(d.den - d.tu) === 1) {
          const doanSo = Math.min(d.tu, d.den), N = ke.doan[doanSo].p.length;
          const i = Math.round(u * (N - 1));
          veChuHinh(doanSo, d.den < d.tu ? N - 1 - i : i);
        } else if (u >= 0.5) veChuMoc(d.den);
        if (d.xong) ketThuc(d.den);
      } else {
        const t = mocDich(c, buoc(), n, o.tre);
        if (t !== c) {
          if (Math.abs(t - c) === 1) phatVideo(c, t, time);
          else chuyenMo(c, t, time);
        }
      }
      ghi();
    }
  };

  // Khách chạm vào trang (không phải vuốt cuộn): thử mở khoá 2 thẻ video. Chỉ nghe thụ động, không chặn, không đụng tới việc cuộn.
  const khiCham = () => { for (const v of video) moi(v); };
  const SU_KIEN = ["touchend", "click"] as const;
  for (const e of SU_KIEN) window.addEventListener(e, khiCham, { passive: true, capture: true });

  const io = new IntersectionObserver(([e]) => {
    const truoc = hien;
    hien = e.isIntersecting;
    if (hien && !truoc) {
      // quay lại khối: đứng thẳng ở điểm nghỉ ứng với chỗ đang cuộn
      if (ke && !dang) { const k = mocGanNhat(buoc(), ke.moc.length); if (k !== c) datThang(k); }
      raf = requestAnimationFrame(khung);
    }
  });
  io.observe(elDoan);
  const ioTai = new IntersectionObserver(([e]) => { if (e.isIntersecting) { void batDauTai(); ioTai.disconnect(); } }, { rootMargin: "150% 0px" });
  ioTai.observe(elDoan);

  return () => {
    huy = true;
    cancelAnimationFrame(raf);
    io.disconnect();
    ioTai.disconnect();
    for (const e of SU_KIEN) window.removeEventListener(e, khiCham, { capture: true });
    for (const v of video) v.removeEventListener("webkitbeginfullscreen", khiToanManHinh);
    for (const v of video) { try { v.pause(); v.removeAttribute("src"); v.load(); } catch { /* bỏ qua */ } }
    url.forEach((u) => URL.revokeObjectURL(u));
  };
}
