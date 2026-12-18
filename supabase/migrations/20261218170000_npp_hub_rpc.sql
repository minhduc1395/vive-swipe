-- VIVE Distribution Hub GĐ0 (W092): RPC cho app Hub. Chỉ authenticated gọi được; anon không có quyền.
-- npp.quyen_cua_toi(): vai trò của người đang đăng nhập (app dùng để dựng menu, chọn NPP).
-- npp.ds_thanh_vien(p_npp): thành viên kèm email (email nằm ở auth.users nên cần security definer).
-- npp.moi_thanh_vien(...): chỉ quản trị VIVE; tìm tài khoản theo email rồi gắn vào NPP.
--   Trả 'chua_co_tai_khoan' khi email chưa có tài khoản: server Hub tạo tài khoản (service role) rồi gọi lại.

create or replace function npp.quyen_cua_toi() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'la_vive_quan_tri', (select private.npp_la_vive_quan_tri()),
    'thanh_vien', coalesce((
      select jsonb_agg(jsonb_build_object('nha_phan_phoi_id', t.nha_phan_phoi_id, 'vai_tro', t.vai_tro))
      from npp.thanh_vien t where t.user_id = (select auth.uid())
    ), '[]'::jsonb)
  );
$$;

create or replace function npp.ds_thanh_vien(p_npp uuid) returns table (
  id bigint, user_id uuid, email text, nha_phan_phoi_id uuid, vai_tro text
)
language sql stable security definer set search_path = '' as $$
  select t.id, t.user_id, u.email::text, t.nha_phan_phoi_id, t.vai_tro
  from npp.thanh_vien t
  join auth.users u on u.id = t.user_id
  where t.nha_phan_phoi_id is not distinct from p_npp
    and (
      (select private.npp_la_vive_quan_tri())
      or (p_npp is not null and p_npp in (select private.npp_cua_toi()))
    )
  order by u.email;
$$;

create or replace function npp.moi_thanh_vien(p_email text, p_npp uuid, p_vai_tro text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  if not (select private.npp_la_vive_quan_tri()) then
    raise exception 'khong_quyen' using errcode = '42501';
  end if;
  if p_vai_tro not in ('chu_npp','nhan_vien_npp','vive_quan_tri')
     or ((p_vai_tro = 'vive_quan_tri') <> (p_npp is null)) then
    raise exception 'vai_tro_khong_hop_le' using errcode = '22023';
  end if;
  select id into v_user from auth.users where lower(email) = lower(trim(p_email)) limit 1;
  if v_user is null then
    return 'chua_co_tai_khoan';
  end if;
  insert into npp.thanh_vien (user_id, nha_phan_phoi_id, vai_tro)
  values (v_user, p_npp, p_vai_tro)
  on conflict on constraint thanh_vien_duy_nhat do update set vai_tro = excluded.vai_tro;
  return 'ok';
end;
$$;

revoke execute on function npp.quyen_cua_toi() from public, anon;
revoke execute on function npp.ds_thanh_vien(uuid) from public, anon;
revoke execute on function npp.moi_thanh_vien(text, uuid, text) from public, anon;
grant execute on function npp.quyen_cua_toi() to authenticated;
grant execute on function npp.ds_thanh_vien(uuid) to authenticated;
grant execute on function npp.moi_thanh_vien(text, uuid, text) to authenticated;
