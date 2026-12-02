import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { chinhVatLieuAmpoule } from "@/components/cuon-3d/glb";

describe("W077 · Vật liệu ampoule GLB v7 chuẩn Cycles v5f", () => {
  it("giữ nguyên vật liệu GLB (kể cả Group tách primitive), bù attenuation cổ chai, dịu dịch và xếp đúng renderOrder", () => {
    const goc = new THREE.Group();
    const tex = new THREE.Texture();

    const mPipette = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshPhysicalMaterial({ name: "Mat_Pipette", transparent: true, opacity: 0.16 }),
    );
    mPipette.name = "pipette";
    goc.add(mPipette);

    const gLiquid = new THREE.Group();
    gLiquid.name = "liquid";
    const matLiquid = new THREE.MeshPhysicalMaterial({
      name: "Mat_Liquid",
      color: new THREE.Color(0.16, 0.48, 0.84),
      transparent: true,
      opacity: 0.48,
    });
    const matMeniscus = new THREE.MeshPhysicalMaterial({
      name: "Mat_LiquidMeniscus",
      color: new THREE.Color(0.12, 0.44, 0.82),
      transparent: true,
      opacity: 0.68,
    });
    const mLiq1 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), matLiquid);
    const mLiq2 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), matMeniscus);
    gLiquid.add(mLiq1, mLiq2);
    goc.add(gLiquid);

    const gGlass = new THREE.Group();
    gGlass.name = "bottle_glass";
    const matGlass = new THREE.MeshPhysicalMaterial({ name: "Mat_BottleGlass", transparent: true, opacity: 0.035 });
    const matBase = new THREE.MeshPhysicalMaterial({ name: "Mat_BottleBase", transparent: true, opacity: 0.24 });
    const mGlass1 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), matGlass);
    const mGlass2 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), matBase);
    gGlass.add(mGlass1, mGlass2);
    goc.add(gGlass);

    const matCollar = new THREE.MeshPhysicalMaterial({
      name: "Mat_Collar",
      transmission: 0.44,
      attenuationDistance: 0.013,
    });
    const mCollar = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), matCollar);
    mCollar.name = "collar";
    goc.add(mCollar);

    const matBulb = new THREE.MeshPhysicalMaterial({ name: "Mat_Bulb", roughness: 0.46 });
    const mBulb = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), matBulb);
    mBulb.name = "bulb";
    goc.add(mBulb);

    const matLabel = new THREE.MeshStandardMaterial({ name: "Mat_Label", map: tex });
    const mLabel = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), matLabel);
    mLabel.name = "label";
    goc.add(mLabel);

    chinhVatLieuAmpoule(goc, 20);

    // Giữ nguyên instance vật liệu từ GLB (không thay bằng vật liệu mới)
    expect(mLiq1.material).toBe(matLiquid);
    expect(mGlass1.material).toBe(matGlass);
    expect(mCollar.material).toBe(matCollar);
    expect(mLabel.material).toBe(matLabel);

    // Đánh dấu userData.glb = true
    for (const mt of [mPipette.material, matLiquid, matMeniscus, matGlass, matBase, matCollar, matBulb, matLabel]) {
      expect((mt as THREE.Material).userData.glb).toBe(true);
    }

    // Thứ tự vẽ: pipette < liquid < bottle_glass < collar/bulb < label
    expect(mPipette.renderOrder).toBeLessThan(mLiq1.renderOrder);
    expect(mLiq1.renderOrder).toBeLessThan(mGlass1.renderOrder);
    expect(mGlass1.renderOrder).toBeLessThan(mCollar.renderOrder);
    expect(mCollar.renderOrder).toBeLessThan(mLabel.renderOrder);

    // Dịu dịch & giữ depthWrite=false
    expect(matLiquid.opacity).toBeLessThanOrEqual(0.45);
    expect(matLiquid.depthWrite).toBe(false);
    expect(matMeniscus.opacity).toBeLessThanOrEqual(0.58);

    // Bù attenuationDistance theo tiLe = 20 (idempotent khi gọi lại)
    expect(matCollar.attenuationDistance).toBeCloseTo(0.26, 4);
    chinhVatLieuAmpoule(goc, 20);
    expect(matCollar.attenuationDistance).toBeCloseTo(0.26, 4);

    // Nhãn giữ map gốc, không emissive xám, không depthWrite
    expect(matLabel.map).toBe(tex);
    expect(matLabel.emissive.getHex()).toBe(0x000000);
    expect(matLabel.depthWrite).toBe(false);
  });
});
