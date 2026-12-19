-- W097 (BOD 19/12): nhân viên gửi yêu cầu sửa phiếu ca SAU khi phiếu đã khoá.
-- Chỉ người lập phiếu gửi. Quản trị Đồng ý / Từ chối. Phiên trợ lý AI chạy 12:00 trưa mỗi ngày
-- đọc yêu cầu 'dong_y', sửa phiếu bằng đường quan_tri_sua (có nhật ký), rồi đánh dấu 'da_sua'.
create table if not exists public.ca_yeu_cau_sua (
  id uuid primary key default gen_random_uuid(),
  phieu_id uuid not null references public.ca_phieu(id) on delete cascade,
  nguoi_gui uuid not null references public.nhan_vien(id),
  noi_dung text not null check (char_length(btrim(noi_dung)) between 5 and 1000),
  trang_thai text not null default 'cho_duyet'
    check (trang_thai in ('cho_duyet', 'dong_y', 'tu_choi', 'da_sua', 'khong_sua_duoc')),
  phan_hoi text check (phan_hoi is null or char_length(phan_hoi) <= 1000),
  gui_luc timestamptz not null default now(),
  duyet_boi uuid references public.nhan_vien(id),
  duyet_luc timestamptz,
  xu_ly_luc timestamptz,
  ghi_chu_xu_ly text check (ghi_chu_xu_ly is null or char_length(ghi_chu_xu_ly) <= 2000)
);

comment on table public.ca_yeu_cau_sua is
  'Yêu cầu sửa phiếu ca sau khi khoá (W097). cho_duyet → dong_y/tu_choi (quản trị) → da_sua/khong_sua_duoc (phiên AI 12h trưa, service_role).';

create index if not exists ca_yeu_cau_sua_phieu_idx on public.ca_yeu_cau_sua (phieu_id);
create index if not exists ca_yeu_cau_sua_trang_thai_idx on public.ca_yeu_cau_sua (trang_thai, gui_luc);

alter table public.ca_yeu_cau_sua enable row level security;

-- Đếm yêu cầu đang chờ của 1 phiếu (security definer để policy không tự gọi lại chính nó).
create or replace function private.ca_yeu_cau_sua_dang_cho(p_phieu uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.ca_yeu_cau_sua where phieu_id = p_phieu and trang_thai = 'cho_duyet'
$$;
revoke execute on function private.ca_yeu_cau_sua_dang_cho(uuid) from public;
grant execute on function private.ca_yeu_cau_sua_dang_cho(uuid) to authenticated, service_role;

-- Xem: người gửi thấy yêu cầu của mình; quản trị thấy hết.
create policy ca_yeu_cau_sua_xem on public.ca_yeu_cau_sua for select to authenticated
  using (nguoi_gui = (select auth.uid()) or (select private.la_quan_tri()));

-- Gửi: chỉ người lập phiếu, phiếu đã khoá (trạng thái khác nhap), tối đa 3 yêu cầu đang chờ / phiếu.
create policy ca_yeu_cau_sua_gui on public.ca_yeu_cau_sua for insert to authenticated
  with check (
    (select private.la_nhan_vien())
    and nguoi_gui = (select auth.uid())
    and trang_thai = 'cho_duyet'
    and duyet_boi is null and duyet_luc is null and phan_hoi is null
    and xu_ly_luc is null and ghi_chu_xu_ly is null
    and exists (
      select 1 from public.ca_phieu p
      where p.id = phieu_id and p.nguoi_lap = (select auth.uid()) and p.trang_thai <> 'nhap'
    )
    and private.ca_yeu_cau_sua_dang_cho(phieu_id) < 3
  );

-- Duyệt: chỉ quản trị; chỉ chuyển cho_duyet → dong_y/tu_choi (trigger bên dưới chặn đổi cột khác).
create policy ca_yeu_cau_sua_duyet on public.ca_yeu_cau_sua for update to authenticated
  using ((select private.la_quan_tri()))
  with check ((select private.la_quan_tri()));

-- Không ai xoá qua API (giữ dấu vết). service_role bỏ qua RLS.

create or replace function private.ca_yeu_cau_sua_kiem() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Máy chủ / phiên AI (service_role hoặc SQL trực tiếp, không có người dùng đăng nhập)
  -- được đổi dong_y → da_sua/khong_sua_duoc.
  if (select auth.uid()) is null or (select auth.role()) = 'service_role' then
    return new;
  end if;
  if new.phieu_id is distinct from old.phieu_id or new.nguoi_gui is distinct from old.nguoi_gui
     or new.noi_dung is distinct from old.noi_dung or new.gui_luc is distinct from old.gui_luc
     or new.xu_ly_luc is distinct from old.xu_ly_luc or new.ghi_chu_xu_ly is distinct from old.ghi_chu_xu_ly then
    raise exception 'Chỉ được đổi trạng thái duyệt và phản hồi';
  end if;
  if old.trang_thai <> 'cho_duyet' or new.trang_thai not in ('dong_y', 'tu_choi') then
    raise exception 'Chỉ duyệt được yêu cầu đang chờ';
  end if;
  new.duyet_boi := (select auth.uid());
  new.duyet_luc := now();
  return new;
end $$;

revoke execute on function private.ca_yeu_cau_sua_kiem() from public;

drop trigger if exists ca_yeu_cau_sua_kiem on public.ca_yeu_cau_sua;
create trigger ca_yeu_cau_sua_kiem before update on public.ca_yeu_cau_sua
  for each row execute function private.ca_yeu_cau_sua_kiem();

grant select, insert, update on public.ca_yeu_cau_sua to authenticated;
grant all on public.ca_yeu_cau_sua to service_role;
