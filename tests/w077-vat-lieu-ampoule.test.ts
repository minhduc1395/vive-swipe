import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { chinhVatLieuAmpoule } from "@/components/cuon-3d/glb";

describe("W077 · Làm lại vật liệu thủy tinh ampoule 3D", () => {
  it("đè đúng vật liệu cho cả 6 node và đánh dấu userData.glb = true", () => {
    const goc = new THREE.Group();
    const tex = new THREE.Texture();

    const makeMesh = (name: string, mat: THREE.Material) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
      m.name = name;
      goc.add(m);
      return m;
    };

    const mGlass = makeMesh("bottle_glass", new THREE.MeshStandardMaterial());
    const mPipette = makeMesh("pipette", new THREE.MeshStandardMaterial());
    const mLiquid = makeMesh("liquid", new THREE.MeshStandardMaterial());
    const mCollar = makeMesh("collar", new THREE.MeshStandardMaterial());
    const mBulb = makeMesh("bulb", new THREE.MeshStandardMaterial());
    const mLabel = makeMesh("label", new THREE.MeshStandardMaterial({ map: tex }));

    chinhVatLieuAmpoule(goc, 20);

    const glassMat = mGlass.material as THREE.MeshPhysicalMaterial;
    expect(glassMat.transmission).toBeGreaterThanOrEqual(0.9);
    expect(glassMat.depthWrite).toBe(false);
    expect(glassMat.color.getHex()).toBe(0xffffff);
    expect(glassMat.userData.glb).toBe(true);

    for (const m of [mPipette, mLiquid, mCollar]) {
      const mat = m.material as THREE.MeshPhysicalMaterial;
      expect(mat.transparent).toBe(true);
      expect(mat.opacity).toBeLessThan(0.7);
      expect(mat.depthWrite).toBe(false);
      expect(mat.userData.glb).toBe(true);
    }

    const bulbMat = mBulb.material as THREE.MeshPhysicalMaterial;
    expect(bulbMat.transparent).toBe(false);
    expect(bulbMat.roughness).toBeGreaterThanOrEqual(0.45);
    expect(bulbMat.userData.glb).toBe(true);

    const labelMat = mLabel.material as THREE.MeshStandardMaterial;
    expect(labelMat.map).toBe(tex);
    expect(labelMat.side).toBe(THREE.DoubleSide);
    expect(labelMat.emissive.getHex()).toBe(0x3a424c);
    expect(labelMat.userData.glb).toBe(true);
  });
});
