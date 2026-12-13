-- Bảo mật 13/12: trình duyệt (khách vãng lai, khách đăng nhập ẩn danh, nhân viên) chỉ được đọc các cột
-- công khai của bảng san_pham. Số tồn (ton), ghi chú nội bộ (ghi_chu), nguồn sửa từng trường
-- (nguon_truong) và các cột nội dung trang QR chỉ đọc ở server bằng service role.
--
-- CHỈ chạy sau khi bản web dùng danh sách cột tường minh (COT_SAN_PHAM_CONG_KHAI trong
-- lib/data/cong-khai.ts) đã lên production: bản web cũ gọi select("*") sẽ bị từ chối và rơi về dữ liệu tĩnh.
-- Không xóa dữ liệu. Quyền ghi giữ nguyên (đã có RLS chỉ cho quản trị).
revoke select on public.san_pham from anon, authenticated;

grant select (
  id, barcode, thuong_hieu, ten_goc, ten_hien_thi, ten_en, quy_cach,
  gia_goc, gia_ban, giam_tren_tag, danh_muc, van_de, thanh_phan, loai_da,
  mo_ta, mo_ta_en, con_hang, hien_thi, anh, pho_bien
) on public.san_pham to anon, authenticated;
