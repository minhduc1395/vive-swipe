-- W096 (BOD 19/12, docs/10 mục 13.7): giao diện quản trị VIVE.
-- 1. Vai trò kho `vive_kho`: chỉ xem NPP, sản phẩm, phiếu gửi; nhận hàng qua RPC npp.nhan_phieu_gui.
-- 2. Sản phẩm: thêm giá sàn và hạn sử dụng (tháng).
-- 3. Đối soát: chỉ người trong "nguoi_xac_nhan_doi_soat" được VIVE xác nhận; bản chốt gửi thêm "nguoi_nhan_ban_chot".
-- 4. Sự kiện cho các phòng ban qua Team Hub: ghi hàng chờ npp.su_kien_ra (bộ chuyển đọc và ghi sang Team Hub).

-- 1. Vai trò kho ------------------------------------------------------------
alter table npp.thanh_vien drop constraint thanh_vien_vai_tro_check;
alter table npp.thanh_vien add constraint thanh_vien_vai_tro_check
  check (vai_tro in ('chu_npp', 'nhan_vien_npp', 'vive_quan_tri', 'vive_kho'));
alter table npp.thanh_vien drop constraint thanh_vien_gan_npp;
alter table npp.thanh_vien add constraint thanh_vien_gan_npp
  check ((vai_tro in ('vive_quan_tri', 'vive_kho')) = (nha_phan_phoi_id is null));

create or replace function private.npp_la_vive_kho()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from npp.thanh_vien
                 where user_id = (select auth.uid()) and vai_tro = 'vive_kho');
$$;
revoke all on function private.npp_la_vive_kho() from public, anon;
grant execute on function private.npp_la_vive_kho() to authenticated;

create policy npp_doc_kho on npp.nha_phan_phoi for select to authenticated
  using ((select private.npp_la_vive_kho()));
create policy san_pham_npp_doc_kho on npp.san_pham_npp for select to authenticated
  using ((select private.npp_la_vive_kho()));
create policy phieu_gui_doc_kho on npp.phieu_gui for select to authenticated
  using ((select private.npp_la_vive_kho()));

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
    'thanh_vien', coalesce((
      select jsonb_agg(jsonb_build_object('nha_phan_phoi_id', t.nha_phan_phoi_id, 'vai_tro', t.vai_tro))
      from npp.thanh_vien t where t.user_id = (select auth.uid())
    ), '[]'::jsonb)
  );
$$;

