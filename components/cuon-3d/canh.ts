/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Cảnh three.js của khối cuộn 3D LOPOE (W054). Port từ design/lopoe-3d/index.html.
 * Không chứa chữ: chữ là HTML (components/cuon-3d/CuonLopoe3D.tsx). Cảnh chỉ nhận tiến trình p (0→1).
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { ChaiGlb } from "./glb";

type TuThe = { x: number; y: number; s: number; ry: number; rz: number; z: number; o: number };
type Khoa = [number, TuThe, TuThe | null];

const kep = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const muot = (t: number) => t * t * (3 - 2 * t);
const seg = (p: number, a: number, b: number) => muot(kep((p - a) / (b - a)));
const T = (x: number, y: number, s = 1, ry = 0, rz = 0, z = 0, o = 1): TuThe => ({ x, y, s, ry, rz, z, o });
const K = (p: number, d: TuThe, m?: TuThe): Khoa => [p, d, m ?? null];
const tuDong = (s: TuThe) => T(s.x * 0.32, 0.32 + s.y * 0.42, s.s * 0.72, s.ry, s.rz, s.z, s.o);

const BO3 = {
  srm: [T(-0.3, -0.16, 1, 0.18, 0), T(-0.56, -0.02, 0.7, 0.18, 0)] as const,
  amp: [T(0, -0.2, 1, 0, 0), T(0, -0.06, 0.7, 0, 0)] as const,
  kem: [T(0.3, -0.16, 1, -0.18, 0), T(0.56, -0.02, 0.7, -0.18, 0)] as const,
};
const AMP_CUOI = [{ ...BO3.amp[0], ry: Math.PI * 4 }, { ...BO3.amp[1], ry: Math.PI * 4 }] as const;

/** Kịch bản: mốc giống design/lopoe-3d (xem chú thích trong file đó). */
export const KHOA: Record<"srm" | "amp" | "kem", Khoa[]> = {
  srm: [
    K(0, ...BO3.srm), K(0.045, ...BO3.srm),
    K(0.075, T(-0.42, -0.02, 1.32, -0.2, 0.08)),
    K(0.155, T(-0.4, 0.02, 1.32, 0.22, -0.04)),
    K(0.185, T(0, -0.04, 1.2, 0, 0)),
    K(0.27, T(0, 0, 1.2, 0, 0)),
    K(0.3, T(0.42, -0.02, 1.3, -0.2, -0.24)),
    K(0.37, T(0.44, 0.02, 1.3, 0.2, -0.18)),
    K(0.42, T(1.1, 1.0, 0.8, 0.5, -0.9, -1, 0), T(1.6, 1.6, 0.6, 0.5, -0.9, -1, 0)),
    K(0.87, T(1.1, 1.0, 0.8, 0.5, -0.9, -1, 0), T(1.6, 1.6, 0.6, 0.5, -0.9, -1, 0)),
    K(0.94, ...BO3.srm), K(1, ...BO3.srm),
  ],
  amp: [
    K(0, ...BO3.amp), K(0.045, ...BO3.amp),
    K(0.075, T(0, -0.5, 0.5, 0, 0, -6, 0), T(0, -0.3, 0.4, 0, 0, -6, 0)),
    K(0.36, T(0.3, -1.6, 1.3, -1.6, 0, 0, 0), T(0, -1.6, 0.9, -1.6, 0, 0, 0)),
    K(0.37, T(0.3, -1.6, 1.3, -1.6, 0, 0, 1), T(0, -1.6, 0.9, -1.6, 0, 0, 1)),
    K(0.42, T(0.3, -0.03, 1.3, 0, 0), T(0, 0.04, 0.8, 0, 0)),
    K(0.5, T(0.3, -0.01, 1.3, 0, 0), T(0, 0.05, 0.8, 0, 0)),
    K(0.53, T(-0.42, -0.02, 1.3, -0.5, 0), T(-0.38, 0.26, 0.8, -0.5, 0)),
    K(0.62, T(-0.42, 0.01, 1.3, 0.5, 0), T(-0.38, 0.28, 0.8, 0.5, 0)),
    K(0.65, T(0, -0.06, 1.5, 0, 0)),
    K(0.72, T(0, -0.04, 1.5, Math.PI * 2, 0)),
    K(0.77, T(-0.6, 0.1, 0.4, Math.PI * 3, 0, -8, 0)),
    K(0.87, T(-0.6, 0.1, 0.4, Math.PI * 3, 0, -8, 0)),
    K(0.94, ...AMP_CUOI), K(1, ...AMP_CUOI),
  ],
  kem: [
    K(0, ...BO3.kem), K(0.045, ...BO3.kem),
    K(0.075, T(0.65, -0.5, 0.6, -0.6, 0.3, -5, 0), T(1.2, -0.5, 0.5, -0.6, 0.3, -5, 0)),
    K(0.715, T(0.05, 1.6, 1.2, 0, 0.9, 0, 0), T(-0.25, 1.7, 0.8, 0, 0.9, 0, 0)),
    K(0.72, T(0.05, 1.6, 1.2, 0, 0.9, 0, 1), T(-0.25, 1.7, 0.8, 0, 0.9, 0, 1)),
    K(0.745, T(0.05, 0.09, 1.2, 0, 0.42), T(-0.25, 0.24, 0.8, 0, 0.42)),
    K(0.758, T(0.05, 0.2, 1.2, 0, 0.6), T(-0.25, 0.33, 0.8, 0, 0.6)),
    K(0.77, T(0.05, 0.18, 1.2, 0, 0.55), T(-0.25, 0.3, 0.8, 0, 0.5)),
    K(0.87, T(0.05, 0.2, 1.2, 0, 0.58), T(-0.25, 0.32, 0.8, 0, 0.53)),
    K(0.94, ...BO3.kem), K(1, ...BO3.kem),
  ],
};

/**
 * W072 phần B (#127): tư thế chai ampoule khi bật bọt nước. Trong đoạn 4 hoạt chất (cảnh 0,53–0,62) chai đứng giữa,
 * rồi dời sang 1/3 trái (x = 29% bề rộng) và thu còn 70% (1,3 → 0,91), hạ xuống dưới cột chữ; không xoay (ry = rz = 0).
 * Điện thoại (three.js khi ép ?ba-chieu): giữ chỗ cũ, chỉ bỏ xoay.
 */
const AMP_BOT_DAU = T(0, -0.02, 1.3, 0, 0), AMP_BOT_CUOI = T(-0.42, -0.27, 0.91, 0, 0), AMP_BOT_DT = T(-0.38, 0.26, 0.8, 0, 0);
const khoaBotNuoc = (goc: Khoa[]): Khoa[] => goc.flatMap((k): Khoa[] => {
  if (k[0] === 0.53) return [K(0.53, AMP_BOT_DAU, AMP_BOT_DT), K(0.557, AMP_BOT_CUOI, AMP_BOT_DT)];
  if (k[0] === 0.62) return [K(0.62, AMP_BOT_CUOI, AMP_BOT_DT)];
  return [k];
});
export const KHOA_AMP_BOT_NUOC: Khoa[] = khoaBotNuoc(KHOA.amp);

/**
 * BOD 06/12 ("bỏ hiệu ứng nhỏ giọt, chỉ xoay hình chai một cách tự nhiên"): kịch bản chai ampoule khi KHÔNG nhấc nắp, nhỏ giọt.
 * KHOA.amp để chai đứng yên (ry = 0) ở cảnh 0,42 → 0,5 cho nắp nhấc; ở đây chai đóng nắp xoay chậm qua mặt trước
 * (−0,5 → +0,5 rad, đúng mặt trước ở ~0,46 là điểm nghỉ của điện thoại), giữ góc khi trượt sang trái, rồi xoay ngược lại
 * trong đoạn 4 hoạt chất (đổi dấu ry ở 0,53 và 0,62) để không đổi chiều gấp. Vị trí, cỡ và các mốc khác giữ nguyên.
 */
const RY_XOAY: Record<number, number> = { 0.42: -0.5, 0.5: 0.5, 0.53: 0.5, 0.62: -0.5 };
export const KHOA_AMP_XOAY: Khoa[] = KHOA.amp.map((k): Khoa => {
  const ry = RY_XOAY[k[0]];
  return ry === undefined ? k : [k[0], { ...k[1], ry }, k[2] ? { ...k[2], ry } : null];
});
const KHOA_AMP_XOAY_BOT_NUOC: Khoa[] = khoaBotNuoc(KHOA_AMP_XOAY);

export function noiSuy(keys: Khoa[], p: number, dt: boolean): TuThe {
  const lay = (k: Khoa) => (dt ? k[2] ?? tuDong(k[1]) : k[1]);
  if (p <= keys[0][0]) return lay(keys[0]);
  for (let i = 1; i < keys.length; i++) {
    if (p <= keys[i][0]) {
      const a = lay(keys[i - 1]), b = lay(keys[i]);
      const t = muot((p - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0] || 1));
      const r = {} as TuThe;
      for (const k of Object.keys(a) as (keyof TuThe)[]) r[k] = a[k] + (b[k] - a[k]) * t;
      return r;
    }
  }
  return lay(keys[keys.length - 1]);
}

