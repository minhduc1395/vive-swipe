-- BOD 13/12: thông báo nhân viên có thời gian đăng (ngày + giờ) và đăng thẳng bằng SQL.
-- dang_luc: thông báo chỉ hiện với nhân viên khi tới giờ này (hẹn đăng được).
-- tao_boi có mặc định: người đang đăng nhập, nếu không có (chạy SQL/agent) thì quản trị chính.
-- Đã áp lên Supabase VIVE_APPS ngày 13/12 (MCP).
alter table public.ca_thong_bao
  add column dang_luc timestamptz not null default now();

update public.ca_thong_bao
set dang_luc = coalesce(hien_tu::timestamp at time zone 'Asia/Ho_Chi_Minh', tao_luc);

create index ca_thong_bao_dang_luc on public.ca_thong_bao (dang_dung, ghim desc, dang_luc desc);

create or replace function private.ca_nguoi_dang_mac_dinh()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select auth.uid()),
    (select nv.id from public.nhan_vien nv
      where nv.vai_tro = 'quan_tri' and not coalesce(nv.la_tai_khoan_thu, false)
      order by nv.ten limit 1)
  );
$$;

alter table public.ca_thong_bao
  alter column tao_boi set default private.ca_nguoi_dang_mac_dinh();

comment on column public.ca_thong_bao.noi_dung is 'Nội dung Markdown (tiêu đề #, **đậm**, *nghiêng*, danh sách -, 1., > trích, bảng |, ---, link). Web render an toàn, không chạy HTML.';
comment on column public.ca_thong_bao.dang_luc is 'Thời gian đăng: chỉ hiện với nhân viên khi now() >= dang_luc.';
