-- BOD 09/12: lịch trực theo ngày (HR gửi lịch tuần); chỉ người được phân công mở ca / kết ca mới thao tác (trừ quản trị).
-- Đã áp lên Supabase VIVE_APPS ngày 09/12 (WEB, MCP).
create table public.ca_lich_truc (
  ngay date not null,
  vai text not null check (vai in ('mo_ca', 'ket_ca')),
  nhan_vien_id uuid not null references public.nhan_vien (id),
  ghi_chu text,
  cap_nhat_boi uuid references public.nhan_vien (id),
  cap_nhat_luc timestamptz not null default now(),
  primary key (ngay, vai, nhan_vien_id)
);
create index ca_lich_truc_nhan_vien on public.ca_lich_truc (nhan_vien_id);
create index ca_lich_truc_cap_nhat_boi on public.ca_lich_truc (cap_nhat_boi);

alter table public.ca_lich_truc enable row level security;
create policy ca_lich_truc_doc on public.ca_lich_truc for select to authenticated using ((select private.la_nhan_vien()));
create policy ca_lich_truc_them on public.ca_lich_truc for insert to authenticated with check ((select private.la_quan_tri()));
create policy ca_lich_truc_sua on public.ca_lich_truc for update to authenticated using ((select private.la_quan_tri())) with check ((select private.la_quan_tri()));
create policy ca_lich_truc_xoa on public.ca_lich_truc for delete to authenticated using ((select private.la_quan_tri()));

create trigger ca_lich_truc_nhat_ky after insert or update or delete on public.ca_lich_truc
  for each row execute function private.ca_ghi_nhat_ky();

-- BOD 09/12: Giao ca/Kết ca bỏ số hoá đơn, bill; chỉ ghi chú số hoá đơn đỏ (VAT) cần xuất trong ca.
alter table public.ca_tien add column hoa_don_do text;
