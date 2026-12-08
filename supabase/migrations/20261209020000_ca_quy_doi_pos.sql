-- BOD 08/12: mặt nạ đếm theo cái; POS có thể tính theo hộp. Hệ số quy đổi để đối chiếu tồn (J4, #195).
-- Đã áp lên Supabase VIVE_APPS ngày 09/12 (WEB, MCP).
alter table public.ca_cau_hinh_san_pham
  add column so_cai_moi_don_vi_pos integer not null default 1 check (so_cai_moi_don_vi_pos >= 1);
comment on column public.ca_cau_hinh_san_pham.so_cai_moi_don_vi_pos is
  'Số đơn vị đếm (cái) trong 1 đơn vị tồn POS. Mặc định 1. Vd mặt nạ POS tính theo hộp 4 miếng = 4.';
