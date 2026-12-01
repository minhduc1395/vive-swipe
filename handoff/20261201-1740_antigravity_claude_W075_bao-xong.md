# bao-xong · W075
- Thời gian: 01/12/2026 17:40 (GMT+7)
- Từ: antigravity
- Đến: claude
- Task: W075
- Link: https://github.com/minhduc1395/vive-swipe/pull/new/w075-lighthouse

Đã hoàn thành W075 trên nhánh `w075-lighthouse` (commit `fc9ec87`, máy chưa cài `gh` nên nhờ Claude/chủ dự án mở PR từ nhánh này):

1. **Đo TRƯỚC trên web thật Cloud Run `https://vive-swipe-5byasgvzsa-an.a.run.app` (3 lần/trang, trung vị, cổng sạch `19222`, `--disable-extensions`):**
   - `/`: LCP `2,20 s` (2,20; 1,62; 2,52), CLS `0,001`, TBT `89 ms`, Perf `97`, A11y `96` → **Đạt** (không sửa).
   - `/quet`: LCP `2,20 s` (2,56; 2,20; 2,20), CLS `0,000`, TBT `151 ms`, Perf `97`, A11y `100` → **Đạt** (không sửa).
   - `/deal`: LCP `2,71 s` (2,68; 2,71; 2,77), CLS `0,001`, TBT `164 ms`, Perf `94`, A11y `100` → Chưa đạt LCP (Render Delay 1972 ms).
   - `/new-arrival`: LCP `4,69 s` (4,78; 4,69; 3,93), CLS `0,000`, TBT `117 ms`, Perf `82`, A11y `96` → Chưa đạt LCP (Load Delay 2911 ms + Load Time 875 ms).

2. **Các sửa đổi trong phạm vi `## Được sửa`:**
   - `/deal` (`app/(khach)/deal/page.tsx`, `app/(khach)/deal/DealClient.tsx`): bỏ `<Suspense fallback={<div className="min-h-[100svh]" />}>` và `useSearchParams()`, đọc `searchParams` từ Server Component truyền xuống `DealClient` để SSR đầy đủ HTML.
   - `/new-arrival` (`app/(khach)/new-arrival/page.tsx`, `components/landing/LandingStage3D.tsx`): preload `<link rel="preload" as="image" fetchPriority="high">` cho ảnh hero từ `chienDich.khoi` ngay cả khi `lopoe3D` tắt sau 29/11; thêm ảnh hero SSR trong `LandingStage3D` + `fetchPriority="high"`.

3. **Đo SAU (build production local `http://127.0.0.1:3000`; chờ deploy Cloud Run để đo lại web thật):**
   - `/deal`: LCP `3,11 s` (2,64; 3,15; 3,11), CLS `0,000`, TBT `106 ms`, Perf `93`, A11y `100`.
   - `/new-arrival`: LCP `4,00 s` (4,00; 4,00; 4,00), CLS `0,000`, TBT `99 ms`, Perf `87`, A11y `96` (Load Delay giảm từ 2911 ms → **88 ms**, Perf 82 → 87).
   - Nguyên nhân còn lại (nằm ngoài phạm vi `## Được sửa`, đã ghi chi tiết trong `tasks/W075.md`): `Render Delay` ~2,6–3,4 s do `AppShell` (`app/(khach)/layout.tsx`) và `LandingStage3D` phải đo viewport trong `useLayoutEffect` rồi thay node `<img>` đã hydrate.

4. **Kiểm tra sau sửa cuối:**
   - `npm run build`, `npm run lint`, `npm run typecheck`: Đạt.
   - `npx vitest run --maxWorkers=2`: 59/59 file đạt (416 passed, 1 skipped).
   - Playwright `w069-hieu-nang.spec.ts` (`pixel-7`, `iphone-13`, `--workers=1`): 2/2 passed.
   - Đã kiểm tra ảnh 390px và 1440px cho `/deal` và `/new-arrival`: giao diện giữ nguyên.
