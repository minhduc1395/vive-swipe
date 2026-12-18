-- Hub GĐ1: thời điểm lần tải KiotViet gần nhất (NPP không đọc được lan_tai_len loai kiotviet, nên dùng hàm chỉ trả đúng trường này).
create or replace function npp.kiotviet_cap_nhat_luc()
returns table (tai_luc timestamptz, den_ngay date)
language sql stable security definer set search_path = '' as $$
  select l.tao_luc, l.den_ngay from npp.lan_tai_len l
  where l.loai = 'kiotviet'
    and ((select private.npp_la_vive_quan_tri()) or exists (select 1 from private.npp_cua_toi()))
  order by l.tao_luc desc limit 1;
$$;
revoke execute on function npp.kiotviet_cap_nhat_luc() from public, anon;
grant execute on function npp.kiotviet_cap_nhat_luc() to authenticated;
