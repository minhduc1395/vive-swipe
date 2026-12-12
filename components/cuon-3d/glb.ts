/**
 * W073 (#150): nạp mô hình GLB (Draco, texture WebP) cho khối cuộn LOPOE và dựng chai ampoule / tuýp theo đơn vị cảnh.
 * File này chỉ được import động khi công tắc `glb` bật (canh.ts), nên tắt công tắc thì không tải GLTFLoader / Draco.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";

/** Bộ giải mã Draco chép từ node_modules/three/examples/jsm/libs/draco/gltf/ */
export const DUONG_DAN_DRACO = "/lopoe-3d-glb/draco/";

/** Trạng thái nạp ghi ra window.__lopoeGlb (cho e2e): "dang-nap" → "da-nap" | "loi". */
export type TrangThaiGlb = "dang-nap" | "da-nap" | "loi";
export const ghiTrangThai = (t: TrangThaiGlb) => { (window as unknown as { __lopoeGlb?: TrangThaiGlb }).__lopoeGlb = t; };

let draco: DRACOLoader | null = null;
let soDangNap = 0;

/** Nạp 1 file GLB, trả về scene gốc. Bộ giải mã Draco dùng chung giữa các file, giải phóng khi nạp xong hết. */
export async function napGlb(url: string): Promise<THREE.Group> {
  if (!draco) { draco = new DRACOLoader(); draco.setDecoderPath(DUONG_DAN_DRACO); }
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  soDangNap++;
  try {
    return (await loader.loadAsync(url)).scene;
  } finally {
    if (--soDangNap === 0) { draco?.dispose(); draco = null; }
  }
}

/**
 * Bù attenuationDistance cho vật liệu thủy tinh / dung dịch (KHR_materials_volume) khi phóng mô hình hệ số `tiLe`:
 * three.js phóng `thickness` theo ma trận nhưng KHÔNG phóng `attenuationDistance`.
 * `heSoDam` (< 1) giữ màu dung dịch xanh nhạt trong như ảnh thật thay vì trắng bệch.
 */
export function buTyLeThuyTinh(goc: THREE.Object3D, tiLe: number, heSoDam = 0.42): void {
  if (!(tiLe > 0) || !Number.isFinite(tiLe)) return;
  goc.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    if (!m) return;
    for (const mt of Array.isArray(m) ? m : [m]) {
      const phys = mt as THREE.MeshPhysicalMaterial;
      if (typeof phys.attenuationDistance === "number" && Number.isFinite(phys.attenuationDistance) && phys.attenuationDistance > 0) {
        if (phys.userData.attenuationGoc === undefined) {
          phys.userData.attenuationGoc = phys.attenuationDistance;
        }
        phys.attenuationDistance = (phys.userData.attenuationGoc as number) * tiLe * heSoDam;
        phys.needsUpdate = true;
      }
    }
  });
}

/**
 * W077 phần 2: giữ nguyên vật liệu chuẩn Cycles v5f từ GLB web v7 (`Mat_BottleGlass`, `Mat_BottleShoulder`,
 * `Mat_BottleBase`, `Mat_Liquid`, `Mat_LiquidMeniscus`, `Mat_Pipette`, `Mat_Collar`, `Mat_Bulb`, `Mat_Label`),
 * chỉ chỉnh thứ tự vẽ, depthWrite, envMapIntensity, bù `attenuationDistance` cho cổ chai và dịu nhẹ dịch theo lưu ý DES/Claude.
 */
