# [W081] bao-xong · antigravity -> claude

- Task: W081 · App Ca: tab chính thay Lối tắt, Bảng thông báo, Sổ tay
- Nhánh: `w081-ca-tab-thong-bao-so-tay` (commit `ca1d4a48`)
- Link tạo PR: https://github.com/minhduc1395/vive-swipe/pull/new/w081-ca-tab-thong-bao-so-tay

## Đã làm
1. **Tab chính (`app/nhan-vien/ca/ThanhTabCa.tsx`, `CaClient.tsx`, `HomNay.tsx`, `LichTruc.tsx`):**
   - Bỏ hẳn khối "Lối tắt" trên `Hôm nay`.
   - Máy tính/tablet (`>= 768px`): thanh tab ngang (`Hôm nay`, `Thông báo` + chấm đỏ chưa đọc, `Tồn hàng`, `Lịch trực`, `Lịch sử` link `/nhan-vien/ca/lich-su`, `Sổ tay`, `Quản lý` link `/nhan-vien/ca/quan-ly` cho `quan_tri`).
   - Điện thoại (`< 768px`): thanh dưới cố định 5 ô (SVG nội tuyến, `min-h-[52px]`, chừa `env(safe-area-inset-bottom)` + `pb-24` trên nội dung): `Hôm nay`, `Thông báo` + chấm đỏ, `Tồn hàng`, `Lịch sử`, `Thêm` (tấm trượt từ dưới đóng bằng `Esc` hoặc chạm nền: `Lịch trực`, `Sổ tay`, `Quản lý`, `Đăng xuất`).
   - Điều hướng qua `?tab=` (`hom-nay`, `thong-bao`, `ton-hang`, `lich-truc`, `so-tay`) để Back trình duyệt quay đúng tab; mở `actionLichTuan` cho staff xem `Lịch trực` chỉ đọc (`chiXem`).
2. **Bảng thông báo (`BangThongBao.tsx`, `actions-thong-bao.ts`, `kho-thong-bao-so-tay.ts`):**
   - Đọc/ghi `ca_thong_bao` + `ca_thong_bao_da_doc` (có kho tạm dev/e2e theo `vive_ca_dev_khoang`).
   - Lọc theo `dang_dung` và `hien_tu`–`hien_den`, ghim lên đầu, chip loại (`Sự kiện`, `Khuyến mãi`, `Chung`), mở xem ghi đã đọc ngay; thẻ nổi bật 1–2 bài trên `Hôm nay` + nút "Xem tất cả". Quản trị đăng/sửa/ẩn, xem `"Đã đọc X/Y"` (bỏ tài khoản thử).
3. **Sổ tay (`SoTay.tsx`, `MarkdownAnToan.tsx`, `lib/ca/thong-bao-so-tay.ts`):**
   - 8 mục khung theo 3 nhóm (`Dùng app Ca làm việc`, `Tại quầy`, `Liên hệ`), tìm không dấu, render markdown an toàn bằng React JSX (`phanTichMarkdown`, không HTML thô/script). Quản trị thêm/sửa có xem trước, đổi thứ tự lên/xuống, ẩn/hiện.
4. Cập nhật cuối `docs/modules/ca.md`. Không đụng `quan-ly/**`, `lich-su/**`, `lib/ca/quan-ly/**`.

## Kiểm tra đã chạy sau lần sửa cuối
- `npm run lint` -> pass
- `npm run typecheck` -> pass
- `npx vitest run --maxWorkers=2` -> 83/83 files pass (670 passed, 1 skipped), gồm `tests/ca-thong-bao-so-tay.test.ts` (3/3)
- `npm run build` -> pass
- `npx playwright test tests/e2e/ca-thong-bao-so-tay.spec.ts tests/e2e/ca-nhap.spec.ts tests/e2e/ca-quyen.spec.ts tests/e2e/ca-ton-hang.spec.ts --workers=1` -> **16 passed** (`1.7m`) trên cả `iphone-13` và `pixel-7`
- Chụp và kiểm tra trực tiếp 5 ảnh `1440×900` và `390×844` (Hôm nay, Thông báo, Sổ tay, thanh dưới + tấm Thêm): bố cục gọn, không tràn ngang, không bị che.

## Tiếp theo
Chuyển sang làm **W082 · Quản lý: đối chiếu tồn POS KiotViet với kho chung**.
