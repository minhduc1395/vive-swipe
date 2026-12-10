-- Đã áp lên Supabase (VIVE_APPS) qua MCP ngày 11/12/2026, BOD duyệt ("vá ngay").
-- Kiểm bảo mật: view san_pham_hien_thi mất security_invoker (từ 18/11) nên chạy quyền chủ (postgres), vượt RLS;
-- anon/authenticated còn quyền INSERT/UPDATE/DELETE trên view → ai có khoá công khai đều sửa/xoá được sản phẩm đang hiển thị.
-- Sau vá: anon vẫn đọc được qua chính sách san_pham_doc (hien_thi), không còn quyền ghi.
alter view public.san_pham_hien_thi set (security_invoker = true);
revoke insert, update, delete, truncate, references, trigger on public.san_pham_hien_thi from anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.deal_hien_thi from anon, authenticated;
