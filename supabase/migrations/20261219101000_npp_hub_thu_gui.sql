-- Hub: tự ghi email nháp (npp.thu_gui) cho yêu cầu hỗ trợ, trả lời, đối soát. Bản nháp: chưa gửi thật.

create or replace function private.npp_email_cua(p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select email from auth.users where id = p_user;
$$;
revoke execute on function private.npp_email_cua(uuid) from public, anon, authenticated;

create or replace function private.npp_email_chu(p_npp uuid) returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(u.email order by u.email), '{}')
  from npp.thanh_vien t join auth.users u on u.id = t.user_id
  where t.nha_phan_phoi_id = p_npp and t.vai_tro = 'chu_npp' and u.email is not null;
$$;
revoke execute on function private.npp_email_chu(uuid) from public, anon, authenticated;

create or replace function private.npp_cau_hinh_ds(p_khoa text) returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array(select jsonb_array_elements_text(case jsonb_typeof(gia_tri)
      when 'array' then gia_tri when 'string' then jsonb_build_array(gia_tri) else '[]'::jsonb end)), '{}')
  from npp.cau_hinh where khoa = p_khoa;
$$;
revoke execute on function private.npp_cau_hinh_ds(text) from public, anon, authenticated;

create or replace function private.npp_thu_yeu_cau() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_email text := private.npp_email_cua(new.tao_boi);
begin
  insert into npp.thu_gui (nha_phan_phoi_id, den, tieu_de, noi_dung, loai) values
    (new.nha_phan_phoi_id, case when v_email is null then '{}' else array[v_email] end,
     'VIVE đã nhận yêu cầu ' || new.ma,
     'VIVE đã nhận yêu cầu hỗ trợ "' || new.tieu_de || '" (' || new.ma || '). VIVE sẽ phân công người phản hồi và báo lại qua email.',
     'ho_tro_xac_nhan'),
    (new.nha_phan_phoi_id, coalesce(private.npp_cau_hinh_ds('email_ho_tro'), '{}'),
     'Yêu cầu hỗ trợ mới ' || new.ma, 'Có yêu cầu hỗ trợ mới: "' || new.tieu_de || '". Vào Hub để phân công.',
     'ho_tro_moi');
  return new;
end;
$$;
create trigger yeu_cau_thu after insert on npp.yeu_cau_ho_tro
  for each row execute function private.npp_thu_yeu_cau();

create or replace function private.npp_thu_tra_loi() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_yc npp.yeu_cau_ho_tro%rowtype; v_email text;
begin
  if not new.la_vive then return new; end if;
  select * into v_yc from npp.yeu_cau_ho_tro where id = new.yeu_cau_id;
  v_email := private.npp_email_cua(v_yc.tao_boi);
  insert into npp.thu_gui (nha_phan_phoi_id, den, tieu_de, noi_dung, loai) values
    (v_yc.nha_phan_phoi_id, case when v_email is null then '{}' else array[v_email] end,
     'VIVE đã trả lời yêu cầu ' || v_yc.ma, left(new.noi_dung, 1000), 'ho_tro_tra_loi');
  return new;
end;
$$;
create trigger tin_nhan_thu after insert on npp.tin_nhan_ho_tro
  for each row execute function private.npp_thu_tra_loi();

create or replace function private.npp_thu_doi_soat() returns trigger
language plpgsql security definer set search_path = '' as $$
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
      (new.nha_phan_phoi_id, private.npp_cau_hinh_ds('nguoi_xac_nhan_doi_soat') || private.npp_email_chu(new.nha_phan_phoi_id),
       'Đã chốt bảng kê ' || v_ky || ' của ' || v_ten,
       'Hai bên đã xác nhận. Thanh toán: ' || to_char(new.thanh_toan, 'FM999G999G999G990') || ' đ.', 'doi_soat_chot');
  end if;
  return new;
end;
$$;
create trigger doi_soat_thu after insert or update on npp.doi_soat
  for each row execute function private.npp_thu_doi_soat();
