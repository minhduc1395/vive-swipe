import { describe, expect, it } from "vitest";
import { hienHoatChatAmp } from "../components/cuon-3d/phat-khung";

// BOD 07/12: 4 hoạt chất ampoule hiện thành danh sách, từng dòng nối nhau tại chỗ (không còn quả cầu 3D bay ra kèm đường nối)
describe("hienHoatChatAmp", () => {
  it("trước cảnh hoạt chất và sau khi sang kem dưỡng: ẩn hết", () => {
    for (let i = 0; i < 4; i++) {
      expect(hienHoatChatAmp(0.52, i)).toBe(0);
      expect(hienHoatChatAmp(0.64, i)).toBe(0);
    }
  });
  it("hiện lần lượt từ trên xuống, dòng trước luôn rõ hơn hoặc bằng dòng sau", () => {
    for (let pc = 0.53; pc <= 0.6; pc += 0.002)
      for (let i = 1; i < 4; i++) expect(hienHoatChatAmp(pc, i - 1)).toBeGreaterThanOrEqual(hienHoatChatAmp(pc, i));
    expect(hienHoatChatAmp(0.548, 0)).toBeGreaterThan(0.5);
    expect(hienHoatChatAmp(0.548, 3)).toBe(0);
  });
  it("ở điểm nghỉ điện thoại (0,6) cả 4 dòng hiện đủ", () => {
    for (let i = 0; i < 4; i++) expect(hienHoatChatAmp(0.6, i)).toBe(1);
  });
});
