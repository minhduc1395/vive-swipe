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

## Trang trí Giáng sinh 2026 (BOD 13/12)
- `app/nhan-vien/_giang-sinh/`: `KhungGiangSinh` (server component, không JS ở trình duyệt) bọc mọi trang `/nhan-vien/*` qua `app/nhan-vien/layout.tsx` và `/quan-tri/*` qua `app/quan-tri/layout.tsx`. Dải xanh thông 38px trên cùng (nơ đỏ, lời đếm ngày tới 25/12, tuyết nhẹ), viền kẹo gậy dưới hàng tab, nơ trên thẻ đăng nhập. CSS riêng `giang-sinh.css`, mọi luật nằm trong `.gs-khung`; không sửa `globals.css` hay component dùng chung.
- Tự bật 01/12, tự tắt 00:00 ngày 27/12/2026 giờ VN (`mua-le.ts`: `GIANG_SINH_TU`, `GIANG_SINH_DEN`). Tắt sớm: `BAT_GIANG_SINH = false`. Gỡ hẳn: xóa thư mục `_giang-sinh`, `app/nhan-vien/layout.tsx`, bỏ `KhungGiangSinh` trong `app/quan-tri/layout.tsx` và 2 file test `giang-sinh-nhan-vien`.
- Lớp trang trí không nhận chạm (`pointer-events: none`), tôn trọng `prefers-reduced-motion`, ẩn khi in. Test `tests/giang-sinh-nhan-vien.test.ts`, e2e `giang-sinh-nhan-vien.spec.ts` (tự bỏ qua khi hết mùa).

## Lịch sử ngắn
- #136 (23/11) SĐT khách che ở server (`lib/nhan-vien/che-sdt.ts`): `/nhan-vien` chỉ nhận và hiện 4 số cuối; ô tìm khớp 4 số cuối còn thấy.
- #140 (23/11) `/nhan-vien` không nhận email khách: `actionLayDanhSachDon` bỏ trường `email` ở server (`boEmailKhach` trong `lib/nhan-vien/che-sdt.ts`).
- #198 (08/12) Nút "Đổi mật khẩu" cạnh "Đăng xuất" ở tab Giữ hàng và tab Ca làm việc: `app/nhan-vien/DoiMatKhau.tsx` (`NutDoiMatKhau`), `kiemMatKhauMoi` + `doiMatKhauNhanVien` trong `lib/nhan-vien/auth.ts` (đăng nhập lại để kiểm mật khẩu cũ rồi `updateUser`; chế độ thử giả lập thành công). Mật khẩu chỉ gửi Supabase Auth, không log, không lưu.
- #208 (09/12) Lần đầu đăng nhập + Quên mật khẩu. Cờ `user_metadata.phai_doi_mat_khau === true`: `dangNhapNhanVien` trả `phaiDoiMatKhau` và chưa lưu phiên ở máy; `DangNhapNhanVien` hiện `HopDoiMatKhau` bắt buộc (không Hủy), `datMatKhauLanDau` gọi `updateUser({ password, data: { phai_doi_mat_khau: false } })` rồi mới lưu phiên. "Quên mật khẩu?" (`FormQuenMatKhau`, `guiLinkDatLaiMatKhau`): luôn báo cùng một câu, chặn gửi lại 60 giây. Trang `/nhan-vien/dat-lai-mat-khau` (noindex): `nhanPhienDatLai` đọc hash / `token_hash` / `code` (client tắt `detectSessionInUrl`), `datLaiMatKhau` rồi về `/nhan-vien/ca`. Chế độ thử: `moi@vive.vn` có cờ, link thử `#thu-recovery`.
- #211 (09/12, BOD) Tạm ẩn tự đổi mật khẩu bằng công tắc `CHO_TU_DOI_MAT_KHAU = false` trong `lib/nhan-vien/auth.ts`: ẩn nút "Đổi mật khẩu", "Quên mật khẩu?", bỏ qua cờ `phai_doi_mat_khau`, `/nhan-vien/dat-lai-mat-khau` trả 404. Mật khẩu do WEB / quản trị đặt. Đổi thành `true` là bật lại #198 + #208 (e2e của 2 job đó tự chạy lại; `doi-mat-khau-tat.spec.ts` tự bỏ qua).

## Đang khóa
- Không khóa (job #140 gộp PR #141, 23/11).

## Tab Khuyến mãi (BOD 12/12)
- `/nhan-vien/khuyen-mai` (tab thứ 3 trong `TabNhanVien`): mọi deal đang chạy hôm nay (`hienThi`), nhóm theo nhãn, 1 mẫu thẻ cố định: kiểu · tên · Nói với khách · Giá · Quà · Áp dụng · Điều kiện · Thời gian. Chip: Mới, Đã đổi, Sắp hết (≤3 ngày), Vừa bắt đầu (≤3 ngày), Hết quà.
- Dữ liệu: `lib/nhan-vien/tai-khuyen-mai.ts` đọc thẳng bảng `deal` (không cache, tải lại khi mở tab, quay lại tab và mỗi 5 phút). Quản lý sửa deal trên Supabase là tab tự đổi, không cần sửa mã. Lỗi kết nối → `lib/data/deals.json` + dòng báo "bản dự phòng".
- Khác so với trước: máy lưu bản tóm tắt thẻ (`localStorage` `vive_khuyen_mai_da_nam`) khi bấm "Đã nắm" (lần đầu tự lưu). Lần sau thấy khung "Có N thay đổi": deal mới, dòng đã đổi (kèm "Trước: …"), deal đã kết thúc.
- Hàm thuần `lib/nhan-vien/khuyen-mai.ts`; test `tests/nhan-vien-khuyen-mai.test.ts`, e2e `nhan-vien-khuyen-mai.spec.ts`.
- Tên + nhãn sản phẩm lấy từ bảng `san_pham` (`gopSanPham` trong `tai-khuyen-mai.ts`, đè bản tĩnh), lỗi thì bản tĩnh; nhờ vậy sản phẩm chỉ có trên Supabase (RUEM, JEEARA) không hiện mã thô.
- Quà theo sản phẩm của trang /q/ (`data/qr-qua-tang.json`) không đọc ở đây; quà đã nằm trong deal.
- 12/12 (sau #246, BOD): thẻ gọn. Đóng: tên + 1 dòng tóm tắt (`tomTatDeal`: giá / số sp, "Tặng …", "Từ X tặng …") + ô mã POS; bấm mở chi tiết theo mẫu cố định. Mã POS lấy từ trường tuỳ chọn `ma_pos` của deal (`DealSchema`, nằm trong `du_lieu` jsonb, không cần migration); trống thì không hiện ô. Tab đọc thêm bảng `san_pham` (đè bản tĩnh, `gopSanPham`) để mã chỉ có trên DB (vd RUEM) vẫn ra tên và nhãn.
- 12/12 (WEB): điền `ma_pos` theo mã combo THẬT trên KiotViet (OPI xuất POS 12/12): LP-SRM-2T1 → CB_LOPOE_L1, LP-AMP-2T1 → CB_LOPOE_L2, LP-KEM-2T1 → CB_LOPOE_L3 (`data/deals.yaml` + migration `20261212140000_deal_ma_pos_dot_2.sql`). Combo RUEM MIND-CB2 chưa tạo trên POS nên chưa có mã. Deal quà (Beaund, Tiela, MIND-QUA-*) không có mã combo riêng trên POS (quà nhập 0đ theo mã hàng); DC-05 Uniura chưa có mã trong F09 đợt 2, chờ DUc.
