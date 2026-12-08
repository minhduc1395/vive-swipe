-- BOD 09/12 chiều: (1) tài khoản thử tách khỏi staff; (2) phiếu nháp bấm nhầm: chuyển người lập / huỷ;
-- (3) quản trị sửa được mọi phiếu (kể cả quá 15 phút) và bình luận phiếu.
-- Đã áp lên Supabase VIVE_APPS ngày 09/12 (WEB, MCP) và thử trong giao dịch rollback.

-- 1. Tài khoản thử
alter table public.nhan_vien add column la_tai_khoan_thu boolean not null default false;
update public.nhan_vien set la_tai_khoan_thu = true
  where id in (select id from auth.users where lower(email) = 'test@vive.vn');

-- 2. Trạng thái huỷ cho phiếu nháp
alter table public.ca_phieu drop constraint ca_phieu_trang_thai_check;
alter table public.ca_phieu add constraint ca_phieu_trang_thai_check
  check (trang_thai in ('nhap', 'cho_nhan', 'xong', 'bao_lech', 'huy'));
alter table public.ca_phieu drop constraint ca_phieu_check;
alter table public.ca_phieu add constraint ca_phieu_check
  check (loai = 'giao_ca' or trang_thai in ('nhap', 'xong', 'huy'));
alter table public.ca_phieu add column huy_boi uuid references public.nhan_vien (id);
alter table public.ca_phieu add column ly_do_huy text;
create index ca_phieu_huy_boi on public.ca_phieu (huy_boi);

-- 3. Dấu quản trị sửa
alter table public.ca_phieu add column quan_tri_sua_boi uuid references public.nhan_vien (id);
alter table public.ca_phieu add column quan_tri_sua_luc timestamptz;
create index ca_phieu_quan_tri_sua_boi on public.ca_phieu (quan_tri_sua_boi);
alter table public.ca_tien add column quan_tri_sua_boi uuid references public.nhan_vien (id);
alter table public.ca_tien add column quan_tri_sua_luc timestamptz;
create index ca_tien_quan_tri_sua_boi on public.ca_tien (quan_tri_sua_boi);

create or replace function private.ca_la_quan_tri_sua(p_boi uuid, p_luc_moi timestamptz, p_luc_cu timestamptz)
returns boolean language sql stable set search_path = '' as $$
  select p_boi is not null
     and p_luc_moi is not null
     and p_luc_moi is distinct from p_luc_cu
     and p_luc_moi > now() - interval '2 minutes'
     and exists (select 1 from public.nhan_vien nv where nv.id = p_boi and nv.vai_tro = 'quan_tri');
$$;
revoke execute on function private.ca_la_quan_tri_sua(uuid, timestamptz, timestamptz) from public;
grant execute on function private.ca_la_quan_tri_sua(uuid, timestamptz, timestamptz) to authenticated, service_role;

create or replace function private.ca_khoa_phieu() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_moc timestamptz := private.ca_moc_khoa_phieu(old);
  v_bo text[] := array['trang_thai', 'nguoi_nhan', 'nhan_luc', 'ly_do_lech'];
begin
  if new.ngay is distinct from old.ngay or new.loai is distinct from old.loai
     or new.tao_luc is distinct from old.tao_luc then
    raise exception 'CA_KHONG_DOI_DUOC: không đổi ngày, loại phiếu' using errcode = 'P0001';
  end if;
  -- Quản trị sửa (server đặt quan_tri_sua_boi/luc sau khi kiểm vai trò): bỏ khoá 15 phút.
  if private.ca_la_quan_tri_sua(new.quan_tri_sua_boi, new.quan_tri_sua_luc, old.quan_tri_sua_luc) then
    return new;
  end if;
  -- Người lập chỉ đổi khi phiếu còn nháp (chuyển cho người đúng ca).
  if new.nguoi_lap is distinct from old.nguoi_lap and old.trang_thai <> 'nhap' then
    raise exception 'CA_KHONG_DOI_DUOC: chỉ chuyển người lập khi phiếu còn nháp' using errcode = 'P0001';
  end if;
  -- Huỷ phiếu nháp.
  if old.trang_thai = 'nhap' and new.trang_thai = 'huy' then
    return new;
  end if;
  if old.trang_thai = 'huy' then
    raise exception 'CA_KHONG_DOI_DUOC: phiếu đã huỷ' using errcode = 'P0001';
  end if;
  if old.trang_thai = 'cho_nhan' and new.trang_thai in ('xong', 'bao_lech')
     and (to_jsonb(new) - v_bo) = (to_jsonb(old) - v_bo) then
    return new;
  end if;
  if v_moc is not null and v_moc < now() - interval '15 minutes' then
    raise exception 'CA_QUA_15_PHUT: phiếu % đã khóa, hãy lập phiếu mới (thay_cho)', old.id
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create or replace function private.ca_khoa_tien() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_phieu public.ca_phieu;
  v_moc timestamptz;
begin
  if tg_op = 'UPDATE' and new.phieu_id is distinct from old.phieu_id then
    raise exception 'CA_KHONG_DOI_DUOC: không đổi phiếu' using errcode = 'P0001';
  end if;
  new.cap_nhat_luc := now();
  if private.ca_la_quan_tri_sua(new.quan_tri_sua_boi, new.quan_tri_sua_luc,
       case when tg_op = 'UPDATE' then old.quan_tri_sua_luc end) then
    return new;
  end if;
  select * into v_phieu from public.ca_phieu where id = new.phieu_id;
  v_moc := private.ca_moc_khoa_phieu(v_phieu);
  if v_moc is not null and v_moc < now() - interval '15 minutes' then
    raise exception 'CA_QUA_15_PHUT: tiền của phiếu % đã khóa', new.phieu_id using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- 4. Bình luận phiếu
create table public.ca_binh_luan (
  id bigint generated always as identity primary key,
  phieu_id uuid not null references public.ca_phieu (id),
  nguoi uuid not null references public.nhan_vien (id),
  noi_dung text not null check (length(trim(noi_dung)) > 0),
  luc timestamptz not null default now()
);
create index ca_binh_luan_phieu on public.ca_binh_luan (phieu_id, luc);
create index ca_binh_luan_nguoi on public.ca_binh_luan (nguoi);
alter table public.ca_binh_luan enable row level security;
create policy ca_binh_luan_doc on public.ca_binh_luan for select to authenticated
  using (exists (select 1 from public.ca_phieu p where p.id = phieu_id));
create policy ca_binh_luan_them on public.ca_binh_luan for insert to authenticated
  with check ((select private.la_nhan_vien()) and nguoi = (select auth.uid()));
create trigger ca_binh_luan_nhat_ky after insert or update or delete on public.ca_binh_luan
  for each row execute function private.ca_ghi_nhat_ky();
