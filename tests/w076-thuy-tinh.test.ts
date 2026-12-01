import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { buTyLeThuyTinh } from "@/components/cuon-3d/glb";

describe("W076 · Bù attenuationDistance khi phóng mô hình thủy tinh", () => {
  it("nhân attenuationDistance hữu hạn > 0 theo tiLe * heSoDam và giữ nguyên khi gọi lại", () => {
    const g = new THREE.Group();
    const matNuoc = new THREE.MeshPhysicalMaterial({
      transmission: 0.92,
      attenuationDistance: 0.05,
    });
    const matKinh = new THREE.MeshPhysicalMaterial({
      transmission: 0.95,
      attenuationDistance: Number.POSITIVE_INFINITY,
    });
    const matThuong = new THREE.MeshStandardMaterial({ color: 0xffffff });

    g.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), matNuoc));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [matKinh, matThuong]));

    buTyLeThuyTinh(g, 20, 0.42);
    expect(matNuoc.attenuationDistance).toBeCloseTo(0.05 * 20 * 0.42, 6);
    expect(matNuoc.userData.attenuationGoc).toBeCloseTo(0.05, 6);
    expect(matKinh.attenuationDistance).toBe(Number.POSITIVE_INFINITY);

    // Gọi lại không bị nhân dồn
    buTyLeThuyTinh(g, 20, 0.42);
    expect(matNuoc.attenuationDistance).toBeCloseTo(0.05 * 20 * 0.42, 6);
  });

  it("bỏ qua tiLe không hợp lệ (<= 0 hoặc NaN)", () => {
    const g = new THREE.Group();
    const mat = new THREE.MeshPhysicalMaterial({ attenuationDistance: 0.1 });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat));

    buTyLeThuyTinh(g, 0);
    buTyLeThuyTinh(g, -5);
    buTyLeThuyTinh(g, Number.NaN);
    expect(mat.attenuationDistance).toBeCloseTo(0.1, 6);
  });
});