/** Tư thế chai ampoule tại tiến trình cảnh p (botNuoc: kịch bản đoạn bọt nước; nhoGiot: kịch bản cũ có nhấc nắp, nhỏ giọt). */
export const tuTheAmp = (p: number, botNuoc: boolean, dienThoai: boolean, nhoGiot = false): TuThe =>
  noiSuy(nhoGiot ? (botNuoc ? KHOA_AMP_BOT_NUOC : KHOA.amp) : botNuoc ? KHOA_AMP_XOAY_BOT_NUOC : KHOA_AMP_XOAY, p, dienThoai);

export type LoaiHat = "thua" | "sen" | "phan-tu" | "rau-ma" | "xoan";
export interface TaiSan { ampoule_than: string; ampoule_nap: string; ampoule_co: string; giot: string; sua_rua_mat: string; kem_duong: string }
/** W073: đường dẫn GLB (null = giữ ảnh phẳng). Chỉ nạp khi gọi canh.napGlb() (CuonLopoe3D gọi khi khách đã cuộn tới gần khối). */
export interface TaiSanGlb { ampoule: string | null; srm: string | null; kem: string | null }
export interface ViTriNhan { x: number; y: number; o: number }
/**
 * #175: chuỗi ảnh xoay thân ampoule (thu_muc, so ảnh). Ảnh 0 dùng ngay; còn lại chỉ nạp khi gọi canh.napXoay().
 * #180 (bộ ảnh v6): thanMo = thân mở nắp, không ống (dùng khi nắp đang nhấc); nap, co = ảnh nắp và cổ chai cùng bộ với chuỗi ảnh.
 */
export interface TaiSanXoayMuot { thuMuc: string; gocTu: number; gocDen: number; buoc: number }
export interface TaiSanXoay { thuMuc: string; so: number; thanMo?: string; nap?: string; co?: string; nhac?: TaiSanNhac; muot?: TaiSanXoayMuot }
/**
 * Bộ ảnh rút nắp v6b (DES 05/12 01:23): `so` ảnh thân ở góc 0 theo độ nhấc (bước j ứng với nhac = j/so; lọ giữ như khung đóng nắp,
 * ống trong dung dịch đi lên dần) + ảnh nắp có ống thủy tinh trong. Nạp lười cùng các ảnh xoay.
 */
