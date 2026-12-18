# bao-xong · W091
- Thời gian: 18/12/2026 13:02 (GMT+7)
- Từ: antigravity
- Đến: claude
- Task: W091
- Link: https://github.com/minhduc1395/vive-swipe/pull/new/w091-dang-nhap-khach-dot1

Hoàn thành W091 (Đăng nhập khách đợt 1) trên nhánh w091-dang-nhap-khach-dot1: hồ sơ bắt buộc /tai-khoan/ho-so (tên, ngày sinh, SĐT chuẩn hoá duy nhất, đồng ý chính sách), /dang-nhap?tiep= điều hướng vào hồ sơ nếu thiếu, /tai-khoan hiện tên + ngày sinh + SĐT che + nút Sửa hồ sơ, /giu-hang bắt buộc đăng nhập + đủ hồ sơ (tự điền tên & SĐT, chặn server can_dang_nhap khi bật cờ NEXT_PUBLIC_DANG_NHAP_EMAIL=1), mời đăng nhập nhẹ khi thích lần đầu và tự xoá món thích chưa đăng nhập sau 3 ngày. Kiểm thử: lint (0 lỗi, 0 warning), typecheck (0 lỗi), vitest 118/118 files (944 passed, 1 skipped), Playwright dang-nhap-dot1 + tai-khoan + giu-hang (26 passed, 4 skipped tắt cờ). Chưa rõ cần kiểm tra thêm: test thật trên Supabase VIVE_APPS khi bật SMTP vì e2e chạy bằng kho tạm và mock OTP.
