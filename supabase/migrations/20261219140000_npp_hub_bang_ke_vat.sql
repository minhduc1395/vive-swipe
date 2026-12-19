-- Hub NPP (BOD 19/12): bảng kê đối soát mới.
-- Doanh thu (chưa VAT) − Hoa hồng VIVE − Phí quản lý − Phí khác = Lợi nhuận chuyển cho NPP (cột thanh_toan giữ nghĩa này);
-- + VAT = Thanh toán cho NPP (sau VAT). Chi tiết sản phẩm tách dòng hàng tặng (0 đồng) để NPP xuất hoá đơn.
alter table npp.doi_soat add column if not exists vat bigint not null default 0;
alter table npp.doi_soat add column if not exists thanh_toan_sau_vat bigint not null default 0;

-- Bảng kê đã lập: tính VAT theo cùng công thức (chi tiết cũ giữ nguyên cho tới khi lập lại).
update npp.doi_soat set
  vat = case when doanh_thu_chua_vat > 0 then round(thanh_toan::numeric * (doanh_thu - doanh_thu_chua_vat) / doanh_thu_chua_vat) else 0 end;
update npp.doi_soat set thanh_toan_sau_vat = thanh_toan + vat;

CREATE OR REPLACE FUNCTION npp.lap_doi_soat(p_npp uuid, p_ky date)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_ky date := date_trunc('month', p_ky)::date;
  v_den date := (date_trunc('month', p_ky) + interval '1 month')::date;
  v_dk npp.dieu_khoan%rowtype;
  v_ty_le_mac_dinh numeric;
  v_dt numeric := 0; v_dt_cv numeric := 0; v_hh numeric := 0;
  v_pql numeric := 0; v_pk numeric := 0; v_dc numeric := 0; v_ln numeric := 0; v_vat numeric := 0;
  v_ct jsonb;
  v_phi jsonb;
  v_id uuid;
  v_tt text;
