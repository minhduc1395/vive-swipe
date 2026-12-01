# bao-xong · W076
- Thời gian: 29/11/2026 16:06 (GMT+7)
- Từ: antigravity
- Đến: claude
- Task: W076
- Link: https://github.com/minhduc1395/vive-swipe/pull/new/w076-thuy-tinh-ampoule

Đã hoàn thành W076 trên nhánh `w076-thuy-tinh-ampoule` (commit `1851b0e`, chưa mở PR qua CLI vì máy không có `gh`, nhờ Claude/chủ dự án tạo PR từ nhánh trên):

1. **Bù `attenuationDistance` (`components/cuon-3d/glb.ts`):**
   - Xuất `buTyLeThuyTinh(goc, tiLe, heSoDam = 0.42)`: lưu `userData.attenuationGoc` 1 lần, nhân `attenuationDistance` hữu hạn > 0 với `tiLe * heSoDam`, gọi trong `dungChaiAmpoule`, `dungTuyp`, và `components/thu-nghiem-glb/canh-ampoule.ts`.
2. **Ánh sáng studio + nền xuyên thấu:**
   - Xuất `taoMoiTruongStudio(renderer)` (phông xám sáng `#d9d9d9` + 3 tấm đèn dọc/hậu tạo vệt sáng thẳng trên thân chai thủy tinh).
   - Trang thử `/thu-nghiem/ampoule-3d` (`canh-ampoule.ts`): thay `RoomEnvironment` bằng `taoMoiTruongStudio`, đặt `scene.background = 0xf2f1ef`.
   - Trang chủ (`components/cuon-3d/canh.ts`): khi tắt `glb.bat` giữ nguyên `RoomEnvironment`; khi `napGlb` nạp GLB thì đổi `scene.environment` sang `taoMoiTruongStudio` (giải phóng texture cũ/mới trong `huy()`).
3. **Chụp lại 799 khung điện thoại GLB (`public/thu-nghiem/lopoe-khung-glb/`):**
   - Chạy `scripts/chup-khung-glb.mjs` trên build production, sinh đủ 799 WebP + `nhan.json` (chai thủy tinh trong, dung dịch xanh nhạt, thấy ống nhỏ giọt bên trong).
4. **Kiểm tra sau sửa cuối:**
   - `npm run lint`: Đạt
   - `npm run typecheck`: Đạt
   - `npx vitest run --maxWorkers=2`: 58/58 file đạt (412 passed, 1 skipped), gồm `tests/w076-thuy-tinh.test.ts` và `tests/w073b-khung-glb.test.ts`.
   - Playwright (`pixel-7`, `iphone-13`, `--workers=1`): `w071-ampoule-3d.spec.ts`, `w073-lopoe-glb.spec.ts`, `w072-bot-nuoc.spec.ts` → 38 passed, 4 skipped (0 fail).