create or replace function npp.moi_thanh_vien(p_email text, p_npp uuid, p_vai_tro text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare v_user uuid;
begin
  if not (select private.npp_la_vive_quan_tri()) then
    raise exception 'khong_quyen' using errcode = '42501';
  end if;
  if p_vai_tro not in ('chu_npp', 'nhan_vien_npp', 'vive_quan_tri', 'vive_kho')
     or ((p_vai_tro in ('vive_quan_tri', 'vive_kho')) <> (p_npp is null)) then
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

-- 2. Sản phẩm: giá sàn, hạn sử dụng ------------------------------------------
alter table npp.san_pham_npp
  add column gia_san bigint check (gia_san >= 0),
  add column han_su_dung_thang integer check (han_su_dung_thang between 1 and 120);
comment on column npp.san_pham_npp.gia_san is 'Giá bán thấp nhất cho phép (đã VAT), dùng khi xét khuyến mãi';
comment on column npp.san_pham_npp.han_su_dung_thang is 'Hạn sử dụng ghi trên sản phẩm, tính bằng tháng';

-- 3. Đối soát ----------------------------------------------------------------
insert into npp.cau_hinh (khoa, gia_tri) values ('nguoi_nhan_ban_chot', '[]') on conflict (khoa) do nothing;

create or replace function npp.doi_soat_chuyen(p_id uuid, p_hanh_dong text, p_ghi_chu text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ds npp.doi_soat%rowtype;
  v_moi text;
  v_xn text[];
begin
  select * into v_ds from npp.doi_soat where id = p_id for update;
  if not found then raise exception 'khong_tim_thay' using errcode = 'P0002'; end if;
  if p_hanh_dong = 'vive_xac_nhan' then
    if not (select private.npp_la_vive_quan_tri()) then raise exception 'khong_quyen' using errcode = '42501'; end if;
    -- BOD 19/12: chỉ người được giao (Thọ) xác nhận. Danh sách trống thì quản trị nào cũng được.
    v_xn := private.npp_cau_hinh_ds('nguoi_xac_nhan_doi_soat');
    if cardinality(v_xn) > 0 and not exists (
      select 1 from auth.users u, unnest(v_xn) e
      where u.id = (select auth.uid()) and lower(u.email) = lower(trim(e))
    ) then
      raise exception 'khong_phai_nguoi_xac_nhan' using errcode = '42501';
    end if;
    if v_ds.trang_thai not in ('nhap', 'npp_khieu_nai') then raise exception 'trang_thai_sai' using errcode = '22023'; end if;
    update npp.doi_soat set trang_thai = 'vive_da_xac_nhan', vive_xac_nhan_boi = (select auth.uid()),
      vive_xac_nhan_luc = now() where id = p_id;
    v_moi := 'vive_da_xac_nhan';
  elsif p_hanh_dong in ('npp_xac_nhan', 'npp_khieu_nai') then
    if not (select private.npp_la_thanh_vien(v_ds.nha_phan_phoi_id)) then
      raise exception 'khong_quyen' using errcode = '42501';
    end if;
    if v_ds.trang_thai <> 'vive_da_xac_nhan' then raise exception 'trang_thai_sai' using errcode = '22023'; end if;
    if p_hanh_dong = 'npp_xac_nhan' then
      update npp.doi_soat set trang_thai = 'chot', npp_xac_nhan_boi = (select auth.uid()), npp_xac_nhan_luc = now()
      where id = p_id;
      v_moi := 'chot';
    else
      if coalesce(length(trim(p_ghi_chu)), 0) = 0 then raise exception 'thieu_ghi_chu' using errcode = '22023'; end if;
      update npp.doi_soat set trang_thai = 'npp_khieu_nai', khieu_nai = left(p_ghi_chu, 2000) where id = p_id;
      v_moi := 'npp_khieu_nai';
    end if;
  else
    raise exception 'hanh_dong_sai' using errcode = '22023';
  end if;
  return v_moi;
end;
$$;

create or replace function private.npp_thu_doi_soat()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_ten text; v_ky text := to_char(new.ky, 'MM/YYYY');
begin
  if tg_op = 'UPDATE' and new.trang_thai = old.trang_thai and new.lap_luc = old.lap_luc then return new; end if;
  select ten into v_ten from npp.nha_phan_phoi where id = new.nha_phan_phoi_id;
  if new.trang_thai = 'nhap' then
    insert into npp.thu_gui (nha_phan_phoi_id, den, tieu_de, noi_dung, loai) values
      (new.nha_phan_phoi_id, private.npp_cau_hinh_ds('nguoi_xac_nhan_doi_soat'),
       'Bảng kê ' || v_ky || ' của ' || v_ten || ' cần VIVE xác nhận',
       'Thanh toán cho nhà phân phối: ' || to_char(new.thanh_toan, 'FM999G999G999G990') || ' đ. Vào Hub để xem và xác nhận.',
       'doi_soat_cho_vive');
  elsif new.trang_thai = 'vive_da_xac_nhan' then
    insert into npp.thu_gui (nha_phan_phoi_id, den, tieu_de, noi_dung, loai) values
      (new.nha_phan_phoi_id, private.npp_email_chu(new.nha_phan_phoi_id),
       'Mời xác nhận bảng kê ' || v_ky,
       'VIVE đã xác nhận bảng kê ' || v_ky || '. Số tiền thanh toán: ' || to_char(new.thanh_toan, 'FM999G999G999G990') || ' đ. Vào Hub để xác nhận hoặc phản hồi.',
       'doi_soat_cho_npp');
  elsif new.trang_thai = 'npp_khieu_nai' then
    insert into npp.thu_gui (nha_phan_phoi_id, den, tieu_de, noi_dung, loai) values
      (new.nha_phan_phoi_id, private.npp_cau_hinh_ds('nguoi_xac_nhan_doi_soat'),
       v_ten || ' phản hồi bảng kê ' || v_ky, coalesce(new.khieu_nai, ''), 'doi_soat_khieu_nai');
  elsif new.trang_thai = 'chot' then
    insert into npp.thu_gui (nha_phan_phoi_id, den, tieu_de, noi_dung, loai) values
      (new.nha_phan_phoi_id,
       array(select distinct e from unnest(private.npp_cau_hinh_ds('nguoi_xac_nhan_doi_soat')
                                           || private.npp_cau_hinh_ds('nguoi_nhan_ban_chot')
                                           || private.npp_email_chu(new.nha_phan_phoi_id)) e),
       'Đã chốt bảng kê ' || v_ky || ' của ' || v_ten,
       'Hai bên đã xác nhận. Thanh toán: ' || to_char(new.thanh_toan, 'FM999G999G999G990') || ' đ. Bản chốt xem và in trên Hub.',
       'doi_soat_chot');
  end if;
  return new;
end;
$$;

-- 4. Sự kiện cho các phòng ban (Team Hub) ------------------------------------
create or replace function private.npp_su_kien(p_loai text, p_npp uuid, p_phong text[], p_tieu_de text, p_duong_dan text, p_them jsonb default '{}')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_npp record;
begin
  select ma, ten into v_npp from npp.nha_phan_phoi where id = p_npp;
  if v_npp.ma like 'DEMO%' then return; end if; -- dữ liệu thử không báo phòng ban
  insert into npp.su_kien_ra (loai, nha_phan_phoi_id, du_lieu)
  values (p_loai, p_npp, jsonb_build_object(
    'phong', to_jsonb(p_phong), 'npp_ma', v_npp.ma, 'npp_ten', v_npp.ten,
    'tieu_de', p_tieu_de, 'duong_dan', 'https://hub.viveshop.com.vn' || p_duong_dan) || p_them);
end;
$$;
revoke all on function private.npp_su_kien(text, uuid, text[], text, text, jsonb) from public, anon, authenticated;

create or replace function private.npp_su_kien_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'lan_tai_len' then
    if new.loai = 'san_pham' and coalesce(new.so_moi, 0) + coalesce(new.so_doi, 0) > 0 then
      perform private.npp_su_kien('san_pham.tai_len', new.nha_phan_phoi_id, array['INV', 'SALE'],
        'Cập nhật sản phẩm: ' || coalesce(new.so_moi, 0) || ' mới, ' || coalesce(new.so_doi, 0) || ' thay đổi',
        '/san-pham', jsonb_build_object('so_moi', new.so_moi, 'so_doi', new.so_doi));
    end if;
  elsif tg_table_name = 'phieu_gui' then
    if tg_op = 'INSERT' then
      perform private.npp_su_kien('phieu_gui.moi', new.nha_phan_phoi_id, array['INV'],
        'Phiếu gửi hàng mới, ngày gửi ' || coalesce(to_char(new.ngay_gui, 'DD/MM/YYYY'), 'chưa ghi'), '/phieu-gui');
    end if;
  elsif tg_table_name = 'tai_lieu' then
    if new.chieu = 'npp_gui' then
      perform private.npp_su_kien('ho_so.moi', new.nha_phan_phoi_id, array['LEG'],
        'Hồ sơ mới: ' || new.ten, '/ho-so', jsonb_build_object('loai_ho_so', new.loai));
    end if;
  elsif tg_table_name = 'de_xuat_km' then
    if new.trang_thai = 'da_gui' and (tg_op = 'INSERT' or old.trang_thai is distinct from 'da_gui') then
      perform private.npp_su_kien('khuyen_mai.de_xuat', new.nha_phan_phoi_id, array['SALE'],
        'Đề xuất khuyến mãi: ' || new.tieu_de, '/khuyen-mai');
    elsif tg_op = 'UPDATE' and new.trang_thai = 'da_duyet' and old.trang_thai <> 'da_duyet' then
      perform private.npp_su_kien('khuyen_mai.da_duyet', new.nha_phan_phoi_id, array['SALE'],
        'Khuyến mãi đã duyệt, đội khuyến mãi lên kế hoạch: ' || new.tieu_de, '/khuyen-mai');
    end if;
  elsif tg_table_name = 'doi_soat' then
    if tg_op = 'UPDATE' and new.trang_thai <> old.trang_thai and new.trang_thai in ('chot', 'npp_khieu_nai') then
      perform private.npp_su_kien('doi_soat.' || case new.trang_thai when 'chot' then 'chot' else 'khieu_nai' end,
        new.nha_phan_phoi_id, array['DIR'],
        case new.trang_thai when 'chot' then 'NPP đã xác nhận, chốt bảng kê ' else 'NPP phản hồi bảng kê ' end
          || to_char(new.ky, 'MM/YYYY'), '/doanh-thu/doi-soat');
    end if;
  elsif tg_table_name = 'yeu_cau_ho_tro' then
    perform private.npp_su_kien('ho_tro.moi', new.nha_phan_phoi_id, array['DIR'],
      'Yêu cầu hỗ trợ ' || coalesce(new.ma, '') || ': ' || new.tieu_de, '/ho-tro/' || new.id);
  end if;
  return null;
end;
$$;
revoke all on function private.npp_su_kien_trigger() from public, anon, authenticated;

create trigger lan_tai_len_su_kien after insert on npp.lan_tai_len
  for each row execute function private.npp_su_kien_trigger();
create trigger phieu_gui_su_kien after insert on npp.phieu_gui
  for each row execute function private.npp_su_kien_trigger();
create trigger tai_lieu_su_kien after insert on npp.tai_lieu
  for each row execute function private.npp_su_kien_trigger();
create trigger de_xuat_km_su_kien after insert or update of trang_thai on npp.de_xuat_km
  for each row execute function private.npp_su_kien_trigger();
create trigger doi_soat_su_kien after update of trang_thai on npp.doi_soat
  for each row execute function private.npp_su_kien_trigger();
create trigger yeu_cau_ho_tro_su_kien after insert on npp.yeu_cau_ho_tro
  for each row execute function private.npp_su_kien_trigger();

-- Nhận hàng: một lần gọi, ghi cả phiếu và các dòng; có chênh lệch thì báo kho + sale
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
  if not ((select private.npp_la_vive_quan_tri()) or (select private.npp_la_vive_kho())) then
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
