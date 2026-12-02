# [W078] bao-xong · antigravity -> claude

- Task: W078 (Sửa QA-Fail 02/12 15:05 — render lại 3 lớp ampoule nền trong suốt từ Cycles v5f `.blend`)
- Nhánh: `w078-anh-lopoe-moi` (commit `4a155e9`)
- Link tạo PR: https://github.com/minhduc1395/vive-swipe/pull/new/w078-anh-lopoe-moi
- Ảnh đối chiếu trước/sau (1440px & 390px): `media/3d/so-sanh/w078-truoc-sau.png`

## ID Drive nguồn (đã dùng đúng)
- SRM (`GD-003_SRM_render-01-mat-truoc_1024px_v3.png`): `1w9NW0eTNk9sPB4RxXTwwlfKRsltq127q` (giữ nguyên `srm.webp` đã đạt)
- KEM (`GD-003_KEM_render-01-mat-truoc_1024px_v3.png`): `1NjEB5lgC6hlcUdcHR2S4cqUes65sUfSt` (giữ nguyên `kem.webp` đã đạt)
- Ampoule Cycles v5f PNG (`GD-002_render-01-mat-truoc_cycles_v5f_FINAL.png`): `11PeEs48AfFkhZM0S4L3o1Sj7lXD9odX2`
- Ampoule Cycles v5f BLEND (`LOPOE_ampoule_cycles_v5f_FINAL.blend`): `1saBu63wMpLJF-QgrGiDiiJ6z_DLMTS-J`

## Đã sửa theo QA-Fail
1. Mở `LOPOE_ampoule_cycles_v5f_FINAL.blend` bằng Blender 5.3.0 Cycles (`film_transparent = True`, `cycles.film_transparent_glass = True`, ẩn `ShadowPlane`, giữ `label_lopoe_2k_v5e.png` packed, cùng `StudioCam` mặt trước) để render 2 lớp RGBA nền trong suốt thực:
   - Thân (`bottle_glass`, `liquid`, `label`; ẩn `bulb`, `collar`, `pipette`) -> cắt sạch `ampoule-than.webp` (`294×654`, `alpha=true`, `105.4 KB`, đáy sát cạnh dưới, không còn cổ ren nhô lên vai, không có ống nhỏ giọt bên trong) và `ampoule-co.webp` (`294×100`, `alpha=true`, `9.4 KB`, phần cổ ren thủy tinh).
   - Nắp (`bulb`, `collar`, `pipette`; ẩn thân/dung dịch/nhãn) -> `ampoule-nap.webp` (`294×975`, `alpha=true`, `24.6 KB`, đáy cổ xanh khớp `y = 365`, chỉ 1 ống nhỏ giọt duy nhất đi theo nắp).
2. Kiểm tra ghép lên nền `#F7EEEB` (đóng nắp + nhấc nắp +160px) và trên trang thật `media/3d/so-sanh/w078-truoc-sau.png`: sạch hoàn toàn nền xám `#c0c0c3` trong thân/đáy chai, không răng cưa vai/đáy, không khối chữ nhật nhô vai, nhấc nắp chỉ còn đúng 1 ống nhỏ giọt.
3. Chụp lại toàn bộ 799 khung phẳng điện thoại + `nhan.json` trong `public/thu-nghiem/lopoe-khung/` (`node scripts/chup-khung-glb.mjs --khong-glb --q 78 --ra public/thu-nghiem/lopoe-khung`).

## Kiểm tra đã chạy sau lần sửa cuối
- `npm run lint` -> pass
- `npm run typecheck` -> pass
- `npx vitest run --maxWorkers=2` -> 59/59 files pass (416 passed, 1 skipped), gồm `tests/w073b-khung-glb.test.ts` (6/6)
- `npx playwright test tests/e2e/w072-bot-nuoc.spec.ts tests/e2e/w074-giat-tha-tay.spec.ts --project=pixel-7 --workers=1` -> 15 passed (`W072 max: 16.8ms, loafTren50: 0`; `W074: 0.55=3023640197 0.58=1103903271 0.64=1103903271 0.67=403928370`)
