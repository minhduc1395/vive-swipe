-- Sửa lỗi "Không lưu được" khi lưu phiếu ca (BOD báo 09/12): trigger ca_khoa_phieu / ca_khoa_tien gọi
-- private.ca_moc_khoa_phieu nhưng service_role (server dùng) không có USAGE trên schema private
-- → PATCH ca_phieu trả 403 (42501). Kho tạm (e2e) không có trigger nên CI không bắt được.
-- Đã áp lên Supabase VIVE_APPS ngày 09/12 (WEB, MCP).
grant usage on schema private to service_role;
