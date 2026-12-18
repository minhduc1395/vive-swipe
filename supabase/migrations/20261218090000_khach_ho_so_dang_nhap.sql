-- Đăng nhập khách đợt 1 (BOD 17/12): hồ sơ bắt buộc tên, ngày sinh, số điện thoại,
-- đồng ý chính sách dữ liệu. 1 số điện thoại chỉ gắn 1 tài khoản.
-- Đã áp lên Supabase (VIVE_APPS) qua MCP ngày 18/12/2026, BOD đồng ý.

alter table public.khach
  add column if not exists ngay_sinh date,
  add column if not exists dong_y_chinh_sach_luc timestamptz;

-- Số lưu dạng chuẩn 0xxxxxxxxx (chuanHoaSoDienThoai trong lib/giu-hang/tao-giu-hang.ts).
alter table public.khach
  add constraint khach_sdt_dinh_dang check (sdt is null or sdt ~ '^0[35789][0-9]{8}$') not valid;
alter table public.khach validate constraint khach_sdt_dinh_dang;

alter table public.khach
  add constraint khach_ngay_sinh_hop_le
  check (ngay_sinh is null or (ngay_sinh >= date '1900-01-01' and ngay_sinh <= current_date));

create unique index if not exists khach_sdt_duy_nhat on public.khach (sdt) where sdt is not null;

-- Hồ sơ đủ để giữ hàng: đã đăng nhập thật (không ẩn danh) + đủ 4 trường.
create or replace function public.ho_so_khach_du(p_id uuid default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with x as (select coalesce(p_id, (select auth.uid())) as id)
  select exists (
    select 1
    from public.khach k
    join x on x.id = k.id
    join auth.users u on u.id = k.id
    where (k.id = (select auth.uid()) or (select auth.role()) = 'service_role')
      and coalesce(u.is_anonymous, false) = false
      and nullif(btrim(k.ten), '') is not null
      and k.ngay_sinh is not null
      and k.sdt is not null
      and k.dong_y_chinh_sach_luc is not null
  );
$$;

revoke all on function public.ho_so_khach_du(uuid) from public, anon;
grant execute on function public.ho_so_khach_du(uuid) to authenticated, service_role;
