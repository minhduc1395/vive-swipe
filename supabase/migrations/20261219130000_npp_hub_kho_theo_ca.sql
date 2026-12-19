-- Hub NPP (BOD 19/12): chưa có nhân viên kho. Nhân viên trực (public.nhan_vien, app /nhan-vien) vào Hub
-- được mục "Nhận & kiểm hàng" (xem như kho), nhưng chỉ xác nhận nhận hàng khi đang trong ca của mình.
-- "Đang trong ca" theo đúng luật app nhân viên (lib/ca/hien-thi.ts nguoiDangTrongCa):
--   phiếu hôm nay (giờ VN), bỏ phiếu huỷ và phiếu đã bị thay, cùng "thế giới" thật / thử của người hỏi;
--   đã có Kết ca hoàn tất → không ai trong ca; chưa có Mở ca hoàn tất → không ai;
--   có Giao ca đã nhận → người nhận gần nhất; không thì người lập Mở ca mới nhất.

create or replace function private.npp_la_nhan_vien_ca()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.nhan_vien where id = (select auth.uid()));
$$;
revoke all on function private.npp_la_nhan_vien_ca() from public, anon;
grant execute on function private.npp_la_nhan_vien_ca() to authenticated;

create or replace function private.npp_dang_trong_ca()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_thu boolean;
  v_ngay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_nguoi uuid;
begin
  select la_tai_khoan_thu into v_thu from public.nhan_vien where id = v_uid;
  if not found then return false; end if;

  with thu as (
    select id from public.nhan_vien where la_tai_khoan_thu
  ), ngay as (
    select p.* from public.ca_phieu p
    where p.ngay = v_ngay and p.trang_thai <> 'huy'
      and ((p.nguoi_lap in (select id from thu)
            or (p.nguoi_nhan is not null and p.nguoi_nhan in (select id from thu))) = coalesce(v_thu, false))
  ), hien as (
    select n.* from ngay n
    where not exists (select 1 from ngay t where t.thay_cho = n.id)
  )
  select case
    when exists (select 1 from hien where loai = 'ket_ca' and trang_thai = 'xong') then null
    when not exists (select 1 from hien where loai = 'mo_ca' and trang_thai = 'xong') then null
    else coalesce(
      (select nguoi_nhan from hien
        where loai = 'giao_ca' and trang_thai in ('xong', 'bao_lech') and nguoi_nhan is not null
        order by nhan_luc desc nulls last, tao_luc desc limit 1),
      (select nguoi_lap from hien where loai = 'mo_ca' and trang_thai = 'xong'
        order by tao_luc desc limit 1))
  end into v_nguoi;
  return v_nguoi is not null and v_nguoi = v_uid;
end;
$$;
revoke all on function private.npp_dang_trong_ca() from public, anon;
grant execute on function private.npp_dang_trong_ca() to authenticated;

-- Xem như kho: tài khoản kho hoặc nhân viên trực (chỉ đọc NPP, sản phẩm, phiếu gửi).
create or replace function private.npp_la_vive_kho()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from npp.thanh_vien
                 where user_id = (select auth.uid()) and vai_tro = 'vive_kho')
      or (select private.npp_la_nhan_vien_ca());
$$;

create or replace function npp.quyen_cua_toi()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'la_vive_quan_tri', (select private.npp_la_vive_quan_tri()),
    'la_vive_kho', (select private.npp_la_vive_kho()),
    'kho_theo_ca', not exists (select 1 from npp.thanh_vien
                               where user_id = (select auth.uid()) and vai_tro = 'vive_kho')
                   and (select private.npp_la_nhan_vien_ca()),
    'dang_trong_ca', (select private.npp_dang_trong_ca()),
    'thanh_vien', coalesce((
      select jsonb_agg(jsonb_build_object('nha_phan_phoi_id', t.nha_phan_phoi_id, 'vai_tro', t.vai_tro))
      from npp.thanh_vien t where t.user_id = (select auth.uid())
    ), '[]'::jsonb)
  );
$$;

create or replace function npp.nhan_phieu_gui(p_id uuid, p_dong jsonb, p_ghi_chu text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pg npp.phieu_gui%rowtype;
  d jsonb;
  v_lech integer;
begin
  if not ((select private.npp_la_vive_quan_tri())
          or exists (select 1 from npp.thanh_vien where user_id = (select auth.uid()) and vai_tro = 'vive_kho')
          or (select private.npp_dang_trong_ca())) then
    if (select private.npp_la_nhan_vien_ca()) then
      raise exception 'ngoai_ca' using errcode = '42501';
    end if;
    raise exception 'khong_quyen' using errcode = '42501';
  end if;
  select * into v_pg from npp.phieu_gui where id = p_id for update;
  if not found then raise exception 'khong_tim_thay' using errcode = 'P0002'; end if;
  if v_pg.trang_thai <> 'cho_nhan' then raise exception 'trang_thai_sai' using errcode = '22023'; end if;
  if jsonb_typeof(p_dong) <> 'array' then raise exception 'du_lieu_sai' using errcode = '22023'; end if;
  for d in select * from jsonb_array_elements(p_dong) loop
    if (d->>'sl_dat')::int + (d->>'sl_loi')::int <> (d->>'sl_nhan')::int then
      raise exception 'so_luong_lech' using errcode = '22023';
    end if;
    update npp.phieu_gui_dong set
      sl_nhan = (d->>'sl_nhan')::int, sl_dat = (d->>'sl_dat')::int, sl_loi = (d->>'sl_loi')::int,
      sl_tester = coalesce((d->>'sl_tester')::int, 0), ly_do_loi = left(nullif(trim(d->>'ly_do_loi'), ''), 500)
    where id = (d->>'dong_id')::bigint and phieu_gui_id = p_id;
    if not found then raise exception 'dong_khong_thuoc_phieu' using errcode = '22023'; end if;
  end loop;
  update npp.phieu_gui set trang_thai = 'da_nhan', nguoi_nhan = (select auth.uid()), nhan_luc = now(),
    ghi_chu = coalesce(left(p_ghi_chu, 2000), ghi_chu) where id = p_id;
  select coalesce(sum(sl_gui - coalesce(sl_dat, 0)), 0) into v_lech from npp.phieu_gui_dong where phieu_gui_id = p_id;
  if v_lech <> 0 then
    perform private.npp_su_kien('phieu_gui.chenh_lech', v_pg.nha_phan_phoi_id, array['INV', 'SALE'],
      'Nhận hàng lệch ' || v_lech || ' sản phẩm so với phiếu gửi', '/phieu-gui', jsonb_build_object('lech', v_lech));
  end if;
  return 'ok';
end;
$$;

revoke all on function npp.nhan_phieu_gui(uuid, jsonb, text) from public, anon;
grant execute on function npp.nhan_phieu_gui(uuid, jsonb, text) to authenticated;
