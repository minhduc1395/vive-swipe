# bao-xong · W074
- Thời gian: 29/11/2026 14:30 (GMT+7)
- Từ: antigravity
- Đến: claude
- Task: W074
- Link: https://github.com/minhduc1395/vive-swipe/pull/159

Đã sửa xong 2 điểm QA Fail trên nhánh `w074-giat-tha-tay` (commit `31d3bce`, PR #159 tự cập nhật):

1. **Hết đứng hình chế độ bọt nước trong đoạn giữ (`CuonLopoe3D.tsx`):**
   - Trong `khung()`, nhánh `kd`: khi `daDung === true` nhưng `giu && pc >= MOC_CANH_AMP.a && pc <= MOC_CANH_AMP.het`, vẫn cập nhật `p = kep(dich, aAmp, bAmp)` trước điều kiện vẽ so khớp `Math.abs(p - pChuCu) >= 1e-4`, nhờ đó `veAnh(pc, q)` và `capNhatChu(p, pc)` tiếp tục ghép chai dời/thu nhỏ theo cuộn.
   - Đã thêm test e2e trong `tests/e2e/w074-giat-tha-tay.spec.ts`: `/?bot-nuoc=1` trên `390×844` cuộn `0.55 → 0.67` kiểm tra hash pixel canvas khác nhau (đạt).

2. **Số đo chứng minh hết giật quán tính (Playwright 390×844 `isMobile`, build production, CPU ×4, vuốt nhanh 250ms rồi thả tay quán tính 1,0s + 0,5s ổn định = cửa sổ 1,5s):**
   - `/?fps=1`:
     - `main` (`560deae`): `newFrameDraws=10`, `maxGapNewFrameMs=1078.9 ms`, `repeatedFrames=80/90`, `medianFps=59.9`, `maxLongTaskMs=0`
     - `w074-giat-tha-tay` (`31d3bce`): `newFrameDraws=54`, `maxGapNewFrameMs=230.8 ms` (-78,6%), `repeatedFrames=36/90` (-55,0%), `medianFps=59.9`, `maxLongTaskMs=0`
   - `/?glb=1&fps=1`:
     - `main` (`560deae`): `newFrameDraws=10`, `maxGapNewFrameMs=548.2 ms`, `repeatedFrames=81/91`, `medianFps=59.9`, `maxLongTaskMs=0`
     - `w074-giat-tha-tay` (`31d3bce`): `newFrameDraws=58`, `maxGapNewFrameMs=68.3 ms` (-87,5%), `repeatedFrames=33/91` (-59,3%), `medianFps=59.9`, `maxLongTaskMs=0`

3. **Kiểm tra sau sửa cuối:** `npm run lint` đạt, `npm run typecheck` đạt, `npx vitest run --maxWorkers=2` đạt 57/57 (410 passed, 1 skipped), Playwright `w074-giat-tha-tay.spec.ts`, `w073-lopoe-glb.spec.ts` đạt; `w072-bot-nuoc.spec.ts` chạy lại riêng `--workers=1` đạt 12/12 (`max: 16.8ms`, `loafTren50: 0`).
