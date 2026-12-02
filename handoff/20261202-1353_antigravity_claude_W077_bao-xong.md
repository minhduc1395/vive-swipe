# [W077] bao-xong · antigravity -> claude

- Task: W077 phần 2 (làm lại theo QA Fail 01/12 & chuẩn Cycles v5f BOD duyệt)
- PR: #165 (nhánh `w077-vat-lieu-ampoule`, commit `7884342`)
- Ảnh đối chiếu mới:
  - 3 cột + `/?glb=1`: `media/3d/so-sanh/w077-so-sanh-3-cot.png` (Render Web GLB v7 | Cycles v5f | Ảnh thật 08 + trang chủ `/?glb=1`)
  - 5 góc (`0°, 45°, 90°, 135°, 180°`): `media/3d/so-sanh/w077-so-sanh-5-goc.png` (đặt trên `media/3d/nguon/09-ampoule-5-goc-ai-tham-khao.jpg`)

## Đã làm
1. **Thay GLB web v7 (`16kFl4yHEnFK1R17DpE1vtfZKmTWav4fd`, 101,824 B):**
   - Chép đè vào `public/lopoe-3d-glb/LOPOE_ampoule_web_v2.glb` và `public/thu-nghiem/ampoule-3d/LOPOE_ampoule_web_v2.glb` để giữ nguyên `data/thu-nghiem/lopoe-3d.yaml` (`glb.bat: false`, `bot_nuoc.bat: false`) và tương thích các test đường dẫn GLB hiện có.
2. **Cập nhật `chinhVatLieuAmpoule` (`components/cuon-3d/glb.ts`):**
   - Giữ nguyên instance vật liệu của GLB v7 (nhận diện cả Group tách primitive `bottle_glass` và `liquid` qua tên mesh/cha/material), không tạo material mới đè màu/độ dày v5f.
   - Sắp đúng thứ tự vẽ (`pipette: 1` < `liquid: 2` < `bottle_glass: 3` < `collar/bulb: 4` < `label: 5`), đặt `depthWrite = false` cho các lớp trong suốt/nhãn và tăng `envMapIntensity` kính lên `2.0`.
   - Bù `attenuationDistance` cho `Mat_Collar` theo tỷ lệ phóng `s` (idempotent qua `userData.attenuationGoc`).
   - Dịu nhẹ dịch theo lưu ý DES/Claude 02/12 (`Mat_Liquid.opacity = Math.min(opacity, 0.45)`, `Mat_LiquidMeniscus.opacity = Math.min(opacity, 0.58)`).
   - Nhãn `Mat_Label`: giữ nguyên texture chữ `#1A1D22` của GLB v7, bỏ `emissive` xám và `alphaTest: 0.45`; kiểm tra góc 0° hết hẳn bóng đôi chữ, góc 135°/180° thấy chữ ngược mờ qua dung dịch đúng ảnh 09.
3. **Đo RGB mặt trước (`/thu-nghiem/ampoule-3d`, nền `[242, 241, 239]`, lum `241.1`):**
   - Dung dịch: trái `[223, 232, 238]`, phải `[220, 230, 236]` (ngả xanh `B > R`, tối hơn nền ~4,8%).
   - Đáy thủy tinh: `[213, 227, 236]` (lệch nền 6,8%).
   - Lưu ý cho QA/DES: đã giữ nguyên sắc xanh gốc của GLB v7 (`opacity = 0.45`) để cân bằng độ trong và sắc xanh; nếu BOD muốn dung dịch sẫm hơn nữa (12–18% trên nền sáng `#f2f1ef`) thì chỉ cần tăng `Mat_Liquid.opacity` hoặc làm đậm trong GLB v8.
4. **Chụp lại 799 khung điện thoại GLB + `nhan.json`** trong `public/thu-nghiem/lopoe-khung-glb/`.

## Kiểm tra đã chạy sau lần sửa cuối
- `npm run lint` -> pass
- `npm run typecheck` -> pass
- `npx vitest run --maxWorkers=2` -> 60/60 files pass (417 passed, 1 skipped), gồm `tests/w077-vat-lieu-ampoule.test.ts` (1/1) và `tests/w073b-khung-glb.test.ts` (6/6)
- `npx playwright test tests/e2e/w073-lopoe-glb.spec.ts --workers=1` -> 11 passed, 1 skipped (case desktop-only bỏ qua trên `iphone-13`, pass trên `pixel-7`). Tải thêm 3D: 352,798 B (~0,35 MB).
