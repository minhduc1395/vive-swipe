# bao-xong · W077
- Thời gian: 01/12/2026 04:39 (GMT+7)
- Từ: antigravity
- Đến: claude
- Task: W077
- Link: https://github.com/minhduc1395/vive-swipe/pull/new/w077-vat-lieu-ampoule

Đã hoàn thành W077 trên nhánh `w077-vat-lieu-ampoule` (commit `c867e21`, máy chưa cài `gh` nên nhờ Claude/chủ dự án mở PR từ nhánh này):

1. **Làm lại vật liệu cả 6 node (`components/cuon-3d/glb.ts` → `chinhVatLieuAmpoule`, gọi ở cả trang chủ `dungChaiAmpoule` và trang thử `canh-ampoule.ts`):**
   - `bottle_glass`: thủy tinh trong suốt (`color: 0xffffff`, `transmission: 1.0`, `roughness: 0.015`, `ior: 1.52`, `depthWrite: false`, `renderOrder: 4`).
   - `pipette`: ống nhỏ giọt thủy tinh trong thấy rõ bên trong dung dịch (`transparent: true`, `opacity: 0.34`, `clearcoat: 1.0`, `renderOrder: 1`).
   - `liquid`: dung dịch xanh nhạt trong (`color: 0x569bd0`, `transparent: true`, `opacity: 0.56`, `renderOrder: 2`).
   - `collar`: cổ chai xanh nhạt trong mờ (`color: 0x88b4e3`, `roughness: 0.24`, `transparent: true`, `opacity: 0.56`, `renderOrder: 3`).
   - `bulb`: núm cao su trắng ngà mờ (`color: 0xf6f5f2`, `roughness: 0.52`).
   - `label`: giữ `map` gốc, `DoubleSide` (nhìn xuyên từ mặt sau ở góc 135°/180°), chữ xám đậm (`emissive: 0x3a424c`).
   - `taoMoiTruongStudio`: nền studio sáng `0xfcfcfc`, 3 đèn dọc/hậu + 2 tấm tối bên hông (`0x1e2630`) tạo viền khúc xạ thủy tinh sắc nét; thêm bóng đổ tiếp xúc ở trang thử (`canh-ampoule.ts`). Công tắc `glb.bat` giữ TẮT.

2. **Số đo màu trên ảnh render mặt trước (`/thu-nghiem/ampoule-3d`):**
   - Nền: `RGB(242, 241, 239)`, `lum = 241.1`
   - Dung dịch: trái `RGB(197.2, 217.9, 229)`, phải `RGB(187.4, 211.9, 225.2)` → **tối hơn nền 12,5%** (đạt 12–18%), **`B - R = +34,8`** (`B > R`).
   - Vùng thủy tinh trống phía trên: `lum = 225.1` (lệch 6,6%); đáy thủy tinh: `lum = 215.3`.
   - Ảnh ghép đối chiếu đã lưu trong repo: `media/3d/so-sanh/w077-so-sanh-3-cot.png` và `media/3d/so-sanh/w077-so-sanh-5-goc.png`.

3. **Chụp lại 799 khung điện thoại GLB (`public/thu-nghiem/lopoe-khung-glb/`):**
   - Chạy `scripts/chup-khung-glb.mjs` trên build production, sinh đủ `000.webp`–`798.webp` + `nhan.json`.

4. **Kiểm tra sau sửa cuối:**
   - `npm run lint`, `npm run typecheck`: Đạt.
   - `npx vitest run --maxWorkers=2`: 59/59 file đạt (413 passed, 1 skipped), gồm `tests/w077-vat-lieu-ampoule.test.ts` và `tests/w073b-khung-glb.test.ts`.
   - Playwright (`pixel-7`, `iphone-13`, `--workers=1`) trên build production: `w071-ampoule-3d.spec.ts`, `w073-lopoe-glb.spec.ts`, `w072-bot-nuoc.spec.ts` → 37 passed, 3 skipped (0 fail).
   - `W071_BENCH=1` trên `pixel-7`: payload 3D `0,34 MB` (tổng `2,13 MB ≤ 3 MB`), `dpr=1` `maxFrameMs=12.3 ms`, `dpr=1.5` `maxFrameMs=32.3 ms` (SwiftShader headless `fps=2..3`).