export function chinhVatLieuAmpoule(goc: THREE.Object3D, tiLe: number): void {
  const s = tiLe > 0 && Number.isFinite(tiLe) ? tiLe : 1;
  goc.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const tenMesh = (o.name || "").toLowerCase();
    const tenCha = (o.parent?.name || "").toLowerCase();
    const dsMat = Array.isArray(mesh.material) ? mesh.material : [mesh.material];

    for (const mat of dsMat) {
      const tenMat = (mat.name || "").toLowerCase();
      const la = (k: string) => tenMat.includes(k) || tenMesh.includes(k) || tenCha.includes(k);
      const std = mat as THREE.MeshStandardMaterial;
      const phys = mat as THREE.MeshPhysicalMaterial;
      mat.userData.glb = true;

      if (la("pipette")) {
        mesh.renderOrder = 1;
        mat.depthWrite = false;
        if ("envMapIntensity" in std) std.envMapIntensity = 1.6;
      } else if (la("liquid")) {
        mesh.renderOrder = 2;
        mat.depthWrite = false;
        mat.transparent = true;
        if ("envMapIntensity" in std) std.envMapIntensity = 1.1;
        if (!mat.userData.daChinhW077) {
          mat.userData.daChinhW077 = true;
          const laMeniscus = tenMat.includes("meniscus");
          mat.opacity = Math.min(mat.opacity, laMeniscus ? 0.58 : 0.45);
        }
      } else if (la("bottle_glass") || la("bottleglass") || la("bottleshoulder") || la("bottlebase")) {
        mesh.renderOrder = 3;
        mat.depthWrite = false;
        if ("envMapIntensity" in std) std.envMapIntensity = 2.0;
      } else if (la("collar")) {
        mesh.renderOrder = 4;
        if ("envMapIntensity" in std) std.envMapIntensity = 1.2;
        if (typeof phys.attenuationDistance === "number" && Number.isFinite(phys.attenuationDistance) && phys.attenuationDistance > 0) {
          if (phys.userData.attenuationGoc === undefined) {
            phys.userData.attenuationGoc = phys.attenuationDistance;
          }
          phys.attenuationDistance = (phys.userData.attenuationGoc as number) * s;
        }
      } else if (la("bulb")) {
        mesh.renderOrder = 4;
      } else if (la("label")) {
        mesh.renderOrder = 5;
        mat.transparent = true;
        mat.depthWrite = false;
        mat.alphaTest = 0;
      }

      mat.needsUpdate = true;
    }
  });
}

/** Môi trường ánh sáng studio (phông sáng + đèn dọc + tấm tối tạo viền khúc xạ thủy tinh sắc nét). */
export function taoMoiTruongStudio(renderer: THREE.WebGLRenderer): { pmrem: THREE.PMREMGenerator; envTex: THREE.Texture } {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const st = new THREE.Scene();
  st.background = new THREE.Color(0xfcfcfc);
  const tamGeo: THREE.BufferGeometry[] = [];
  const tamMat: THREE.Material[] = [];
  const themTam = (x: number, y: number, z: number, w: number, h: number, color: THREE.Color) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({ color });
    tamGeo.push(geo);
    tamMat.push(mat);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    st.add(m);
  };
  themTam(-3, 0.5, 2, 0.65, 5.5, new THREE.Color(7.5, 7.5, 7.5));
  themTam(3, 0.5, 2.5, 0.5, 5.5, new THREE.Color(5.0, 5.0, 5.0));
  themTam(0, 0.5, -3, 3.2, 3.2, new THREE.Color(2.0, 2.0, 2.0));
  themTam(-4.5, 0.2, 0.2, 1.6, 6.0, new THREE.Color(0x1e2630));
  themTam(4.5, 0.2, 0.2, 1.6, 6.0, new THREE.Color(0x1e2630));
  const envTex = pmrem.fromScene(st, 0.02).texture;
  for (const g of tamGeo) g.dispose();
  for (const m of tamMat) m.dispose();
  return { pmrem, envTex };
}

/** Đánh dấu vật liệu của mô hình: datMo (canh.ts) giữ depthWrite cho vật liệu này (thủy tinh, ống, nhãn vẽ đúng thứ tự). */
function danhDauVatLieu(goc: THREE.Object3D) {
  goc.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    if (!m) return;
    for (const mt of Array.isArray(m) ? m : [m]) mt.userData.glb = true;
  });
}