export interface TaiSanNhac { thuMuc: string; so: number; nap: string }
/** Bước ảnh rút nắp theo độ nhấc nhac (0..1): 0 = đóng nắp (dùng khung xoay), còn lại j = round(nhac × so) kẹp trong 1..so. */
export const khungNhac = (nhac: number, so: number) => (nhac <= 0 ? 0 : Math.min(so, Math.max(1, Math.round(nhac * so))));
/** Đường dẫn ảnh thân bước j (1..so): <thuMuc>/ampoule-than-nhac-JJ.webp. */
export const anhNhac = (thuMuc: string, j: number) => `${thuMuc}/ampoule-than-nhac-${String(j).padStart(2, "0")}.webp`;
/** #180: trong ảnh nắp v6, cổ nắp và đầu ống nằm cao hơn ảnh nắp cũ 26px (đáy cổ nắp y≈340 thay vì 366). */
export const NAP_V6_CAO_HON_PX = 26;
/** #175: khung ảnh xoay theo góc ry (rad): k = round((ry mod 2π) / 2π × so) mod so. */
export const khungXoay = (ry: number, so: number) => {
  const vong = ((ry % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return Math.round((vong / (Math.PI * 2)) * so) % so;
};
/** #175: đường dẫn ảnh xoay thứ i: <thuMuc>/ampoule-than-AAAA.webp, AAAA = góc × 10 (4 chữ số). */
export const anhXoay = (thuMuc: string, i: number, so: number) => `${thuMuc}/ampoule-than-${String(Math.round((i * 3600) / so)).padStart(4, "0")}.webp`;
/** W083: tổng số khung trong bộ dày từ `gocTu`..`gocDen` với bước `buoc`. */
export const soKhungMuot = (gocTu: number, gocDen: number, buoc: number) => Math.round((gocDen - gocTu) / buoc) + 1;
/** W083: đường dẫn ảnh dày thứ i (0..so-1): <thuMuc>/ampoule-muot-III.webp. */
export const anhXoayMuot = (thuMuc: string, i: number) => `${thuMuc}/ampoule-muot-${String(i).padStart(3, "0")}.webp`;

export interface CapKhungXoay {
  loai: "muot" | "vong";
  iA: number;
  iB: number;
  tiLe: number;
}

/**
 * W083: chọn cặp khung kề nhau (iA, iB) và tỷ lệ trộn `tiLe` (0..1) theo góc `ry` (rad).
 * Khi có `muot` và góc quy về [-180°, 180°) nằm trong [gocTu, gocDen], dùng dải dày (vd -35°..+35° bước 0,5°);
 * ngoài dải dùng bộ 360° (`so` khung) nhưng vẫn giữ phần lẻ để trộn 2 khung kề nhau.
 */
export function chonCapKhungXoay(ry: number, so: number, muot?: { gocTu: number; gocDen: number; buoc: number }): CapKhungXoay {
  const vong = ((ry % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  if (muot) {
    let deg = (vong * 180) / Math.PI;
    if (deg >= 180) deg -= 360;
    if (deg >= muot.gocTu - 1e-6 && deg <= muot.gocDen + 1e-6) {
      const maxIdx = Math.max(0, soKhungMuot(muot.gocTu, muot.gocDen, muot.buoc) - 1);
      const pos = Math.min(maxIdx, Math.max(0, (deg - muot.gocTu) / muot.buoc));
      const iA = Math.min(maxIdx, Math.floor(pos + 1e-9));
      const iB = Math.min(maxIdx, iA + 1);
      const tiLe = iA === iB ? 0 : Math.min(1, Math.max(0, pos - iA));
      return { loai: "muot", iA, iB, tiLe };
    }
  }
  const pos = (vong / (Math.PI * 2)) * so;
  const iA = Math.floor(pos) % so;
  const iB = (iA + 1) % so;
  const tiLe = Math.min(1, Math.max(0, pos - Math.floor(pos)));
  return { loai: "vong", iA, iB, tiLe };
}

export interface Canh {
  /** mieng: miệng chai ampoule trên màn hình (px); chai: hộp bao chai ampoule (px), cho đoạn bọt nước (W072). */
  ve: (p: number, time: number) => { srm: ViTriNhan[]; amp: ViTriNhan[]; mieng: { x: number; y: number }; chai: { x: number; y: number; w: number; h: number } };
  doiCo: () => void;
  huy: () => void;
  /** W073: bắt đầu nạp GLB (gọi nhiều lần chỉ nạp 1 lần; không có opts.glb thì không làm gì). */
  napGlb: () => void;
  /** #175: bắt đầu nạp các ảnh xoay còn lại (gọi nhiều lần chỉ nạp 1 lần; không có opts.xoay thì không làm gì). */
  napXoay: () => void;
}

export function taoCanh(
  canvas: HTMLCanvasElement,
  opts: { taiSan: TaiSan; hatSrm: LoaiHat[]; hatAmp: LoaiHat[]; anhHat?: Partial<Record<LoaiHat, string>>; so1: string; hienSo1?: boolean; giamChuyenDong: boolean; thoiGianTheoP?: boolean; tiLeDiemAnh?: number; anHatAmp?: boolean; hatAmpHtml?: boolean; nhoGiot?: boolean; glb?: TaiSanGlb; xoay?: TaiSanXoay; onSanSang?: () => void },
): Canh {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const nhoGiot = !!opts.nhoGiot;
  const dt0 = window.innerWidth < 768;
  // W073 phần B: tiLeDiemAnh (chỉ khi chụp chuỗi khung, ?ba-chieu=1&chup=1) vẽ đủ điểm ảnh; thường thì điện thoại tối đa 1,5
  renderer.setPixelRatio(opts.tiLeDiemAnh ?? Math.min(window.devicePixelRatio, dt0 ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 10);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envTex: THREE.Texture | null = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  let studioPmrem: THREE.PMREMGenerator | null = null;
  scene.environment = envTex;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xe8d2cc, 0.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(3, 5, 6);
  scene.add(key);

  // Nền mềm đổi màu theo chương
  const nenMat = new THREE.ShaderMaterial({
    uniforms: { uA: { value: new THREE.Color("#F7EEEB") }, uB: { value: new THREE.Color("#F3DED8") }, uC: { value: new THREE.Vector2(0, -0.1) } },
    vertexShader: "varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "varying vec2 vUv; uniform vec3 uA; uniform vec3 uB; uniform vec2 uC; void main(){ vec2 q=vUv*2.-1.; float d=length((q-uC)*vec2(1.,1.25)); vec3 c=mix(uB,uA,smoothstep(.0,1.15,d)); float d2=length(q-vec2(-uC.x*.8,.65)); c=mix(c,vec3(1.),smoothstep(1.1,.0,d2)*.35); gl_FragColor=vec4(c,1.);}",
    depthWrite: false,
  });
  const nen = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), nenMat);
  nen.position.z = -20;
  nen.renderOrder = -1;
  scene.add(nen);

  const datMo = (obj: THREE.Object3D, o: number) => {
    obj.traverse((m: any) => {
      if (!m.material) return;
      for (const mt of Array.isArray(m.material) ? m.material : [m.material]) {
        if (mt.userData.glb) {
          // W073: vật liệu mô hình GLB giữ depthWrite (thủy tinh, ống, nhãn tự che nhau đúng); chỉ bật trong suốt khi đang mờ
          if (mt.userData.goc === undefined) { mt.userData.goc = mt.opacity; mt.userData.trongGoc = mt.transparent; }
          const trong = mt.userData.trongGoc || o < 0.999;
          if (mt.transparent !== trong) { mt.transparent = trong; mt.needsUpdate = true; }
          mt.opacity = mt.userData.goc * o;
          continue;
        }
        if (mt.userData.xoayShader) {
          mt.uniforms.uOpacity.value = o;
          continue;
        }
        if (mt.userData.goc === undefined) { mt.userData.goc = mt.opacity; mt.transparent = true; mt.depthWrite = false; } // vật mờ không ghi depth: tránh đục lỗ thân chai vẽ sau
        mt.opacity = mt.userData.goc * o;
      }
    });
    obj.visible = o > 0.01;
  };

  const taoBong = () => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 128;
    const g = cv.getContext("2d")!;
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(43,43,42,.28)");
    gr.addColorStop(1, "rgba(43,43,42,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    return m;
  };

  const CAO = 2.55;
  const SP: Record<string, { g: THREE.Group; bong?: THREE.Mesh; anh?: THREE.Mesh }> = {};
  const tai = new THREE.TextureLoader();
  const taoTuyp = (ten: string, url: string, tiLe: number) => {
    const g = new THREE.Group();
    const tex = tai.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const anh = new THREE.Mesh(new THREE.PlaneGeometry(CAO * tiLe, CAO), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
    g.add(anh);
    const bong = taoBong();
    bong.scale.set(CAO * tiLe * 1.5, 0.5, 1);
    bong.position.y = -CAO / 2 - 0.02;
    g.add(bong);
    scene.add(g);
    SP[ten] = { g, bong, anh };
  };
  taoTuyp("srm", opts.taiSan.sua_rua_mat, 366 / 989);
  taoTuyp("kem", opts.taiSan.kem_duong, 368 / 980);

  // Ampoule: ảnh thật tách nền, tách 2 mảnh (nắp nhỏ giọt + thân) để nhấc nắp và nhỏ giọt (CĐT 20/11: dùng ảnh giống thật thay mô hình glb tạm)
  const ampG = new THREE.Group();
  scene.add(ampG);
  SP.amp = { g: ampG };
  const NAP: { nhom: THREE.Group | null; giot: THREE.Sprite | null; gon: THREE.Mesh | null } = { nhom: null, giot: null, gon: null };
  let caoThanAmp = CAO * 0.66;
  let caoAmpDong = CAO; // chiều cao chai ảnh khi đóng nắp (thân + phần nắp trên miệng): mô hình GLB chia tỷ lệ theo số này
  const anhAmp: THREE.Mesh[] = []; // 3 ảnh phẳng của chai (thân, cổ, nắp): bỏ khi mô hình GLB nạp xong
  let chaiGlb: ChaiGlb | null = null;
  // #175 + W083: chuỗi ảnh xoay thân ampoule (null = tắt). Hỗ trợ trộn 2 ảnh kề nhau qua ShaderMaterial + chuỗi dày muot.
  const soMuot = opts.xoay?.muot ? soKhungMuot(opts.xoay.muot.gocTu, opts.xoay.muot.gocDen, opts.xoay.muot.buoc) : 0;
  const xoay = opts.xoay ? {
    ...opts.xoay,
    anh: new Array<THREE.Texture | null>(opts.xoay.so).fill(null),
    muotAnh: new Array<THREE.Texture | null>(soMuot).fill(null),
    soMuot,
    daNapVong: 0,
    daNapMuot: 0,
    daNap: 0,
    hien: 0,
    loaiXoay: (opts.xoay.muot ? "muot" : "vong") as "muot" | "vong",
    kA: 0,
    kB: 0,
    tiLe: 0,
    than: null as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null,
    mo: null as THREE.Texture | null,
    dangMo: false,
    // bộ rút nắp v6b: nhacAnh[j - 1] = thân bước j; napNhac = nắp ống thủy tinh trong; napGoc = nắp đóng (đã duyệt); jNhac = bước đang hiện (0 = không)
    nhacAnh: new Array<THREE.Texture | null>(opts.xoay.nhac?.so ?? 0).fill(null), napNhac: null as THREE.Texture | null, napGoc: null as THREE.Texture | null,
    anhNap: null as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null, jNhac: 0, daNapNhac: 0,
  } : null;
  // #180: ry = góc xoay quanh trục Y đang áp vào nhóm của từng sản phẩm (ảnh phẳng luôn = 0), mo = thân đang là ảnh mở nắp
  const ryHien = { srm: 0, amp: 0, kem: 0 };
  const ghiXoay = (k: number | null) => {
    (window as unknown as { __lopoeXoay?: unknown }).__lopoeXoay = {
      bat: !!xoay,
      k,
      so: xoay ? xoay.so : 0,
      daNap: xoay ? xoay.daNap : 0,
      soMuot: xoay ? xoay.soMuot : 0,
      daNapMuot: xoay ? xoay.daNapMuot : 0,
      loaiXoay: xoay ? xoay.loaiXoay : null,
      kA: xoay ? xoay.kA : 0,
      kB: xoay ? xoay.kB : 0,
      tiLe: xoay ? xoay.tiLe : 0,
      mo: !!xoay?.dangMo,
      nhac: xoay ? xoay.jNhac : 0,
      daNapNhac: xoay ? xoay.daNapNhac : 0,
      ry: { ...ryHien },
    };
  };
  let lechOngV6 = 0; // #180: đầu ống của ảnh nắp v6 cao hơn ảnh cũ (đơn vị cảnh), giọt xuất phát cao hơn chừng đó
  ghiXoay(xoay ? 0 : null);
  const caoCoChai = (CAO / 989) * 92; // cổ chai nhô lên (ảnh ampoule-co: 92px), cùng đơn vị DV
  const longMat = () => new THREE.MeshPhysicalMaterial({ color: 0x86afe6, roughness: 0.15, clearcoat: 0.8, envMapIntensity: 1.1, transparent: true, opacity: 0.85, depthWrite: false });
  {
    // Kích thước theo điểm ảnh của bộ ảnh: thân 294×654; cổ chai 294×90; nắp 294×975 (bầu + cổ nắp ảnh thật CĐT chụp 20/11, ống cắt từ ảnh thật IMG_9767, rộng 58px dài 400px),
    // đáy cổ nắp ở y = 365 của ảnh nắp, phần dưới là ống thủy tinh (nằm trong chai khi đóng)
    const DV = CAO / 989; // đơn vị cảnh trên mỗi điểm ảnh (chuẩn theo chiều cao tuýp 989px)
    const rong = 294 * DV, caoThan = 654 * DV, caoNap = 975 * DV, dayCoNap = 365 * DV;
    caoThanAmp = caoThan;
    caoAmpDong = caoThan + dayCoNap;
    const taiAnh = (url: string) => { const t = tai.load(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    // #175: bật ảnh xoay thì ảnh 0000 (mặt trước, cùng khung và điểm chân) thay ảnh thân cũ ngay từ đầu
    const anhThan = xoay ? anhXoay(xoay.thuMuc, 0, xoay.so) : opts.taiSan.ampoule_than;
    const texThanDau = taiAnh(anhThan);
    const thanMat: THREE.Material = xoay
      ? (() => {
          const mat = new THREE.ShaderMaterial({
            uniforms: {
              uTexA: { value: texThanDau },
              uTexB: { value: texThanDau },
              uMix: { value: 0 },
              uOpacity: { value: 1 },
            },
            vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: `
              uniform sampler2D uTexA;
              uniform sampler2D uTexB;
              uniform float uMix;
              uniform float uOpacity;
              varying vec2 vUv;
              void main() {
                vec4 a = texture2D(uTexA, vUv);
                vec4 b = texture2D(uTexB, vUv);
                vec4 c = mix(a, b, uMix);
                c.a *= uOpacity;
                gl_FragColor = c;
                #include <colorspace_fragment>
              }`,
            transparent: true,
            depthWrite: false,
            toneMapped: false,
          });
          mat.userData.xoayShader = true;
          return mat;
        })()
      : new THREE.MeshBasicMaterial({ map: texThanDau, transparent: true, toneMapped: false, depthWrite: false });
    const than = new THREE.Mesh(new THREE.PlaneGeometry(rong, caoThan), thanMat);
    if (xoay) {
      xoay.anh[0] = texThanDau;
      xoay.daNapVong = 1;
      xoay.daNap = xoay.soMuot > 0 ? 1 : 1;
      xoay.than = than as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
      // #180: thân mở nắp nạp cùng lúc khung 0000 để lúc nhấc nắp không chớp
      if (xoay.thanMo) xoay.mo = taiAnh(xoay.thanMo);
      if (xoay.nap) lechOngV6 = NAP_V6_CAO_HON_PX * DV;
    }
    than.position.y = -CAO / 2 + caoThan / 2;
    than.renderOrder = 2;
    ampG.add(than);
    // Cổ chai nhô lên (cắt từ ảnh thật IMG_9765, thuỷ tinh có ren, ảnh 294×100, cổ cao 92px, chồng 8px lên vai chai): nằm sau nắp để cổ nắp che kín khi đóng, lộ ra khi nhấc
    const caoCo = 100 * DV;
    const co = new THREE.Mesh(new THREE.PlaneGeometry(rong, caoCo), new THREE.MeshBasicMaterial({ map: taiAnh(xoay?.co ?? opts.taiSan.ampoule_co), transparent: true, toneMapped: false, depthWrite: false }));
    co.position.y = -CAO / 2 + caoThan - 8 * DV + caoCo / 2;
    co.position.z = -0.02;
    co.renderOrder = 0;
    ampG.add(co);
    const nap = new THREE.Group();
    const anhNap = new THREE.Mesh(new THREE.PlaneGeometry(rong, caoNap), new THREE.MeshBasicMaterial({ map: taiAnh(xoay?.nap ?? opts.taiSan.ampoule_nap), transparent: true, toneMapped: false, depthWrite: false }));
    // Cổ nắp đặt sát miệng chai; ống nằm sau thân chai (thấy mờ qua kính), nhấc nắp thì ống đi theo
    anhNap.position.y = -CAO / 2 + caoThan - 0.015 + dayCoNap - caoNap / 2; // đỉnh ảnh = miệng chai + dayCoNap
    anhNap.position.z = -0.01;
    anhNap.renderOrder = 1;
    nap.add(anhNap);
    ampG.add(nap);
    if (xoay) { xoay.anhNap = anhNap; xoay.napGoc = anhNap.material.map; }
    // Giọt tinh chất: sprite giọt nước trong (giot.webp 128×192), hình thành ở đầu ống rồi rơi vào miệng chai
    const giot = new THREE.Sprite(new THREE.SpriteMaterial({ map: taiAnh(opts.taiSan.giot), transparent: true, depthWrite: false, toneMapped: false }));
    giot.visible = false;
    ampG.add(giot);
    const gon = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 64), new THREE.MeshBasicMaterial({ color: 0x5d8fd6, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
    gon.rotation.x = -Math.PI / 2;
    gon.visible = false;
    ampG.add(gon);
    const bong = taoBong();
    bong.scale.set(rong * 1.5, 0.5, 1);
    bong.position.y = -CAO / 2 - 0.02;
    ampG.add(bong);
    anhAmp.push(than, co, anhNap);
    for (const a of anhAmp) a.userData.anhAmp = true; // #154: đánh dấu để đếm ảnh phẳng còn sót trong cảnh sau khi GLB nạp
    Object.assign(NAP, { nhom: nap, giot, gon });
    SP.amp.bong = bong;
    // Báo sẵn sàng khi ảnh thân đã tải (fallback 1,5s nếu ảnh lỗi)
    const tx = texThanDau;
    const xong = () => opts.onSanSang?.();
    if (tx.image && (tx.image as HTMLImageElement).complete) xong(); else { const t = setTimeout(xong, 1500); tai.manager.onLoad = () => { clearTimeout(t); xong(); }; }
  }

  // W073: mô hình 3D GLB thay ảnh phẳng (sau công tắc). Trong lúc nạp hoặc nạp lỗi: giữ ảnh phẳng như cũ.
  let daHuy = false, daGoiNap = false, daGoiNapXoay = false;
  // #175 + W083: nạp lười các ảnh xoay còn lại (loader riêng để không gọi lại onSanSang của loader chung)
  const capNhatDaNap = () => {
    if (!xoay) return;
    if (xoay.daNapVong < xoay.so) {
      xoay.daNap = xoay.daNapVong;
    } else if (xoay.muot && xoay.daNapMuot < xoay.soMuot) {
      // Giữ daNap < so cho tới khi chuỗi dày muot nạp xong hoàn toàn (đồng bộ với scripts/khung-lopoe/chup.mjs & e2e)
      xoay.daNap = xoay.so - 1;
    } else {
      xoay.daNap = xoay.so;
    }
  };
  const napXoay = () => {
    if (!xoay || daGoiNapXoay || daHuy) return;
    daGoiNapXoay = true;
    const taiXoay = new THREE.TextureLoader(new THREE.LoadingManager());
    for (let i = 1; i < xoay.so; i++) {
      taiXoay.load(anhXoay(xoay.thuMuc, i, xoay.so), (t) => {
        if (daHuy || !xoay.than) { t.dispose(); return; }
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        renderer.initTexture(t); // đưa lên GPU ngay khi nạp, không để lần đổi map đầu tiên bị khựng
        xoay.anh[i] = t;
        xoay.daNapVong++;
        capNhatDaNap();
      }, undefined, () => console.warn("[lopoe-3d] rotation frame failed", i));
    }
    if (xoay.muot) {
      const m = xoay.muot;
      for (let i = 0; i < xoay.soMuot; i++) {
        taiXoay.load(anhXoayMuot(m.thuMuc, i), (t) => {
          if (daHuy || !xoay.than) { t.dispose(); return; }
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = 8;
          renderer.initTexture(t);
          xoay.muotAnh[i] = t;
          xoay.daNapMuot++;
          capNhatDaNap();
        }, undefined, () => console.warn("[lopoe-3d] dense rotation frame failed", i));
      }
    }
    // Bộ rút nắp v6b (sau công tắc): ~0,37 MB, nạp cùng lúc để tới đoạn nhấc nắp đã sẵn
    const nh = xoay.nhac;
    if (!nh) return;
    const dat = (t: THREE.Texture) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; renderer.initTexture(t); };
    for (let j = 1; j <= nh.so; j++) {
      taiXoay.load(anhNhac(nh.thuMuc, j), (t) => {
        if (daHuy || !xoay.than) { t.dispose(); return; }
        dat(t);
        xoay.nhacAnh[j - 1] = t;
        xoay.daNapNhac++;
      }, undefined, () => console.warn("[lopoe-3d] lift frame failed", j));
    }
    taiXoay.load(nh.nap, (t) => {
      if (daHuy || !xoay.than) { t.dispose(); return; }
      dat(t);
      xoay.napNhac = t;
    }, undefined, () => console.warn("[lopoe-3d] lift cap failed"));
  };
  /** Bước rút nắp đã nạp gần j nhất (0 = chưa có ảnh nào: giữ cách cũ). */
  const nhacGanNhat = (j: number) => {
    if (!xoay || j <= 0) return 0;
    const n = xoay.nhacAnh.length;
    for (let d = 0; d < n; d++) {
      if (j - d >= 1 && xoay.nhacAnh[j - d - 1]) return j - d;
      if (j + d <= n && xoay.nhacAnh[j + d - 1]) return j + d;
    }
    return 0;
  };
  /** #175: khung đã nạp gần k nhất (theo vòng tròn); chưa nạp thì giữ khung gần nhất đã có. */
  const khungGanNhat = (k: number) => {
    if (!xoay) return 0;
    for (let d = 0; d <= xoay.so / 2; d++) {
      if (xoay.anh[(k + d) % xoay.so]) return (k + d) % xoay.so;
      if (xoay.anh[(k - d + xoay.so) % xoay.so]) return (k - d + xoay.so) % xoay.so;
    }
    return xoay.hien;
  };
  /** W083: tìm khung gần k nhất trong mảng `muotAnh` (tuyến tính). Trả null nếu chưa có khung nào trong `muotAnh`. */
  const muotGanNhat = (k: number): number | null => {
    if (!xoay || xoay.soMuot === 0) return null;
    for (let d = 0; d < xoay.soMuot; d++) {
      if (k - d >= 0 && xoay.muotAnh[k - d]) return k - d;
      if (k + d < xoay.soMuot && xoay.muotAnh[k + d]) return k + d;
    }
    return null;
  };
  const napGlb = () => {
    const glb = opts.glb;
    if (daGoiNap || daHuy || !glb || !(glb.ampoule || glb.srm || glb.kem)) return;
    daGoiNap = true;
    (window as unknown as { __lopoeGlb?: string }).__lopoeGlb = "dang-nap";
    import("./glb").then(async (m) => {
      if (daHuy) return;
      const studio = m.taoMoiTruongStudio(renderer);
      envTex?.dispose();
      pmrem.dispose();
      envTex = studio.envTex;
      studioPmrem = studio.pmrem;
      scene.environment = envTex;
      const viec: Promise<void>[] = [];
      if (glb.ampoule) viec.push(m.napGlb(glb.ampoule).then((goc) => {
        if (daHuy) return;
        const c = m.dungChaiAmpoule(goc, caoAmpDong, -CAO / 2);
        // #154: anhNap nằm trong nhóm nắp cũ (không phải con trực tiếp của ampG) nên phải gỡ khỏi cha của chính nó,
        // và gỡ luôn nhóm nắp cũ. Tư thế nắp GLB tính lại từ p ở mỗi lần vẽ, nên nạp lúc đang nhấc dở cũng không nhảy.
        for (const a of anhAmp) {
          a.removeFromParent();
          const mat = a.material as THREE.MeshBasicMaterial;
          mat.map?.dispose();
          mat.dispose();
          a.geometry.dispose();
        }
        anhAmp.length = 0;
        if (xoay) { for (const t of xoay.anh) t?.dispose(); xoay.anh.fill(null); for (const t of xoay.muotAnh) t?.dispose(); xoay.muotAnh.fill(null); xoay.than = null; } // #175: thân ảnh đã gỡ, bỏ luôn chuỗi xoay
        NAP.nhom?.removeFromParent();
        ampG.add(c.than, c.nap);
        NAP.nhom = c.nap;
        const tenNap: string[] = [];
        c.nap.traverse((o) => { if ((o as THREE.Mesh).isMesh) tenNap.push(o.name); });
        (window as unknown as { __lopoeGlbNap?: string[] }).__lopoeGlbNap = tenNap; // cho e2e: các mesh đi cùng nắp
        if (SP.amp.bong) SP.amp.bong.scale.x = c.nuaRong * 3;
        chaiGlb = c;
      }));
      for (const [ten, url] of [["srm", glb.srm], ["kem", glb.kem]] as const) {
        if (!url) continue;
        viec.push(m.napGlb(url).then((goc) => {
          if (daHuy) return;
          const sp = SP[ten];
          if (sp.anh) { sp.g.remove(sp.anh); sp.anh.geometry.dispose(); (sp.anh.material as THREE.MeshBasicMaterial).dispose(); sp.anh = undefined; }
          sp.g.add(m.dungTuyp(goc, CAO));
        }));
      }
      const kq = await Promise.allSettled(viec);
      if (!daHuy) m.ghiTrangThai(kq.every((k) => k.status === "fulfilled") ? "da-nap" : "loi");
      for (const k of kq) if (k.status === "rejected") console.warn("[lopoe-3d] GLB load failed, keeping flat images", k.reason);
    }, (e) => { (window as unknown as { __lopoeGlb?: string }).__lopoeGlb = "loi"; console.warn("[lopoe-3d] GLB loader chunk failed", e); });
  };

  // Hạt thành phần: biểu tượng 3D trừu tượng (W053 sẽ thay bằng ảnh thật / phân tử đúng cấu trúc)
  const vatLieu = (c: number) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.35, clearcoat: 0.6, envMapIntensity: 1.2 });
  const anhHatDaTai: Partial<Record<LoaiHat, THREE.Texture>> = {};
  const hat = (loai: LoaiHat) => {
    const g = new THREE.Group(), ben = new THREE.Group();
    g.add(ben);
    const urlAnh = opts.anhHat?.[loai];
    if (urlAnh) {
      // DES-004: ảnh thành phần thật trong bong bóng (sprite luôn quay mặt về máy quay)
      let tx = anhHatDaTai[loai];
      if (!tx) { tx = tai.load(urlAnh); tx.colorSpace = THREE.SRGBColorSpace; anhHatDaTai[loai] = tx; }
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false }));
      sp.scale.set(0.5, 0.5, 1);
      ben.add(sp);
    } else if (loai === "thua") {
      for (let i = 0; i < 9; i++) {
        const l = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.36, 10), vatLieu(0x7fae8a));
        const a = (i / 9) * Math.PI * 2;
        l.position.set(Math.cos(a) * 0.07, 0.06, Math.sin(a) * 0.07);
        l.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
        ben.add(l);
      }
      const l = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.42, 10), vatLieu(0x6c9d78));
      l.position.y = 0.12;
      ben.add(l);
    } else if (loai === "sen") {
      for (let r = 0; r < 2; r++)
        for (let i = 0; i < 8; i++) {
          const c = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), vatLieu(r ? 0xb7cdf2 : 0x8fb0e6));
          c.scale.set(0.05, 0.018, 0.15);
          const a = ((i + r * 0.5) / 8) * Math.PI * 2;
          c.position.set(Math.cos(a) * 0.11, -0.02 + r * 0.04, Math.sin(a) * 0.11);
          c.rotation.set(0, -a + Math.PI / 2, 0);
          c.rotateX(r ? -0.9 : -0.5);
          ben.add(c);
        }
      const nhuy = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), vatLieu(0xf1d27a));
      nhuy.position.y = 0.03;
      ben.add(nhuy);
    } else if (loai === "rau-ma") {
      for (let i = 0; i < 3; i++) {
        const d = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.012, 32), vatLieu(0x8fbf7f));
        const a = (i / 3) * Math.PI * 2;
        d.position.set(Math.cos(a) * 0.09, 0.04 * i - 0.04, Math.sin(a) * 0.09);
        d.rotation.set(0.9, a, 0.3);
        ben.add(d);
      }
    } else if (loai === "xoan") {
      for (let i = 0; i < 12; i++) {
        const t = i / 11, a = t * Math.PI * 3.2;
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), vatLieu(i % 2 ? 0x9cc2f0 : 0xdbe9fb));
        b.position.set(Math.cos(a) * 0.09, (t - 0.5) * 0.36, Math.sin(a) * 0.09);
        ben.add(b);
      }
    } else {
      const mau = [0xffffff, 0xe8d2cc, 0xcfe3d5, 0xffffff, 0xe8d2cc, 0xcfe3d5];
      const dinh: [number, number, number][] = [[0, 0, 0], [0.15, 0.08, 0], [-0.13, 0.1, 0.04], [0.02, -0.15, 0.05], [0.2, -0.08, -0.06], [-0.2, -0.08, -0.05]];
      dinh.forEach((vv, i) => {
        const b = new THREE.Mesh(new THREE.SphereGeometry(i ? 0.045 : 0.06, 18, 14), vatLieu(mau[i]));
        b.position.set(...vv);
        ben.add(b);
        if (i) {
          const goc = new THREE.Vector3(...dinh[i < 4 ? 0 : 1]), ngon = new THREE.Vector3(...vv);
          const que = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, goc.distanceTo(ngon), 8), vatLieu(0xbfbfbf));
          que.position.copy(goc).lerp(ngon, 0.5);
          que.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), ngon.clone().sub(goc).normalize());
          ben.add(que);
        }
      });
    }
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 24), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, clearcoat: 1, envMapIntensity: 2, iridescence: 0.8, transparent: true, opacity: 0.14, depthWrite: false })));
    g.userData.ben = ben;
    g.visible = false;
    scene.add(g);
    return g;
  };
  const TP_SRM = opts.hatSrm.map((l) => hat(l));
  const TP_AMP = opts.hatAmp.map((l) => {
    const g = hat(l);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0x2b2b2a, transparent: true, opacity: 0.25 }));
    line.visible = false;
    scene.add(line);
    return { g, line };
  });

  // Bọt sữa rửa mặt (BOD 07/12: "nhìn thật hơn, đang nhìn giả"): bong bóng xà phòng TRONG SUỐT thay cho viên cầu trắng đục.
  // Mỗi bong bóng là 1 tấm phẳng luôn quay về máy quay, tô bằng shader: màng mỏng trong ở giữa, viền sáng dần ra mép (Fresnel),
  // ánh cầu vồng nhạt của màng xà phòng, vệt phản chiếu cửa sổ ở trên trái và chấm sáng dưới phải. Bọt xếp thành CỤM
  // (1 bong bóng lớn + nhiều bọt li ti bám quanh) như bọt thật, cộng bọt nhỏ bay rời. Số ngẫu nhiên có hạt giống cố định
  // để lần nào tải trang, lần nào chụp khung cũng ra cùng một bố cục.
  let hatGiong = 20261207;
  const ngau = () => { hatGiong = (hatGiong * 1664525 + 1013904223) >>> 0; return hatGiong / 4294967296; };
  type Bot = { a: number; r: number; z: number; s: number; d: number; w: number; ox: number; oy: number; lac: number };
  const botDL: Bot[] = [];
  for (let c = 0; c < 15; c++) {
    const a = (c / 15) * Math.PI * 2 + (ngau() - 0.5) * 0.5, r = 0.95 + ngau() * 1.15, z = (ngau() - 0.5) * 1.6, d = ngau(), w = ngau() * 6;
    const S = 0.07 + Math.pow(ngau(), 1.6) * 0.13;
    botDL.push({ a, r, z, s: S, d, w, ox: 0, oy: 0, lac: 1 });
    const soVeTinh = 7 + Math.floor(ngau() * 7);
    for (let j = 0; j < soVeTinh; j++) {
      const t = ngau() * Math.PI * 2, s = 0.012 + Math.pow(ngau(), 2) * 0.05, kc = S * (0.8 + ngau() * 0.45) + s * 0.6;
      botDL.push({ a, r, z: z + (ngau() - 0.5) * 0.1, s, d: Math.min(1, d + ngau() * 0.08), w, ox: Math.cos(t) * kc, oy: Math.sin(t) * kc, lac: 1 });
    }
  }
  for (let i = 0; i < 70; i++) botDL.push({ a: ngau() * Math.PI * 2, r: 0.8 + ngau() * 1.6, z: (ngau() - 0.5) * 1.8, s: 0.012 + Math.pow(ngau(), 3) * 0.075, d: ngau(), w: ngau() * 6, ox: 0, oy: 0, lac: 1.6 });
  const botMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false,
    uniforms: { uMo: { value: 1 } },
    vertexShader: `
      attribute vec2 aHat;
      varying vec2 vUv; varying vec2 vHat;
      void main() {
        vUv = position.xy; vHat = aHat;
        vec4 tam = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        tam.xy += position.xy * length(instanceMatrix[0].xyz);
        gl_Position = projectionMatrix * tam;
      }`,
    fragmentShader: `
      uniform float uMo;
      varying vec2 vUv; varying vec2 vHat;
      void main() {
        float r = length(vUv);
        if (r > 1.0) discard;
        float mep = 1.0 - smoothstep(0.94, 1.0, r);
        float z = sqrt(max(0.0, 1.0 - r * r));
        float fres = pow(1.0 - z, 2.4);                       // màng dày lên ở mép
        float goc = atan(vUv.y, vUv.x);
        // ánh cầu vồng của màng xà phòng: đổi màu theo độ dày màng (mép) và hướng, mỗi bong bóng lệch pha một chút
        vec3 cauVong = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + fres * 0.9 + vHat.x + goc * 0.11));
        vec3 mau = mix(vec3(1.0), cauVong, 0.42 * smoothstep(0.35, 1.0, r));
        // vệt phản chiếu cửa sổ (trên trái) và chấm sáng đối diện (dưới phải)
        float g1 = goc - 2.25; g1 = atan(sin(g1), cos(g1));
        float vet = exp(-pow((r - 0.66) / 0.085, 2.0)) * exp(-pow(g1 / 0.46, 2.0));
        float g2 = goc + 0.9; g2 = atan(sin(g2), cos(g2));
        float cham = exp(-pow((r - 0.7) / 0.06, 2.0)) * exp(-pow(g2 / 0.24, 2.0)) * 0.55;
        // nét viền mảnh hơi sẫm để bong bóng tách khỏi nền sáng
        float vien = smoothstep(0.86, 0.97, r) * 0.2;
        float duc = vHat.y;                                    // bọt li ti: đục hơn (bọt mịn tán sáng)
        float a = 0.05 + duc * 0.32 + fres * (0.8 + duc * 0.2) + vet * 0.95 + cham;
        vec3 c = mix(mau, vec3(0.62, 0.52, 0.58), vien) + vec3(vet + cham);
        gl_FragColor = vec4(c, clamp(a, 0.0, 1.0) * mep * uMo);
      }`,
  });
  const taoBot = (ds: Bot[], thuTu: number) => {
    const geo = new THREE.PlaneGeometry(2, 2);
    const aHat = new Float32Array(ds.length * 2);
    ds.forEach((b, i) => { aHat[i * 2] = ngau(); aHat[i * 2 + 1] = b.s < 0.03 ? 1 - b.s / 0.03 : 0; });
    geo.setAttribute("aHat", new THREE.InstancedBufferAttribute(aHat, 2));
    const m = new THREE.InstancedMesh(geo, botMat, Math.max(1, ds.length));
    m.frustumCulled = false; m.visible = false; m.renderOrder = thuTu;
    scene.add(m);
    return { m, ds };
  };
  // 2 lớp: bọt phía sau tuýp vẽ trước sản phẩm, bọt phía trước vẽ sau cùng
  const LOP_BOT = [taoBot(botDL.filter((b) => b.z < 0), -0.5), taoBot(botDL.filter((b) => b.z >= 0), 6)];

  // "No.1" lớn sau ampoule (hook chính phần giải thưởng)
  const so1 = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0 }));
  so1.visible = false;
  scene.add(so1);
  const veSo1 = () => {
    const cv = document.createElement("canvas");
    cv.width = 1600;
    cv.height = 800;
    const g = cv.getContext("2d")!;
    g.font = 'italic 500 640px "Playfair Display", Georgia, serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    const gr = g.createLinearGradient(0, 120, 0, 720);
    gr.addColorStop(0, "#9dbbea");
    gr.addColorStop(1, "#5f86c6");
    g.shadowColor = "rgba(43,60,90,.18)";
    g.shadowBlur = 40;
    g.shadowOffsetY = 18;
    g.fillStyle = gr;
    g.fillText(opts.so1, 800, 420);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    (so1.material as THREE.MeshBasicMaterial).map = t;
    (so1.material as THREE.MeshBasicMaterial).needsUpdate = true;
  };
  document.fonts?.load('italic 500 100px "Playfair Display"').then(veSo1, veSo1);
  const GIOT = [...Array(14)].map((_, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.05 + (i % 3) * 0.025, 20, 14), longMat());
    m.visible = false;
    scene.add(m);
    return m;
  });

  // Dải kem
  const kemMat = new THREE.MeshPhysicalMaterial({ color: 0xf8f3ee, roughness: 0.38, clearcoat: 0.5, envMapIntensity: 1.1, transparent: true });
  let daiKem: THREE.Mesh | null = null;
  let nuaW = 1, nuaH = 1, dienThoai = false;
  const dungDaiKem = () => {
    if (daiKem) { scene.remove(daiKem); daiKem.geometry.dispose(); }
    const s = noiSuy(KHOA.kem, 0.8, dienThoai);
    const pos = new THREE.Vector3(s.x * nuaW, s.y * nuaH, s.z);
    const h = (CAO / 2) * s.s + 0.06;
    const huong = new THREE.Vector3(Math.sin(s.rz), -Math.cos(s.rz), 0);
    const mieng = pos.clone().addScaledVector(huong, h);
    const day = dienThoai ? -0.02 * nuaH : -0.58 * nuaH;
    const goc = new THREE.Vector3(mieng.x + (dienThoai ? 0.2 : 0.5), day, 0);
    const pts = [mieng.clone(), mieng.clone().addScaledVector(huong, 0.35), new THREE.Vector3((mieng.x + goc.x) / 2 + 0.25, (mieng.y + day) / 2, 0.1)];
    const R = dienThoai ? 0.38 : 0.6;
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, a = Math.PI / 2 - t * 2.6 * Math.PI * 2, r = R * (1 - t * 0.8);
      pts.push(new THREE.Vector3(goc.x + Math.cos(a) * r, day + 0.06 + t * R * 0.95, Math.sin(a) * r * 0.7));
    }
    daiKem = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 600, dienThoai ? 0.06 : 0.085, 14), kemMat);
    daiKem.visible = false;
    scene.add(daiKem);
  };

  const doiCo = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    nuaH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    nuaW = nuaH * camera.aspect;
    dienThoai = w < 768;
    const sz = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (camera.position.z + 20) * 2;
    nen.scale.set(sz * camera.aspect * 1.05, sz * 1.05, 1);
    dungDaiKem();
  };
  doiCo();

  const v = new THREE.Vector3(), v2 = new THREE.Vector3(), mt = new THREE.Matrix4(), qt = new THREE.Quaternion(), sc = new THREE.Vector3(), tam = new THREE.Vector3();
  const chieu = (obj: THREE.Object3D, o: number): ViTriNhan => {
    tam.setFromMatrixPosition(obj.matrixWorld).project(camera);
    return { x: (tam.x * 0.5 + 0.5) * canvas.clientWidth, y: (-tam.y * 0.5 + 0.5) * canvas.clientHeight, o };
  };
  const mauNen = { a: new THREE.Color(), b: new THREE.Color() };
  const hopGlb = new THREE.Box3(), hopNap = new THREE.Box3();
  const MAU_NEN: [number, string, string][] = [
    [0, "#F7EEEB", "#F3DED8"],
    [0.37, "#F4F7FB", "#D8E7F6"],
    [0.72, "#FBF7F3", "#EAF3ED"],
    [0.87, "#F7EEEB", "#EAF3ED"],
    [0.95, "#FFFFFF", "#F4F1EE"],
  ];

  const ve = (p: number, time: number) => {
    // Chụp chuỗi ảnh khung: chuyển động theo thời gian (bọt lắc, vòng xoay) tính theo p để khung liền nhau không giật
    if (opts.thoiGianTheoP) time = p * 60000;
    let kxHien: number | null = null;
    for (const k of ["srm", "amp", "kem"] as const) {
      const s = k === "amp" ? tuTheAmp(p, !!opts.anHatAmp, dienThoai, nhoGiot) : noiSuy(KHOA[k], p, dienThoai), g = SP[k].g;
      const tho = opts.giamChuyenDong || dienThoai ? 0 : Math.sin(time * 0.0011 + (k === "amp" ? 1 : k === "kem" ? 2 : 0)) * 0.035;
      g.position.set(s.x * nuaW, s.y * nuaH + tho, s.z);
      g.scale.setScalar(s.s);
      // #175: bật ảnh xoay (và thân còn là ảnh) thì chai ampoule không xoay mặt phẳng: đổi ảnh thân theo góc ry
      const xoayAnh = k === "amp" && !!xoay?.than;
      // #180 (BOD 05/12: "như cắt ra từ một hình phẳng"): tuýp sữa rửa mặt, kem còn là ảnh phẳng thì không xoay tấm ảnh quanh trục Y
      // (xoay tấm phẳng làm nhãn bị bóp, mép xiên theo phối cảnh). ry trong KHOA để dành cho chuỗi ảnh xoay / GLB của 2 tuýp.
      const tuypPhang = k !== "amp" && !!SP[k].anh;
      const ry = xoayAnh || tuypPhang ? 0 : kep(s.ry, -0.32, 0.32);
      ryHien[k] = ry;
      g.rotation.set(0, ry, s.rz);
      if (xoayAnh) {
        // #180: nắp đang nhấc (lúc đó ry = 0) thì thân là ảnh mở nắp (không ống), không thì thấy 2 ống: ống trong ảnh thân + ống của nắp
        const nhacAmp = nhoGiot ? seg(p, 0.43, 0.455) - seg(p, 0.5, 0.525) : 0;
        const cap = chonCapKhungXoay(s.ry, xoay!.so, xoay!.muot);
        const kx = khungXoay(s.ry, xoay!.so);
        // Bộ rút nắp v6b (sau công tắc): thân theo bước nhấc (lọ không đổi, ống trong dung dịch đi lên dần), nắp đổi sang ống thủy tinh trong.
        // Chưa nạp xong ảnh nào thì giữ cách cũ (thân mở nắp).
        const j = xoay!.nhac ? nhacGanNhat(khungNhac(nhacAmp, xoay!.nhac.so)) : 0;
        const mo = j === 0 && nhacAmp > 0 && !!xoay!.mo;
        const u = xoay!.than!.material.uniforms;
        if (j > 0) {
          const map = xoay!.nhacAnh[j - 1] ?? xoay!.anh[0]!;
          u.uTexA.value = map;
          u.uTexB.value = map;
          u.uMix.value = 0;
          xoay!.loaiXoay = "vong";
          xoay!.kA = 0;
          xoay!.kB = 0;
          xoay!.tiLe = 0;
        } else if (mo && xoay!.mo) {
          u.uTexA.value = xoay!.mo;
          u.uTexB.value = xoay!.mo;
          u.uMix.value = 0;
          xoay!.loaiXoay = "vong";
          xoay!.kA = 0;
          xoay!.kB = 0;
          xoay!.tiLe = 0;
        } else {
          let texA: THREE.Texture | null = null;
          let texB: THREE.Texture | null = null;
          let mixVal = cap.tiLe;
          if (cap.loai === "muot") {
            const mA = xoay!.muotAnh[cap.iA] ? cap.iA : muotGanNhat(cap.iA);
            const mB = xoay!.muotAnh[cap.iB] ? cap.iB : muotGanNhat(cap.iB);
            if (mA !== null && mB !== null) {
              texA = xoay!.muotAnh[mA]!;
              texB = xoay!.muotAnh[mB]!;
              if (mA !== cap.iA || mB !== cap.iB) mixVal = mA === mB ? 0 : mixVal;
            }
          }
          if (!texA || !texB) {
            const vCap = cap.loai === "vong" ? cap : chonCapKhungXoay(s.ry, xoay!.so);
            const iA = xoay!.anh[vCap.iA] ? vCap.iA : khungGanNhat(vCap.iA);
            const iB = xoay!.anh[vCap.iB] ? vCap.iB : khungGanNhat(vCap.iB);
            texA = xoay!.anh[iA]!;
            texB = xoay!.anh[iB]!;
            mixVal = iA === vCap.iA && iB === vCap.iB ? vCap.tiLe : 0;
            xoay!.loaiXoay = "vong";
            xoay!.kA = iA;
            xoay!.kB = iB;
            xoay!.tiLe = mixVal;
          } else {
            xoay!.loaiXoay = "muot";
            xoay!.kA = cap.iA;
            xoay!.kB = cap.iB;
            xoay!.tiLe = mixVal;
          }
          u.uTexA.value = texA;
          u.uTexB.value = texB;
          u.uMix.value = texA === texB ? 0 : mixVal;
        }
        const mapNap = j > 0 && xoay!.napNhac ? xoay!.napNhac : xoay!.napGoc;
        if (mapNap && xoay!.anhNap && xoay!.anhNap.material.map !== mapNap) xoay!.anhNap.material.map = mapNap;
        xoay!.hien = kx;
        xoay!.dangMo = mo;
        xoay!.jNhac = j;
        kxHien = kx;
      }
      datMo(g, s.o);
      if (SP[k].bong) SP[k].bong!.visible = Math.abs(s.rz) < 0.35;
      g.updateMatrixWorld();
    }
    ghiXoay(kxHien);
    const srm = SP.srm.g, amp = SP.amp.g;

    // 1) Bọt khí
    const eB = seg(p, 0.07, 0.14), raB = seg(p, 0.152, 0.19);
    const coBot = eB > 0 && raB < 1;
    for (const lop of LOP_BOT) lop.m.visible = coBot && lop.ds.length > 0;
    if (coBot) {
      const nap = srm.localToWorld(new THREE.Vector3(0, -CAO / 2 + 0.12, 0));
      const k = dienThoai ? 0.55 : 1;
      for (const lop of LOP_BOT) {
        lop.ds.forEach((b, i) => {
          const e = muot(kep(eB * 1.7 - b.d * 0.7));
          // tan: bọt bay lên, mỗi bong bóng vỡ ở một lúc khác nhau (phồng nhẹ rồi biến mất) thay vì cả đám cùng co lại
          const vo = seg(raB, 0.25 + b.d * 0.55, 0.4 + b.d * 0.55);
          const dich = v2.set(
            srm.position.x + (Math.cos(b.a) * b.r * (Math.cos(b.a) > 0 ? 0.75 : 1.15) + b.ox) * k,
            srm.position.y + (Math.sin(b.a) * b.r * 1.1 + b.oy) * k + raB * 2.6 * (0.5 + b.d),
            b.z,
          );
          const lac = opts.giamChuyenDong ? 0 : Math.sin(time * 0.0011 + b.w) * 0.055 * b.lac;
          v.copy(nap).lerp(dich, e);
          v.x += lac;
          v.y += lac * 0.6 + (opts.giamChuyenDong ? 0 : Math.sin(time * 0.0007 + b.w * 1.7) * 0.03);
          mt.compose(v, qt.identity(), sc.setScalar(Math.max(b.s * k * e * (1 + 0.18 * vo) * (vo >= 1 ? 0 : 1), 1e-4)));
          lop.m.setMatrixAt(i, mt);
        });
        lop.m.instanceMatrix.needsUpdate = true;
      }
      botMat.uniforms.uMo.value = 1 - seg(raB, 0.55, 1);
    }

    // 2) Thành phần sữa rửa mặt: quỹ đạo
    const eQ = seg(p, 0.18, 0.215), raQ = seg(p, 0.262, 0.288);
    const nhanSrm = TP_SRM.map((g, i) => {
      const op = eQ * (1 - raQ);
      datMo(g, op);
      const goc = ((p - 0.185) / 0.085) * Math.PI * 1.1 + (i * Math.PI) / 2 + 0.4;
      const r = (dienThoai ? 1.05 : 1.95) * (0.3 + 0.7 * eQ) * (1 + raQ * 0.6);
      g.position.set(srm.position.x + Math.cos(goc) * r, srm.position.y + Math.sin(goc) * (dienThoai ? 0.55 : 0.75) - 0.05, Math.sin(goc) * 1.4);
      g.scale.setScalar((dienThoai ? 0.72 : 1.08) * (0.4 + 0.6 * eQ));
      g.userData.ben.rotation.y = time * 0.0006 + i;
      g.updateMatrixWorld();
      return chieu(g, op * (g.position.z > -0.5 ? 1 : 0.25));
    });

    // 4) Nắp nhỏ giọt (đơn vị cảnh; đáy chai ở y = -CAO/2, miệng chai ở y = -CAO/2 + caoThan)
    if (NAP.nhom && NAP.giot && NAP.gon) {
      // BOD 06/12: tắt nhỏ giọt (opts.nhoGiot = false) thì nắp không nhấc, không có giọt và gợn; chai chỉ xoay theo KHOA_AMP_XOAY
      const nhac = nhoGiot ? seg(p, 0.43, 0.455) - seg(p, 0.5, 0.525) : 0, lech = nhoGiot ? seg(p, 0.452, 0.468) - seg(p, 0.495, 0.51) : 0;
      const cg = chaiGlb;
      // Ảnh: nhấc đủ cao để đầu ống (dài 400px = 1.03) vượt khỏi cổ chai (92px). GLB: ống dài hơn, nhấc tới khi đầu ống cao hơn miệng 0,45.
      const LIFT = cg ? cg.mieng - cg.dauOng + 0.45 : 1.58, LECH = 0.06; // ống gần như thẳng trên cổ chai để giọt rơi đúng miệng
      NAP.nhom.position.set(lech * LECH, nhac * LIFT, cg ? 0 : 0.01);
      if (cg && nhac > 0) {
        // GLB: chai + nắp đang nhấc phải nằm trọn khung (đỉnh dưới thanh trên ~10% chiều cao, đáy cách mép dưới 5%):
        // thu nhỏ và hạ chai liền theo độ nhấc (nhac = 0 thì như tư thế gốc).
        // W073 phần B, điện thoại (chụp chuỗi khung GLB): chữ khối amp-cong-dung chiếm ~30% dưới màn → đáy chai ở trên 68% chiều cao
        const s0 = amp.scale.x, day = -CAO / 2, dinh = cg.dinh + nhac * LIFT, TREN = 0.8, DUOI = dienThoai ? 0.36 : 0.9;
        const k = Math.min(1, ((TREN + DUOI) * nuaH) / (s0 * (dinh - day)));
        amp.scale.setScalar(s0 * k);
        amp.position.y = Math.min(amp.position.y, TREN * nuaH - s0 * k * dinh);
        amp.updateMatrixWorld();
      } else if (!cg) amp.position.y -= nhac * 0.5; // chai lún nhẹ khi rút nắp để nắp không vượt mép trên màn hình
      NAP.nhom.rotation.z = -lech * 0.02;
      const f = seg(p, 0.466, 0.492), tx = lech * LECH, dayChai = -CAO / 2, mieng = cg ? cg.mieng : dayChai + caoThanAmp;
      const ty = cg ? cg.dauOng + nhac * LIFT : mieng - 0.02 + nhac * LIFT - 1.03 + lechOngV6; // giọt rơi từ đầu ống (ảnh: đầu ống cách đáy nắp 400px ≈ 1.03; ảnh nắp v6 cao hơn 26px)
      NAP.giot.visible = f > 0 && f < 1 && nhac > 0.5;
      if (NAP.giot.visible) {
        // 0–0.45: giọt phình ra và kéo dài ở đầu ống; 0.45–1: rơi (gia tốc) vào miệng chai rồi biến mất
        const tao = muot(kep(f / 0.45)), roi = kep((f - 0.45) / 0.55);
        const W0 = 0.17, H0 = 0.255;
        const keo = 1 + 0.35 * tao * (1 - roi); // kéo dài khi còn bám đầu ống
        NAP.giot.scale.set(W0 * (0.25 + 0.75 * tao) * (1 - 0.12 * roi), H0 * (0.25 + 0.75 * tao) * keo, 1);
        const yDau = ty - H0 * 0.5 * (0.25 + 0.75 * tao) * keo + 0.02;
        const yDich = cg ? mieng - 0.08 : mieng + caoCoChai * 0.5; // GLB: miệng là đỉnh thân thủy tinh (đã gồm cổ chai)
        NAP.giot.position.set(tx, yDau - roi * roi * (yDau - yDich), 0.05);
      }
      // Gợn nhỏ trên mặt cổ chai khi giọt chạm
      const gg = seg(p, 0.488, 0.503);
      NAP.gon.visible = nhoGiot && gg > 0 && gg < 1;
      if (NAP.gon.visible) {
        NAP.gon.position.set(tx, cg ? mieng : mieng + caoCoChai * 0.95, 0.05);
        NAP.gon.scale.setScalar(0.03 + gg * 0.22);
        (NAP.gon.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - gg);
      }
    }

    // 5) Thành phần ampoule: cột có đường nối
    const nhanAmp = TP_AMP.map(({ g, line }, i) => {
      // W072: bố cục bọt nước (HTML) thay hạt + đường kẻ: ẩn cả hai
      // BOD 07/12: danh sách hoạt chất là HTML (hiện tại chỗ, không bay từ chai ra, không đường kẻ): ẩn hạt 3D + đường kẻ
      if (opts.anHatAmp || opts.hatAmpHtml) { datMo(g, 0); line.visible = false; return { x: 0, y: 0, o: 0 }; }
      const e = seg(p, 0.532 + i * 0.012, 0.556 + i * 0.012) * (1 - seg(p, 0.612, 0.636));
      datMo(g, e);
      line.visible = e > 0.01;
      const tu = v.copy(amp.position);
      tu.y += 0.2 - i * 0.15;
      const den = dienThoai ? v2.set(0.45 * nuaW, nuaH * (0.66 - i * 0.2), 0) : v2.set(-0.02 * nuaW, nuaH * (0.06 - i * 0.22), 0);
      g.position.copy(tu).lerp(den, e);
      g.scale.setScalar((dienThoai ? 0.58 : 0.74) * (0.3 + 0.7 * e));
      g.userData.ben.rotation.y = time * 0.0007 + i * 1.3;
      g.updateMatrixWorld();
      const a = line.geometry.attributes.position as THREE.BufferAttribute;
      a.setXYZ(0, amp.position.x + 0.45, amp.position.y + 0.25 - i * 0.12, 0);
      a.setXYZ(1, g.position.x - 0.22 * e, g.position.y, 0);
      a.needsUpdate = true;
      (line.material as THREE.LineBasicMaterial).opacity = 0.32 * e;
      return chieu(g, e);
    });

    // 6) No.1 + vòng giọt
    const eN = seg(p, 0.645, 0.675) * (1 - seg(p, 0.712, 0.74));
    (so1.material as THREE.MeshBasicMaterial).opacity = eN;
    so1.visible = opts.hienSo1 !== false && eN > 0.01;
    so1.position.set(amp.position.x, amp.position.y + (dienThoai ? 0.35 : 0.75), -2.6);
    so1.scale.setScalar((dienThoai ? 0.5 : 1.15) * (0.7 + 0.3 * eN));
    GIOT.forEach((m, i) => {
      m.visible = eN > 0.01;
      if (!m.visible) return;
      const a = (i / GIOT.length) * Math.PI * 2 + (p - 0.645) * 14, r = (dienThoai ? 1.0 : 1.55) * (0.6 + 0.4 * eN);
      m.position.set(amp.position.x + Math.cos(a) * r, amp.position.y + Math.sin(a * 2) * 0.35 + 0.1, Math.sin(a) * r);
      (m.material as THREE.MeshPhysicalMaterial).opacity = 0.85 * eN;
    });

    // 7) Dải kem
    if (daiKem) {
      const e = seg(p, 0.785, 0.85), ra = seg(p, 0.868, 0.9);
      daiKem.visible = e > 0 && ra < 1;
      const n = daiKem.geometry.index!.count;
      daiKem.geometry.setDrawRange(0, Math.floor((n * e) / 6) * 6);
      kemMat.opacity = 1 - ra;
    }

    // màu nền theo chương
    if (opts.thoiGianTheoP) {
      // chụp khung: màu nền là hàm của p, chuyển dần qua mỗi ranh giới chương (không nhảy 1 khung)
      nenMat.uniforms.uA.value.set(MAU_NEN[0][1]);
      nenMat.uniforms.uB.value.set(MAU_NEN[0][2]);
      for (let i = 1; i < MAU_NEN.length; i++) {
        const [moc, a, b] = MAU_NEN[i];
        const t = seg(p, moc - 0.015, moc + 0.015);
        if (t <= 0) break;
        nenMat.uniforms.uA.value.lerp(mauNen.a.set(a), t);
        nenMat.uniforms.uB.value.lerp(mauNen.b.set(b), t);
      }
    } else {
      const mau = p < 0.37 ? ["#F7EEEB", "#F3DED8"] : p < 0.72 ? ["#F4F7FB", "#D8E7F6"] : p < 0.87 ? ["#FBF7F3", "#EAF3ED"] : p < 0.95 ? ["#F7EEEB", "#EAF3ED"] : ["#FFFFFF", "#F4F1EE"];
      nenMat.uniforms.uA.value.lerp(mauNen.a.set(mau[0]), 0.06);
      nenMat.uniforms.uB.value.lerp(mauNen.b.set(mau[1]), 0.06);
    }

    renderer.render(scene, camera);
    // W072: miệng chai (đỉnh thân, chỗ cổ nắp) và hộp bao chai (thân + nắp) chiếu ra màn hình
    const chieuDiem = (x: number, y: number) => { v.set(x, y, 0); amp.localToWorld(v).project(camera); return { x: (v.x * 0.5 + 0.5) * canvas.clientWidth, y: (-v.y * 0.5 + 0.5) * canvas.clientHeight }; };
    const cg = chaiGlb;
    const mieng = chieuDiem(0, cg ? cg.mieng : -CAO / 2 + caoThanAmp);
    const nuaRong = cg ? cg.nuaRong : (CAO / 989) * 147, d1 = chieuDiem(-nuaRong, -CAO / 2), d2 = chieuDiem(nuaRong, cg ? cg.dinh : -CAO / 2 + caoThanAmp + (CAO / 989) * 350);
    const chai = { x: Math.min(d1.x, d2.x), y: Math.min(d1.y, d2.y), w: Math.abs(d2.x - d1.x), h: Math.abs(d2.y - d1.y) };
    if (cg) {
      // W073, cho e2e: hộp mô hình trên màn hình (thân + nắp, kể cả khi nhấc), miệng chai và giọt (px)
      hopGlb.setFromObject(cg.than).union(hopNap.setFromObject(cg.nap));
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < 8; i++) {
        v.set(i & 1 ? hopGlb.max.x : hopGlb.min.x, i & 2 ? hopGlb.max.y : hopGlb.min.y, i & 4 ? hopGlb.max.z : hopGlb.min.z).project(camera);
        const sx = (v.x * 0.5 + 0.5) * canvas.clientWidth, sy = (-v.y * 0.5 + 0.5) * canvas.clientHeight;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      const giot = NAP.giot?.visible ? chieu(NAP.giot, 1) : null;
      // #154, cho e2e và script chụp khung: số mesh ảnh phẳng của ampoule còn trong cảnh (kỳ vọng 0 khi đã có GLB)
      let conLai = 0;
      scene.traverse((o) => { if (o.userData.anhAmp) conLai++; });
      (window as unknown as { __lopoeAnhAmpConLai?: number }).__lopoeAnhAmpConLai = conLai;
      (window as unknown as { __lopoeGlbKhung?: unknown }).__lopoeGlbKhung = { p, o: amp.visible ? 1 : 0, mieng, giot, hop: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } };
    }
    return { srm: nhanSrm, amp: nhanAmp, mieng, chai };
  };

  const huy = () => {
    daHuy = true;
    scene.traverse((o: any) => {
      o.geometry?.dispose?.();
      for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) { m.map?.dispose?.(); m.dispose?.(); }
    });
    if (xoay) { for (const t of xoay.anh) t?.dispose(); for (const t of xoay.muotAnh) t?.dispose(); xoay.mo?.dispose(); for (const t of xoay.nhacAnh) t?.dispose(); xoay.napNhac?.dispose(); xoay.napGoc?.dispose(); }
    envTex?.dispose();
    (studioPmrem ?? pmrem).dispose();
    renderer.dispose();
  };

  return { ve, doiCo, huy, napGlb, napXoay };
}
