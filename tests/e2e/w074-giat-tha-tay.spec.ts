import { test, expect } from "@playwright/test";
import { doWebGl } from "./fixtures";

// 06/12: điện thoại mặc định phát video (video_dien_thoai); bài này đo chuỗi khung nên ép ?video=0
const URLS = ["/?fps=1&video=0", "/?glb=1&fps=1"] as const;

test.describe("W074 · Đo giật 2 giây sau thả tay ở khối LOPOE điện thoại (DIR-037)", () => {
  test("/?bot-nuoc=1 trên 390×844: chai đổi hình trong đoạn giữ bọt nước (0.55 ≠ 0.58 và 0.64 ≠ 0.67)", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      localStorage.setItem("vive_da_khao_sat", "true");
      document.cookie = "vive_da_khao_sat=true; path=/; max-age=2592000";
    });
    await page.goto("/?bot-nuoc=1", { waitUntil: "domcontentloaded" });
    await expect(page.locator("#lopoe")).toBeVisible({ timeout: 20000 });

    await page.evaluate(() => {
      document.querySelector("#lopoe")?.scrollIntoView({ behavior: "instant" });
    });
    await page.waitForFunction(
      () =>
        performance
          .getEntriesByType("resource")
          .some((e) => e.name.includes(".webp") && /khung/.test(e.name)),
      undefined,
      { timeout: 30000 },
    );

    const bamToanBo = () =>
      page.evaluate(() => {
        const cv = document.querySelector("#lopoe canvas") as HTMLCanvasElement | null;
        if (!cv) return 0;
        const ctx = cv.getContext("2d");
        if (!ctx) return 0;
        const d = ctx.getImageData(0, 0, cv.width, cv.height).data;
        let h = 2166136261;
        for (let i = 0; i < d.length; i += 4) {
          h = Math.imul(h ^ d[i], 16777619);
          h = Math.imul(h ^ d[i + 1], 16777619);
          h = Math.imul(h ^ d[i + 2], 16777619);
          h = Math.imul(h ^ d[i + 3], 16777619);
        }
        return h >>> 0;
      });

    const cuonVaBam = async (q: number, khacVoi?: number) => {
      await page.evaluate((p) => {
        const el = document.querySelector("#lopoe");
        if (!el) return;
        const r = el.getBoundingClientRect();
        const startY = window.scrollY + r.top;
        const maxDai = Math.max(1, r.height - window.innerHeight);
        window.scrollTo({
          top: Math.round(startY + maxDai * p),
          behavior: "instant",
        });
      }, q);
      // Chờ có điều kiện: canvas đã vẽ xong (hash > 0) và, nếu có mốc so sánh,
      // đã đổi khỏi hash của mốc trước (WebKit CI chậm có thể vẽ trễ).
      let truoc = -1;
      await expect
        .poll(
          async () => {
            const sau = await bamToanBo();
            const oDinh = sau > 0 && sau === truoc;
            truoc = sau;
            if (!oDinh) return 0;
            return khacVoi !== undefined && sau === khacVoi ? 0 : sau;
          },
          { timeout: 30000, intervals: [300] },
        )
        .toBeGreaterThan(0);
      return truoc;
    };

    const hash055 = await cuonVaBam(0.55);
    const hash058 = await cuonVaBam(0.58, hash055);
    const hash064 = await cuonVaBam(0.64);
    const hash067 = await cuonVaBam(0.67, hash064);
    console.log(
      `[W074-BOT-NUOC] 0.55=${hash055} 0.58=${hash058} 0.64=${hash064} 0.67=${hash067}`,
    );
    expect(hash055).toBeGreaterThan(0);
    expect(hash058).toBeGreaterThan(0);
    expect(hash064).toBeGreaterThan(0);
    expect(hash067).toBeGreaterThan(0);
    expect(hash058).not.toBe(hash055);
    expect(hash067).not.toBe(hash064);
  });

  for (const url of URLS) {
    test(`${url} trên 390×844: không long task > 100ms và FPS trung vị >= 50 trong 2s sau thả tay`, async ({
      page,
      browserName,
    }) => {
      test.setTimeout(120000);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.addInitScript(() => {
        const origDrawImage = CanvasRenderingContext2D.prototype.drawImage;
        let lastImg: unknown = null;
        const w = window as unknown as {
          __w074Hook?: {
            active: boolean;
            newDraws: number[];
            rafCount: number;
            repeatedRafs: number;
            lastRafDrawCount: number;
          };
        };
        w.__w074Hook = {
          active: false,
          newDraws: [],
          rafCount: 0,
          repeatedRafs: 0,
          lastRafDrawCount: 0,
        };
        CanvasRenderingContext2D.prototype.drawImage = function (...args: unknown[]) {
          try {
            if (
              w.__w074Hook?.active &&
              this.canvas &&
              typeof this.canvas.closest === "function" &&
              this.canvas.closest("#lopoe")
            ) {
              const img = args[0];
              if (img !== lastImg) {
                lastImg = img;
                w.__w074Hook.newDraws.push(performance.now());
              }
            }
          } catch {
            // ignore
          }
          return (origDrawImage as (...a: unknown[]) => void).apply(this, args);
        };
      });

      const cdp =
        browserName === "chromium"
          ? await page.context().newCDPSession(page)
          : null;
      if (cdp) {
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      }

      try {
        await page.goto(url, { waitUntil: "domcontentloaded" });
        const lopoe = page.locator("#lopoe");
        await expect(lopoe).toBeVisible({ timeout: 20000 });

        await page.evaluate(() => {
          const el = document.querySelector("#lopoe");
          if (el) el.scrollIntoView({ behavior: "instant" });
        });

        await page.waitForFunction(
          () =>
            Array.isArray(
              (window as unknown as { __lopoeFps?: number[] }).__lopoeFps,
            ) &&
            performance
              .getEntriesByType("resource")
              .some((e) => e.name.includes(".webp") && /khung/.test(e.name)),
          undefined,
          { timeout: 30000 },
        );
        await page.waitForTimeout(800);

        // Vuốt nhanh 250ms rồi thả tay vào quán tính 1s + 0.5s ổn định (cửa sổ đo 1.5s)
        const kq = await page.evaluate(async () => {
          const w = window as unknown as {
            __lopoeFps?: number[];
            __w074LongTasks?: number[];
            __w074Observer?: PerformanceObserver;
            __w074Hook?: {
              active: boolean;
              newDraws: number[];
              rafCount: number;
              repeatedRafs: number;
              lastRafDrawCount: number;
            };
          };
          w.__w074LongTasks = [];
          try {
            const obs = new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) {
                w.__w074LongTasks?.push(entry.duration);
              }
            });
            obs.observe({ entryTypes: ["longtask"] });
            w.__w074Observer = obs;
          } catch {
            // WebKit không hỗ trợ longtask observer
          }

          const el = document.querySelector("#lopoe");
          if (!el) {
            return {
              frameCount: 0,
              medianFps: 0,
              medDt: 1000,
              maxLongTaskMs: 0,
              countOver100ms: 0,
              newFrameDraws: 0,
              maxGapNewFrameMs: 1500,
              repeatedFrames: 0,
            };
          }
          const r = el.getBoundingClientRect();
          const startY = window.scrollY + r.top;
          const maxDai = Math.max(1, r.height - window.innerHeight);

          for (let i = 1; i <= 10; i++) {
            const q = 0.05 + 0.2 * (i / 10);
            window.scrollTo({
              top: Math.round(startY + maxDai * q),
              behavior: "instant",
            });
            await new Promise((res) => setTimeout(res, 25));
          }

          if (w.__lopoeFps) w.__lopoeFps.length = 0;
          if (w.__w074LongTasks) w.__w074LongTasks.length = 0;
          const hook = w.__w074Hook!;
          hook.newDraws = [];
          hook.rafCount = 0;
          hook.repeatedRafs = 0;
          hook.lastRafDrawCount = 0;
          hook.active = true;

          const tStart = performance.now();
          let measuring = true;
          let rafId = 0;
          const tickRaf = () => {
            if (!measuring) return;
            hook.rafCount++;
            const cur = hook.newDraws.length;
            if (cur === hook.lastRafDrawCount) {
              hook.repeatedRafs++;
            }
            hook.lastRafDrawCount = cur;
            rafId = requestAnimationFrame(tickRaf);
          };
          rafId = requestAnimationFrame(tickRaf);

          for (let j = 1; j <= 33; j++) {
            const easeOut = 1 - Math.pow(1 - j / 33, 2.2);
            const q = 0.25 + 0.33 * easeOut;
            window.scrollTo({
              top: Math.round(startY + maxDai * q),
              behavior: "instant",
            });
            await new Promise((res) => setTimeout(res, 30));
          }
          const elapsed = performance.now() - tStart;
          if (elapsed < 1500) {
            await new Promise((res) => setTimeout(res, 1500 - elapsed));
          }

          measuring = false;
          cancelAnimationFrame(rafId);
          hook.active = false;
          w.__w074Observer?.disconnect();

          const draws = hook.newDraws;
          let maxGapNewFrameMs = 0;
          if (draws.length >= 2) {
            for (let i = 1; i < draws.length; i++) {
              const gap = draws[i] - draws[i - 1];
              if (gap > maxGapNewFrameMs) maxGapNewFrameMs = gap;
            }
          } else {
            maxGapNewFrameMs = 1500;
          }

          const dts = [...(w.__lopoeFps ?? [])].filter((d) => d > 0);
          const sorted = [...dts].sort((a, b) => a - b);
          const medDt = sorted.length
            ? sorted[Math.floor(sorted.length / 2)]
            : 1000;
          const medianFps = Math.round((1000 / medDt) * 10) / 10;
          const tasks = w.__w074LongTasks ?? [];
          const maxLongTaskMs = tasks.length
            ? Math.round(Math.max(...tasks) * 10) / 10
            : 0;
          const countOver100ms = tasks.filter((d) => d > 100).length;
          return {
            frameCount: dts.length,
            medianFps,
            medDt: Math.round(medDt * 10) / 10,
            maxLongTaskMs,
            countOver100ms,
            newFrameDraws: draws.length,
            maxGapNewFrameMs: Math.round(maxGapNewFrameMs * 10) / 10,
            repeatedFrames: hook.repeatedRafs,
          };
        });

        console.log(
          `[W074-METRICS browser=${browserName} url=${url}] ${JSON.stringify(kq)}`,
        );

        const gl = await doWebGl(page);
        // WebKit headless trên CI không có GPU nhưng báo renderer chung ("Apple GPU"): coi là phần mềm.
        if (browserName !== "chromium" && process.env.CI) gl.phanMem = true;
        test.info().annotations.push({ type: `fps ${url}`, description: JSON.stringify(kq) });
        test.info().annotations.push({ type: `webgl ${url}`, description: gl.phanMem ? `WebGL phần mềm (${gl.renderer}), chỉ ghi số` : gl.renderer });
        // Chức năng: có vẽ khung. Ngưỡng hiệu năng chỉ áp khi có GPU thật.
        expect(kq.frameCount, "phải có khung được vẽ").toBeGreaterThan(1);
        if (gl.phanMem) {
          console.log(`[W074 url=${url}] WebGL phần mềm (${gl.renderer}), chỉ ghi số, không assert ngưỡng`);
        } else {
          expect(kq.frameCount).toBeGreaterThan(10);
        }
        if (browserName === "chromium" && !gl.phanMem) {
          expect(kq.maxLongTaskMs).toBeLessThanOrEqual(100);
          expect(kq.medianFps).toBeGreaterThanOrEqual(50);
        }
      } finally {
        if (cdp) {
          await cdp
            .send("Emulation.setCPUThrottlingRate", { rate: 1 })
            .catch(() => {});
        }
      }
    });
  }
});