begin
  if not (select private.npp_la_vive_quan_tri()) then
    raise exception 'khong_quyen' using errcode = '42501';
  end if;
  select trang_thai into v_tt from npp.doi_soat where nha_phan_phoi_id = p_npp and ky = v_ky;
  if v_tt = 'chot' then raise exception 'da_chot' using errcode = '22023'; end if;

  select * into v_dk from npp.dieu_khoan d
  where d.nha_phan_phoi_id = p_npp and d.hieu_luc_tu < v_den
    and (d.hieu_luc_den is null or d.hieu_luc_den >= v_ky)
  order by d.hieu_luc_tu desc limit 1;
  select ty_le_hoa_hong_mac_dinh into v_ty_le_mac_dinh from npp.nha_phan_phoi where id = p_npp;

  with ban as (
    -- Hàng tặng (dòng 0 đồng) tách dòng riêng trong chi tiết.
    select pb.san_pham_id, (pb.doanh_thu = 0) as tang, sum(pb.so_luong) sl, sum(pb.doanh_thu) dt
    from private.npp_ban_hang_phan_bo((v_ky::timestamp at time zone 'Asia/Ho_Chi_Minh'),
                                      (v_den::timestamp at time zone 'Asia/Ho_Chi_Minh')) pb
    where pb.nha_phan_phoi_id = p_npp group by pb.san_pham_id, (pb.doanh_thu = 0)
  ), dong as (
    select s.id, s.barcode, s.ten_vi, b.tang, s.gia_ban_le_vat, b.sl, b.dt,
           b.dt / (1 + coalesce(s.thue_gtgt, 0) / 100) as dt_cv,
           coalesce(s.ty_le_hoa_hong, v_dk.ty_le_hoa_hong, v_ty_le_mac_dinh, 0) as ty_le,
           greatest(coalesce(s.gia_ban_le_vat, 0) * b.sl - b.dt, 0) as giam,
           greatest(coalesce(s.gia_ban_le_vat, 0) * b.sl - b.dt, 0) / (1 + coalesce(s.thue_gtgt, 0) / 100) as giam_cv
    from ban b join npp.san_pham_npp s on s.id = b.san_pham_id
  )
  select coalesce(sum(dt), 0), coalesce(sum(dt_cv), 0), coalesce(sum(dt_cv * ty_le / 100), 0),
         coalesce(jsonb_agg(jsonb_build_object('san_pham_id', id, 'barcode', barcode, 'ten', ten_vi,
           'so_luong', sl, 'doanh_thu', round(dt), 'doanh_thu_chua_vat', round(dt_cv), 'ty_le', ty_le,
           'hoa_hong', round(dt_cv * ty_le / 100), 'giam_gia', round(giam),
           'tang', tang, 'gia_ban_le', gia_ban_le_vat,
           'don_gia', case when sl > 0 then round(dt / sl) else 0 end,
           'loi_nhuan', round(dt_cv * (1 - ty_le / 100))) order by tang, dt desc, ten_vi), '[]'::jsonb),
         case when v_dk.km_cach_chia = 'rieng'
              then coalesce(sum(giam_cv * ((v_dk.km_ty_le_npp / 100) - (1 - ty_le / 100))), 0) else 0 end
    into v_dt, v_dt_cv, v_hh, v_ct, v_dc
  from dong;

  if v_dk.id is not null then
    v_pql := v_dk.phi_quan_ly_co_dinh + v_dt_cv * v_dk.phi_quan_ly_phan_tram / 100;
    for v_phi in select * from jsonb_array_elements(v_dk.phi_khac) loop
      if coalesce(v_phi->>'chu_ky', 'thang') = 'thang' then
        v_pk := v_pk + case when v_phi->>'kieu' = 'phan_tram'
          then v_dt_cv * coalesce((v_phi->>'gia_tri')::numeric, 0) / 100
          else coalesce((v_phi->>'gia_tri')::numeric, 0) end;
      end if;
    end loop;
  end if;

  -- BOD 19/12: Lợi nhuận chuyển cho NPP = DT chưa VAT − hoa hồng − phí quản lý − phí khác (− điều chỉnh KM).
  -- VAT tính trên lợi nhuận theo thuế suất bình quân của hàng bán; Thanh toán (sau VAT) = lợi nhuận + VAT.
  v_ln := v_dt_cv - v_hh - v_pql - v_pk - v_dc;
  if v_dt_cv > 0 then v_vat := v_ln * (v_dt - v_dt_cv) / v_dt_cv; end if;

  insert into npp.doi_soat (nha_phan_phoi_id, ky, dieu_khoan_id, doanh_thu, doanh_thu_chua_vat, hoa_hong,
    phi_quan_ly, phi_khac, dieu_chinh_km, thanh_toan, vat, thanh_toan_sau_vat, chi_tiet, trang_thai, lap_luc,
    vive_xac_nhan_boi, vive_xac_nhan_luc, npp_xac_nhan_boi, npp_xac_nhan_luc, khieu_nai)
  values (p_npp, v_ky, v_dk.id, round(v_dt), round(v_dt_cv), round(v_hh), round(v_pql), round(v_pk), round(v_dc),
    round(v_ln), round(v_vat), round(v_ln) + round(v_vat), v_ct, 'nhap', now(), null, null, null, null, null)
  on conflict (nha_phan_phoi_id, ky) do update set dieu_khoan_id = excluded.dieu_khoan_id,
    doanh_thu = excluded.doanh_thu, doanh_thu_chua_vat = excluded.doanh_thu_chua_vat, hoa_hong = excluded.hoa_hong,
    phi_quan_ly = excluded.phi_quan_ly, phi_khac = excluded.phi_khac, dieu_chinh_km = excluded.dieu_chinh_km,
    thanh_toan = excluded.thanh_toan, vat = excluded.vat, thanh_toan_sau_vat = excluded.thanh_toan_sau_vat,
    chi_tiet = excluded.chi_tiet, trang_thai = 'nhap', lap_luc = now(),
    vive_xac_nhan_boi = null, vive_xac_nhan_luc = null, npp_xac_nhan_boi = null, npp_xac_nhan_luc = null
  returning id into v_id;
  return v_id;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.npp_thu_doi_soat()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_ten text; v_ky text := to_char(new.ky, 'MM/YYYY');
begin
  if tg_op = 'UPDATE' and new.trang_thai = old.trang_thai and new.lap_luc = old.lap_luc then return new; end if;
  select ten into v_ten from npp.nha_phan_phoi where id = new.nha_phan_phoi_id;
  if new.trang_thai = 'nhap' then
    insert into npp.thu_gui (nha_phan_phoi_id, den, tieu_de, noi_dung, loai) values
      (new.nha_phan_phoi_id, private.npp_cau_hinh_ds('nguoi_xac_nhan_doi_soat'),
       'Bảng kê ' || v_ky || ' của ' || v_ten || ' cần VIVE xác nhận',
       'Thanh toán cho nhà phân phối (sau VAT): ' || to_char(new.thanh_toan_sau_vat, 'FM999G999G999G990') || ' đ. Vào Hub để xem và xác nhận.',
       'doi_soat_cho_vive');
  elsif new.trang_thai = 'vive_da_xac_nhan' then
    insert into npp.thu_gui (nha_phan_phoi_id, den, tieu_de, noi_dung, loai) values
      (new.nha_phan_phoi_id, private.npp_email_chu(new.nha_phan_phoi_id),
       'Mời xác nhận bảng kê ' || v_ky,
       'VIVE đã xác nhận bảng kê ' || v_ky || '. Thanh toán cho NPP (sau VAT): ' || to_char(new.thanh_toan_sau_vat, 'FM999G999G999G990') || ' đ. Vào Hub để xác nhận hoặc phản hồi.',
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
       'Hai bên đã xác nhận. Thanh toán cho NPP (sau VAT): ' || to_char(new.thanh_toan_sau_vat, 'FM999G999G999G990') || ' đ. Bản chốt xem và in trên Hub.',
       'doi_soat_chot');
  end if;
  return new;
end;
$function$
;
