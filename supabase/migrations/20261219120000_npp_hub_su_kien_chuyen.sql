-- W096: bộ chuyển sự kiện Distribution Hub → Team Hub VIVE (tab Nhật ký).
-- n8n ("VIVE Hub NPP → Team Hub Nhật ký", mỗi 5 phút) gọi 2 hàm dưới bằng khóa publishable + khóa chuyển riêng.
-- DB chỉ lưu SHA-256 của khóa chuyển (bảng private.npp_khoa_chuyen, ghi ngoài migration); không có khóa thì hàm báo khong_quyen.

create table if not exists private.npp_khoa_chuyen (
  id int primary key default 1 check (id = 1),
  bam text not null check (bam ~ '^[0-9a-f]{64}$'),
  tao_luc timestamptz not null default now()
);
revoke all on private.npp_khoa_chuyen from public, anon, authenticated;
alter table private.npp_khoa_chuyen enable row level security;

create or replace function private.npp_khoa_chuyen_dung(p_khoa text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_khoa is not null and length(p_khoa) >= 32 and exists (
    select 1 from private.npp_khoa_chuyen k where k.bam = encode(sha256(convert_to(p_khoa, 'UTF8')), 'hex')
  );
$$;
revoke all on function private.npp_khoa_chuyen_dung(text) from public, anon, authenticated;

-- Nhận tối đa p_so sự kiện chờ, đánh dấu dang_gui. Sự kiện dang_gui quá 15 phút (lần trước hỏng giữa chừng) được gửi lại, tối đa 5 lần.
create or replace function public.npp_su_kien_nhan(p_khoa text, p_so int default 50)
returns table (id bigint, loai text, du_lieu jsonb, tao_luc timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.npp_khoa_chuyen_dung(p_khoa) then
    raise exception 'khong_quyen' using errcode = '42501';
  end if;
  update npp.su_kien_ra s set trang_thai = 'loi', loi = 'qua_so_lan_thu'
   where s.trang_thai = 'dang_gui' and s.xu_ly_luc < now() - interval '15 minutes' and s.so_lan_thu >= 5;
  update npp.su_kien_ra s set trang_thai = 'cho'
   where s.trang_thai = 'dang_gui' and s.xu_ly_luc < now() - interval '15 minutes';
  return query
  with chon as (
    select s.id from npp.su_kien_ra s
     where s.trang_thai = 'cho'
     order by s.id
     limit least(greatest(coalesce(p_so, 50), 1), 100)
     for update skip locked
  )
  update npp.su_kien_ra s
     set trang_thai = 'dang_gui', so_lan_thu = s.so_lan_thu + 1, xu_ly_luc = now()
    from chon
   where s.id = chon.id
  returning s.id, s.loai, s.du_lieu, s.tao_luc;
end;
$$;

-- Đánh dấu đã ghi vào Team Hub.
create or replace function public.npp_su_kien_xong(p_khoa text, p_ids bigint[])
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare v_so int;
begin
  if not private.npp_khoa_chuyen_dung(p_khoa) then
    raise exception 'khong_quyen' using errcode = '42501';
  end if;
  update npp.su_kien_ra s set trang_thai = 'xong', xu_ly_luc = now(), loi = null
   where s.id = any(coalesce(p_ids, '{}')) and s.trang_thai = 'dang_gui';
  get diagnostics v_so = row_count;
  return v_so;
end;
$$;

revoke all on function public.npp_su_kien_nhan(text, int) from public;
revoke all on function public.npp_su_kien_xong(text, bigint[]) from public;
grant execute on function public.npp_su_kien_nhan(text, int) to anon, authenticated;
grant execute on function public.npp_su_kien_xong(text, bigint[]) to anon, authenticated;
