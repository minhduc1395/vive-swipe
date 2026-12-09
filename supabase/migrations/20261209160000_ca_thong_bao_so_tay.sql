-- BOD 09/12: bảng thông báo cho nhân viên (event, khuyến mãi) + sổ tay hướng dẫn staff.
-- Đã áp lên Supabase VIVE_APPS ngày 09/12 (WEB, MCP), kèm 8 mục sổ tay khung (HR/OPI bổ sung nội dung).
create table public.ca_thong_bao (
  id bigint generated always as identity primary key,
  tieu_de text not null check (length(trim(tieu_de)) > 0),
  noi_dung text not null default '',
  loai text not null default 'chung' check (loai in ('su_kien', 'khuyen_mai', 'chung')),
  ghim boolean not null default false,
  hien_tu date,
  hien_den date,
  dang_dung boolean not null default true,
  tao_boi uuid not null references public.nhan_vien (id),
  tao_luc timestamptz not null default now(),
  cap_nhat_luc timestamptz not null default now(),
  check (hien_den is null or hien_tu is null or hien_den >= hien_tu)
);
create index ca_thong_bao_tao_boi on public.ca_thong_bao (tao_boi);
create index ca_thong_bao_hien on public.ca_thong_bao (dang_dung, ghim desc, tao_luc desc);

create table public.ca_thong_bao_da_doc (
  thong_bao_id bigint not null references public.ca_thong_bao (id) on delete cascade,
  nhan_vien_id uuid not null references public.nhan_vien (id),
  luc timestamptz not null default now(),
  primary key (thong_bao_id, nhan_vien_id)
);
create index ca_thong_bao_da_doc_nv on public.ca_thong_bao_da_doc (nhan_vien_id);

create table public.ca_so_tay (
  id bigint generated always as identity primary key,
  nhom text not null default 'Chung',
  tieu_de text not null check (length(trim(tieu_de)) > 0),
  noi_dung text not null default '',
  thu_tu integer not null default 0,
  dang_dung boolean not null default true,
  cap_nhat_boi uuid references public.nhan_vien (id),
  cap_nhat_luc timestamptz not null default now()
);
create index ca_so_tay_thu_tu on public.ca_so_tay (nhom, thu_tu);
create index ca_so_tay_cap_nhat_boi on public.ca_so_tay (cap_nhat_boi);

alter table public.ca_thong_bao enable row level security;
alter table public.ca_thong_bao_da_doc enable row level security;
alter table public.ca_so_tay enable row level security;

create policy ca_thong_bao_doc on public.ca_thong_bao for select to authenticated using ((select private.la_nhan_vien()));
create policy ca_thong_bao_them on public.ca_thong_bao for insert to authenticated with check ((select private.la_quan_tri()));
create policy ca_thong_bao_sua on public.ca_thong_bao for update to authenticated using ((select private.la_quan_tri())) with check ((select private.la_quan_tri()));
create policy ca_thong_bao_da_doc_doc on public.ca_thong_bao_da_doc for select to authenticated
  using (nhan_vien_id = (select auth.uid()) or (select private.la_quan_tri()));
create policy ca_thong_bao_da_doc_them on public.ca_thong_bao_da_doc for insert to authenticated
  with check ((select private.la_nhan_vien()) and nhan_vien_id = (select auth.uid()));
create policy ca_so_tay_doc on public.ca_so_tay for select to authenticated using ((select private.la_nhan_vien()));
create policy ca_so_tay_them on public.ca_so_tay for insert to authenticated with check ((select private.la_quan_tri()));
create policy ca_so_tay_sua on public.ca_so_tay for update to authenticated using ((select private.la_quan_tri())) with check ((select private.la_quan_tri()));

create trigger ca_thong_bao_nhat_ky after insert or update or delete on public.ca_thong_bao
  for each row execute function private.ca_ghi_nhat_ky();
create trigger ca_so_tay_nhat_ky after insert or update or delete on public.ca_so_tay
  for each row execute function private.ca_ghi_nhat_ky();
-- Seed 8 mục sổ tay khung: xem dữ liệu trên Supabase (bảng ca_so_tay), không lặp lại ở đây.
