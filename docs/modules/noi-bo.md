# Module: noi-bo

## Mục đích
Trang nhân viên (tra mã giữ hàng tại booth) và trang quản trị; cron hết hạn giữ hàng và độ phổ biến.

## Thư mục và file chính
- `app/nhan-vien/`, `lib/nhan-vien/` (đăng nhập nhân viên, xác thực server).
- `app/quan-tri/`, `lib/admin/` (kho quản trị, luật deal cho quản trị, KiotViet).
- `app/api/cron/het-han-giu-hang`, `app/api/cron/pho-bien`.
- Test: `tests/nhan-vien.test.ts`, `quan-tri.test.ts`.

## Quy ước riêng
- Chỉ nhân viên đăng nhập mới xem được mã giữ hàng.
- Nhân viên booth dùng điện thoại: nút to, ít chữ.

## Lịch sử ngắn
- #136 (23/11) SĐT khách che ở server (`lib/nhan-vien/che-sdt.ts`): `/nhan-vien` chỉ nhận và hiện 4 số cuối; ô tìm khớp 4 số cuối còn thấy.
- #140 (23/11) `/nhan-vien` không nhận email khách: `actionLayDanhSachDon` bỏ trường `email` ở server (`boEmailKhach` trong `lib/nhan-vien/che-sdt.ts`).
- #198 (08/12) Nút "Đổi mật khẩu" cạnh "Đăng xuất" ở tab Giữ hàng và tab Ca làm việc: `app/nhan-vien/DoiMatKhau.tsx` (`NutDoiMatKhau`), `kiemMatKhauMoi` + `doiMatKhauNhanVien` trong `lib/nhan-vien/auth.ts` (đăng nhập lại để kiểm mật khẩu cũ rồi `updateUser`; chế độ thử giả lập thành công). Mật khẩu chỉ gửi Supabase Auth, không log, không lưu.
- #208 (09/12) Lần đầu đăng nhập + Quên mật khẩu. Cờ `user_metadata.phai_doi_mat_khau === true`: `dangNhapNhanVien` trả `phaiDoiMatKhau` và chưa lưu phiên ở máy; `DangNhapNhanVien` hiện `HopDoiMatKhau` bắt buộc (không Hủy), `datMatKhauLanDau` gọi `updateUser({ password, data: { phai_doi_mat_khau: false } })` rồi mới lưu phiên. "Quên mật khẩu?" (`FormQuenMatKhau`, `guiLinkDatLaiMatKhau`): luôn báo cùng một câu, chặn gửi lại 60 giây. Trang `/nhan-vien/dat-lai-mat-khau` (noindex): `nhanPhienDatLai` đọc hash / `token_hash` / `code` (client tắt `detectSessionInUrl`), `datLaiMatKhau` rồi về `/nhan-vien/ca`. Chế độ thử: `moi@vive.vn` có cờ, link thử `#thu-recovery`.
- #211 (09/12, BOD) Tạm ẩn tự đổi mật khẩu bằng công tắc `CHO_TU_DOI_MAT_KHAU = false` trong `lib/nhan-vien/auth.ts`: ẩn nút "Đổi mật khẩu", "Quên mật khẩu?", bỏ qua cờ `phai_doi_mat_khau`, `/nhan-vien/dat-lai-mat-khau` trả 404. Mật khẩu do WEB / quản trị đặt. Đổi thành `true` là bật lại #198 + #208 (e2e của 2 job đó tự chạy lại; `doi-mat-khau-tat.spec.ts` tự bỏ qua).

## Đang khóa
- Không khóa (job #140 gộp PR #141, 23/11).
