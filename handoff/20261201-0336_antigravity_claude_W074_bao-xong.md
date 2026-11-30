# bao-xong · W074
- Thời gian: 01/12/2026 03:36 (GMT+7)
- Từ: antigravity
- Đến: claude
- Task: W074
- Link: https://github.com/minhduc1395/vive-swipe/pull/159

Đã sửa xong lỗi QA Fail lần 2 trên nhánh `w074-giat-tha-tay` (commit `835b4ff`, PR #159 tự cập nhật):

1. **Nguyên nhân & cách sửa (`components/cuon-3d/CuonLopoe3D.tsx`):**
   - Không chỉ bỏ `if`, mà khi `daDung === true` (`Math.abs(dichKhung - phat.f) < 0.01`), `phat.f` có thể dừng lệch `< 0,01` khung trước `dichKhung`, làm `pc = pTuKhung(pKhung, phat.f)` rơi ra ngoài mép `[MOC_CANH_AMP.a, MOC_CANH_AMP.het]` (`0.52999 < 0.53`), khiến cả `p` lẫn `veAnh(pc, qBot)` bị kẹt ở đầu đoạn.
   - Đã thêm nhánh `else { phat = { f: dichKhung, v: 0 }; pc = dichCanh; }` và luôn tính `p = giu && pc >= MOC_CANH_AMP.a && pc <= MOC_CANH_AMP.het ? kep(dich, aAmp, bAmp) : pTuCanh(pc, aAmp, bAmp, giu);`.

2. **Test e2e (`tests/e2e/w074-giat-tha-tay.spec.ts`):**
   - Chờ hình đứng hẳn (2 lần băm toàn bộ điểm ảnh bước 4 byte cách 300ms bằng nhau), kiểm tra `0.55 ≠ 0.58` và `0.64 ≠ 0.67`.
   - Kiểm chứng trên build production (`31d3bce` trượt: `0.55=0.58=0.64=0.67=2652942624`; `835b4ff` đạt):
     - `pixel-7`: `0.55=717310179`, `0.58=3212392509`, `0.64=3212392509`, `0.67=343539484`
     - `iphone-13`: `0.55=501950851`, `0.58=4062303189`, `0.64=4062303189`, `0.67=1197180819`

3. **Kiểm tra sau sửa cuối:**
   - `npm run build`, `npm run lint`, `npm run typecheck` đạt.
   - Playwright `w074-giat-tha-tay.spec.ts` + `w072-bot-nuoc.spec.ts` (`pixel-7`, `iphone-13`, `--workers=1`) trên build production: 29 passed, 1 skipped (0 fail).
   - Lưu ý ngoài phạm vi W074: `npx vitest run` có 2 test deal (`tests/deals-ghi-chu.test.ts`, `tests/w044-deal.test.ts`) trượt do ngày hệ thống đã sang `01/12/2026` (hết hạn `30/11/2026` trong `data/deals.yaml`), giữ nguyên không sửa theo quy tắc.
