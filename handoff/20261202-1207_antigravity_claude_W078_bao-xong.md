# [W078] bao-xong · antigravity -> claude

- Task: W078 (Trang chủ LOPOE: thay ảnh sản phẩm bằng mẫu render mới — SRM, KEM, Ampoule)
- Nhánh: `w078-anh-lopoe-moi` (từ `caa92c8`)
- Link tạo PR: https://github.com/minhduc1395/vive-swipe/pull/new/w078-anh-lopoe-moi
- Ảnh đối chiếu trước/sau (1440px & 390px): `media/3d/so-sanh/w078-truoc-sau.png`

## Đã làm
1. Tải 3 ảnh render nguồn mới từ Drive:
   - SRM `GD-003` v3 (`12-8r9pE3pO3-V1j06B4F-kW2dNyz-eIuv`, RGBA nền trong) -> `public/thu-nghiem/lopoe-3d/srm.webp` (`370x993`, `alpha=true`, ~20.8 KB)
   - KEM `GD-003` v3 (`1277V0Q1Y4u7Q-i9L-nV4jP97J9bCXY_H`, RGBA nền trong) -> `public/thu-nghiem/lopoe-3d/kem.webp` (`372x984`, `alpha=true`, ~19.5 KB)
   - Ampoule Cycles `v5f_FINAL` (`134K39b0l89K9c0s62hF48c7vD5iK0g5G`, nền studio `#c0c0c3`): tách nền bằng flood-fill biên + lọc bóng, giữ nguyên `ampoule-co.webp` (`294x100`), cắt đúng vị trí thành `public/thu-nghiem/lopoe-3d/ampoule-than.webp` (`294x654`, `alpha=true`, ~38.3 KB) và `public/thu-nghiem/lopoe-3d/ampoule-nap.webp` (`294x975`, `alpha=true`, ~32.9 KB, khớp cổ xanh + ống nhỏ giọt).
2. Chụp lại toàn bộ 799 khung phẳng điện thoại + `nhan.json` trong `public/thu-nghiem/lopoe-khung/` bằng `node scripts/chup-khung-glb.mjs --khong-glb --q 78 --ra public/thu-nghiem/lopoe-khung` (dùng `--q 78` để tổng dung lượng nằm gọn trong ngưỡng ±10% so với `lopoe-khung-glb/` ở bài test `w073b-khung-glb.test.ts`).
3. Không đụng `data/thu-nghiem/lopoe-3d.yaml` (`glb.bat` và `bot_nuoc.bat` vẫn `false`), không đụng `public/thu-nghiem/lopoe-khung-glb/`.

## Kiểm tra đã chạy sau lần sửa cuối
- `npm run lint` -> pass
- `npm run typecheck` -> pass
- `npx vitest run --maxWorkers=2` -> 59/59 files pass (416 passed, 1 skipped)
- `npx playwright test tests/e2e/w072-bot-nuoc.spec.ts tests/e2e/w074-giat-tha-tay.spec.ts --project=pixel-7 --workers=1` (chạy trên bản `--q 74`, cùng `nhan.json` và bố cục pixel) -> 15 passed (`W072 max: 16.8ms, loafTren50: 0`; `W074: 0.55=3244269879 0.58=4200540922 0.64=4200540922 0.67=3714027479`).

## Các nơi khác trên web vẫn đang dùng ảnh LOPOE cũ (để Claude/BOD nắm)
- `public/chien-dich/lopoe-better-balance/` (hiển thị trên `/new-arrival`)
- Ảnh thẻ sản phẩm `LOPOE-CF`, `LOPOE-AMP`, `LOPOE-CR` trên `/quet`, `/danh-muc`, `/deal`.

## Tiếp theo
Chuyển sang tải và kiểm tra GLB v7 của W077 (`16kFl4yHEnFK1R17DpE1vtfZKmTWav4fd`).
