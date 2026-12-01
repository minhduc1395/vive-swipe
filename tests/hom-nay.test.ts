import { afterEach, describe, expect, it, vi } from "vitest";
import { layHomNay } from "@/lib/deals/hom-nay";
import { chuanHoaNgay } from "@/lib/deals/hien-thi";

describe("lib/deals/hom-nay - điểm đọc ngày giả lập khi kiểm thử", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("không đặt biến thì dùng ngày thật", () => {
    vi.stubEnv("NEXT_PUBLIC_NGAY_GIA_LAP", "");
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-03-05T03:00:00Z"));
    expect(layHomNay().toISOString()).toBe("2027-03-05T03:00:00.000Z");
  });

  it("đặt biến thì trả ngày giả lập", () => {
    vi.stubEnv("NEXT_PUBLIC_NGAY_GIA_LAP", "2026-11-25T12:00:00+07:00");
    expect(chuanHoaNgay(layHomNay())).toBe("2026-11-25");
    expect(chuanHoaNgay()).toBe("2026-11-25");
  });

  it("biến sai định dạng thì rơi về ngày thật", () => {
    vi.stubEnv("NEXT_PUBLIC_NGAY_GIA_LAP", "khong-phai-ngay");
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-03-05T03:00:00Z"));
    expect(layHomNay().toISOString()).toBe("2027-03-05T03:00:00.000Z");
  });

  it("production luôn dùng ngày thật", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_NGAY_GIA_LAP", "2026-11-25T12:00:00+07:00");
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-03-05T03:00:00Z"));
    expect(layHomNay().toISOString()).toBe("2027-03-05T03:00:00.000Z");
  });
});