const hop = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o);

/**
 * Chai ampoule từ GLB GD-002: mesh `bottle_glass`, `liquid`, `label` (thân) và `collar`, `bulb`, `pipette` (nắp nhỏ giọt).
 * Bản v3 có node `Dropper` thì dùng thẳng node đó làm nắp.
 * Đơn vị trả về là đơn vị cảnh trong nhóm ampoule (đáy chai ở y = day, giữa chai ở x = z = 0).
 */
export interface ChaiGlb {
  than: THREE.Group;
  /** Nắp nhỏ giọt: nhóm đặt ở gốc toạ độ nhóm ampoule; dời nhóm này để nhấc nắp. */
  nap: THREE.Group;
  /** y miệng chai (đỉnh thân thủy tinh) */
  mieng: number;
  /** y đầu ống nhỏ giọt khi đóng nắp */
  dauOng: number;
  /** y đỉnh nắp khi đóng */
  dinh: number;
  /** nửa bề rộng chai */
  nuaRong: number;
}

const TEN_NAP = ["collar", "bulb", "pipette"];

export function dungChaiAmpoule(goc: THREE.Group, cao: number, day: number): ChaiGlb {
  danhDauVatLieu(goc);
  const tl = new THREE.Group();
  tl.add(goc);
  tl.updateMatrixWorld(true);
  const h0 = hop(goc), c0 = h0.getCenter(new THREE.Vector3());
  const s = cao / Math.max(1e-6, h0.max.y - h0.min.y);
  tl.scale.setScalar(s);
  chinhVatLieuAmpoule(goc, s);
  tl.position.set(-c0.x * s, day - h0.min.y * s, -c0.z * s);
  tl.updateMatrixWorld(true);

  // Nắp: node Dropper (v3) hoặc gom collar + bulb + pipette (v2). attach giữ nguyên vị trí (tl và nap chưa có cha).
  const dropper = goc.getObjectByName("Dropper");
  const ong = goc.getObjectByName("pipette") ?? null;
  const phanNap = dropper ? [dropper] : TEN_NAP.map((t) => goc.getObjectByName(t)).filter((o): o is THREE.Object3D => !!o);
  const nap = new THREE.Group();
  nap.name = "nap-glb";
  for (const o of phanNap) nap.attach(o);
  nap.updateMatrixWorld(true);

  const hopThan = hop(tl), hopNap = phanNap.length ? hop(nap) : null;
  const kinh = goc.getObjectByName("bottle_glass");
  const mieng = kinh ? hop(kinh).max.y : hopThan.max.y;
  const dauOng = ong ? hop(ong).min.y : hopNap?.min.y ?? mieng;
  const dinh = Math.max(hopThan.max.y, hopNap?.max.y ?? -Infinity);
  const nuaRong = Math.max(Math.abs(hopThan.min.x), Math.abs(hopThan.max.x));
  const than = new THREE.Group();
  than.name = "than-glb";
  than.add(tl);
  return { than, nap, mieng, dauOng, dinh, nuaRong };
}

/** Tuýp từ GLB GD-003 (mesh `cap` là nắp): chia tỷ lệ cho bằng chiều cao `cao`, đặt giữa gốc toạ độ như ảnh tuýp. */
export function dungTuyp(goc: THREE.Group, cao: number): THREE.Group {
  danhDauVatLieu(goc);
  const tl = new THREE.Group();
  tl.add(goc);
  tl.updateMatrixWorld(true);
  const h0 = hop(goc), c0 = h0.getCenter(new THREE.Vector3());
  const s = cao / Math.max(1e-6, h0.max.y - h0.min.y);
  tl.scale.setScalar(s);
  buTyLeThuyTinh(goc, s);
  tl.position.set(-c0.x * s, -c0.y * s, -c0.z * s);
  const g = new THREE.Group();
  g.name = "tuyp-glb";
  g.add(tl);
  return g;
}
