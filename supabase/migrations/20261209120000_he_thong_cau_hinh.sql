-- Cấu hình bí mật cho server (chỉ service_role đọc; RLS bật, không policy). Không ghi giá trị vào repo.
-- Đã áp lên Supabase VIVE_APPS ngày 09/12 (WEB, MCP). Khoá đang có:
--   ca_anh_webhook_url  : URL webhook n8n (workflow "VIVE App Ca – Ảnh lên Drive") lưu ảnh app Ca lên Drive
--   ca_anh_webhook_khoa : giá trị header x-vive-khoa
create table public.he_thong_cau_hinh (
  khoa text primary key,
  gia_tri text not null,
  ghi_chu text,
  cap_nhat_luc timestamptz not null default now()
);
alter table public.he_thong_cau_hinh enable row level security;
revoke all on public.he_thong_cau_hinh from anon, authenticated;
