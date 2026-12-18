-- VIVE Distribution Hub, giai đoạn 1 (BOD 18/12, docs/10-distribution-hub.md mục 11).
-- Danh mục sản phẩm của NPP (mẫu gộp F02+F03, khóa barcode), phiếu gửi hàng, số bán từ KiotViet, số liệu tab Hiệu quả.
-- Chỉ thêm mới trong schema npp. Không lưu dữ liệu khách của KiotViet (tên, SĐT, email, địa chỉ).

-- 0. Phần đầu mẫu F02 gắn vào NPP
alter table npp.nha_phan_phoi
  add column so_hop_dong text,
  add column nguoi_dai_dien text,
  add column ty_le_hoa_hong_mac_dinh numeric(5,2) check (ty_le_hoa_hong_mac_dinh between 0 and 100);

-- 1. Sản phẩm NPP khai (một dòng = một barcode; một barcode chỉ thuộc một NPP)
create table npp.san_pham_npp (
  id uuid primary key default gen_random_uuid(),
  nha_phan_phoi_id uuid not null references npp.nha_phan_phoi on delete restrict,
  barcode text not null unique check (barcode ~ '^[0-9]{8,14}$'),
  ma_sku_nhan text,
  ten_vi text not null check (char_length(ten_vi) between 1 and 300),
  ten_en text,
  quy_cach text,
  dvt text,
  thuong_hieu text,
  so_cong_bo text,
  nhan_phu_vi boolean,
  gia_ban_le_vat bigint check (gia_ban_le_vat >= 0),            -- VNĐ, đã gồm VAT
  thue_gtgt numeric(5,2) check (thue_gtgt between 0 and 100),    -- %, ví dụ 8
  ty_le_hoa_hong numeric(5,2) check (ty_le_hoa_hong between 0 and 100), -- %, trống = mặc định của NPP
  tao_luc timestamptz not null default now(),
  cap_nhat timestamptz not null default now(),
  cap_nhat_boi uuid default auth.uid()
);
create index san_pham_npp_npp_idx on npp.san_pham_npp (nha_phan_phoi_id);
create trigger san_pham_npp_cap_nhat before update on npp.san_pham_npp for each row execute function private.npp_dat_cap_nhat();

-- 2. Lần tải file (mẫu sản phẩm của NPP, hoặc file KiotViet của VIVE). File gốc lưu ở R2.
create table npp.lan_tai_len (
  id uuid primary key default gen_random_uuid(),
  loai text not null check (loai in ('san_pham','kiotviet')),
  nha_phan_phoi_id uuid references npp.nha_phan_phoi on delete cascade, -- null với kiotviet
  nguoi_tai uuid not null default auth.uid() references auth.users on delete set null,
  ten_file text not null,
  khoa_r2 text,
  so_dong integer not null default 0,
  so_moi integer not null default 0,
  so_doi integer not null default 0,
  so_loi integer not null default 0,
  loi jsonb not null default '[]',      -- [{dong, cot, ly_do}]
  tu_ngay date,                          -- kiotviet: khoảng ngày trong file
  den_ngay date,
  tao_luc timestamptz not null default now(),
  constraint lan_tai_len_npp check ((loai = 'san_pham') = (nha_phan_phoi_id is not null))
);
create index lan_tai_len_npp_idx on npp.lan_tai_len (nha_phan_phoi_id, tao_luc desc);

-- 3. Phiếu gửi hàng (thay F03): NPP khai số gửi; nhân viên VIVE xác nhận khi nhận
create table npp.phieu_gui (
  id uuid primary key default gen_random_uuid(),
  nha_phan_phoi_id uuid not null references npp.nha_phan_phoi on delete restrict,
  lan_tai_len_id uuid references npp.lan_tai_len on delete set null,
  trang_thai text not null default 'cho_nhan' check (trang_thai in ('cho_nhan','da_nhan','huy')),
  ngay_gui date not null default current_date,
  nguoi_nhan uuid references auth.users on delete set null,
  nhan_luc timestamptz,
  ghi_chu text,
  tao_luc timestamptz not null default now()
);
create index phieu_gui_npp_idx on npp.phieu_gui (nha_phan_phoi_id, tao_luc desc);

create table npp.phieu_gui_dong (
  id bigint generated always as identity primary key,
  phieu_gui_id uuid not null references npp.phieu_gui on delete cascade,
  san_pham_id uuid not null references npp.san_pham_npp on delete restrict,
  so_lo text,
  han_dung date,
  sl_gui integer not null check (sl_gui > 0),
  sl_nhan integer check (sl_nhan >= 0),
  sl_dat integer check (sl_dat >= 0),
  sl_loi integer check (sl_loi >= 0),
  ly_do_loi text,
  sl_tester integer check (sl_tester >= 0)
);
create index phieu_gui_dong_phieu_idx on npp.phieu_gui_dong (phieu_gui_id);
create index phieu_gui_dong_sp_idx on npp.phieu_gui_dong (san_pham_id);

-- 4. Mã hàng KiotViet → sản phẩm NPP (mã POS VIVE, combo nhiều thành phần). Quản trị VIVE gán.
create table npp.ma_hang_anh_xa (
  ma_hang text not null check (char_length(ma_hang) between 1 and 60),
  san_pham_id uuid not null references npp.san_pham_npp on delete cascade,
  he_so numeric(10,3) not null default 1 check (he_so > 0),   -- 1 combo = he_so đơn vị sản phẩm
  tao_luc timestamptz not null default now(),
  primary key (ma_hang, san_pham_id)
);
create index ma_hang_anh_xa_sp_idx on npp.ma_hang_anh_xa (san_pham_id);

-- 5. Dòng bán từ KiotViet "Chi tiết hóa đơn" (chỉ hóa đơn Hoàn thành, không cột khách hàng)
create table npp.ban_hang_dong (
  id bigint generated always as identity primary key,
  lan_tai_len_id uuid references npp.lan_tai_len on delete set null,
  ma_hoa_don text not null,        -- HD000197.01
  ma_hoa_don_goc text not null,    -- HD000197 (bản sửa .01, .02 thay bản trước cùng gốc)
  thu_tu_dong integer not null,    -- thứ tự dòng trong hóa đơn
  thoi_gian timestamptz not null,
  chi_nhanh text,
  ma_hang text not null,
  ma_vach text,
  ten_hang text,
  thuong_hieu text,
  dvt text,
  so_luong numeric(12,3) not null,
  don_gia bigint,
  giam_gia bigint,
  gia_ban bigint,
  thanh_tien bigint not null,
  ma_tra_hang text,
  tao_luc timestamptz not null default now(),
  constraint ban_hang_dong_duy_nhat unique (ma_hoa_don, thu_tu_dong)
);
create index ban_hang_dong_thoi_gian_idx on npp.ban_hang_dong (thoi_gian);
create index ban_hang_dong_goc_idx on npp.ban_hang_dong (ma_hoa_don_goc);
create index ban_hang_dong_ma_vach_idx on npp.ban_hang_dong (ma_vach);
create index ban_hang_dong_ma_hang_idx on npp.ban_hang_dong (ma_hang);

-- Hàm kiểm: người gọi là thành viên (chủ hoặc nhân viên) của NPP này
create or replace function private.npp_la_thanh_vien(p_npp uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from npp.thanh_vien
                 where user_id = (select auth.uid()) and nha_phan_phoi_id = p_npp);
$$;
revoke execute on function private.npp_la_thanh_vien(uuid) from public, anon;
grant execute on function private.npp_la_thanh_vien(uuid) to authenticated;

-- Quyền bảng (RLS quyết định từng dòng)
grant select, insert, update, delete on npp.san_pham_npp, npp.lan_tai_len, npp.phieu_gui, npp.phieu_gui_dong,
  npp.ma_hang_anh_xa, npp.ban_hang_dong to authenticated;
grant all on npp.san_pham_npp, npp.lan_tai_len, npp.phieu_gui, npp.phieu_gui_dong,
  npp.ma_hang_anh_xa, npp.ban_hang_dong to service_role;

alter table npp.san_pham_npp enable row level security;
alter table npp.lan_tai_len enable row level security;
alter table npp.phieu_gui enable row level security;
alter table npp.phieu_gui_dong enable row level security;
alter table npp.ma_hang_anh_xa enable row level security;
alter table npp.ban_hang_dong enable row level security;

-- san_pham_npp: thành viên NPP đọc, thêm, sửa dòng của NPP mình (không chuyển sang NPP khác); chỉ quản trị VIVE xóa
create policy san_pham_npp_doc on npp.san_pham_npp for select to authenticated
  using (nha_phan_phoi_id in (select private.npp_cua_toi()) or (select private.npp_la_vive_quan_tri()));
create policy san_pham_npp_them on npp.san_pham_npp for insert to authenticated
  with check ((select private.npp_la_thanh_vien(nha_phan_phoi_id)) or (select private.npp_la_vive_quan_tri()));
create policy san_pham_npp_sua on npp.san_pham_npp for update to authenticated
  using ((select private.npp_la_thanh_vien(nha_phan_phoi_id)) or (select private.npp_la_vive_quan_tri()))
  with check ((select private.npp_la_thanh_vien(nha_phan_phoi_id)) or (select private.npp_la_vive_quan_tri()));
create policy san_pham_npp_xoa on npp.san_pham_npp for delete to authenticated
  using ((select private.npp_la_vive_quan_tri()));

-- lan_tai_len: NPP ghi và đọc lần tải mẫu sản phẩm của mình; kiotviet chỉ quản trị VIVE. Không sửa, không xóa (trừ quản trị).
create policy lan_tai_len_doc on npp.lan_tai_len for select to authenticated
  using (nha_phan_phoi_id in (select private.npp_cua_toi()) or (select private.npp_la_vive_quan_tri()));
create policy lan_tai_len_them on npp.lan_tai_len for insert to authenticated
  with check (nguoi_tai = (select auth.uid()) and (
    (loai = 'san_pham' and (select private.npp_la_thanh_vien(nha_phan_phoi_id)))
    or (select private.npp_la_vive_quan_tri())));
create policy lan_tai_len_sua on npp.lan_tai_len for update to authenticated
  using ((select private.npp_la_vive_quan_tri()) or (nguoi_tai = (select auth.uid()) and tao_luc > now() - interval '1 hour'))
  with check ((select private.npp_la_vive_quan_tri()) or (nguoi_tai = (select auth.uid()) and loai = 'san_pham'
    and (select private.npp_la_thanh_vien(nha_phan_phoi_id))));
create policy lan_tai_len_xoa on npp.lan_tai_len for delete to authenticated
  using ((select private.npp_la_vive_quan_tri()));

-- phieu_gui: NPP tạo phiếu chờ nhận, hủy khi còn chờ; quản trị VIVE xác nhận nhận hàng
create policy phieu_gui_doc on npp.phieu_gui for select to authenticated
  using (nha_phan_phoi_id in (select private.npp_cua_toi()) or (select private.npp_la_vive_quan_tri()));
create policy phieu_gui_them on npp.phieu_gui for insert to authenticated
  with check ((select private.npp_la_vive_quan_tri())
    or ((select private.npp_la_thanh_vien(nha_phan_phoi_id)) and trang_thai = 'cho_nhan' and nguoi_nhan is null and nhan_luc is null));
create policy phieu_gui_sua on npp.phieu_gui for update to authenticated
  using ((select private.npp_la_vive_quan_tri())
    or ((select private.npp_la_thanh_vien(nha_phan_phoi_id)) and trang_thai = 'cho_nhan'))
  with check ((select private.npp_la_vive_quan_tri())
    or ((select private.npp_la_thanh_vien(nha_phan_phoi_id)) and trang_thai in ('cho_nhan','huy') and nguoi_nhan is null and nhan_luc is null));
create policy phieu_gui_xoa on npp.phieu_gui for delete to authenticated
  using ((select private.npp_la_vive_quan_tri()));

-- phieu_gui_dong: NPP thêm, sửa dòng khi phiếu còn chờ và không điền phần kiểm nhận; quản trị VIVE điền phần kiểm nhận
create or replace function private.npp_phieu_cho_cua_toi(p_phieu uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from npp.phieu_gui p
                 join npp.thanh_vien t on t.nha_phan_phoi_id = p.nha_phan_phoi_id and t.user_id = (select auth.uid())
                 where p.id = p_phieu and p.trang_thai = 'cho_nhan');
$$;
create or replace function private.npp_san_pham_cua_phieu(p_phieu uuid, p_sp uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from npp.phieu_gui p join npp.san_pham_npp s on s.nha_phan_phoi_id = p.nha_phan_phoi_id
                 where p.id = p_phieu and s.id = p_sp);
$$;
revoke execute on function private.npp_phieu_cho_cua_toi(uuid) from public, anon;
revoke execute on function private.npp_san_pham_cua_phieu(uuid, uuid) from public, anon;
grant execute on function private.npp_phieu_cho_cua_toi(uuid) to authenticated;
grant execute on function private.npp_san_pham_cua_phieu(uuid, uuid) to authenticated;

create policy phieu_gui_dong_doc on npp.phieu_gui_dong for select to authenticated
  using (exists (select 1 from npp.phieu_gui p where p.id = phieu_gui_id));   -- RLS của phieu_gui lọc tiếp
create policy phieu_gui_dong_them on npp.phieu_gui_dong for insert to authenticated
  with check ((select private.npp_san_pham_cua_phieu(phieu_gui_id, san_pham_id)) and (
    (select private.npp_la_vive_quan_tri())
    or ((select private.npp_phieu_cho_cua_toi(phieu_gui_id))
        and sl_nhan is null and sl_dat is null and sl_loi is null and ly_do_loi is null and sl_tester is null)));
create policy phieu_gui_dong_sua on npp.phieu_gui_dong for update to authenticated
  using ((select private.npp_la_vive_quan_tri()) or (select private.npp_phieu_cho_cua_toi(phieu_gui_id)))
  with check ((select private.npp_san_pham_cua_phieu(phieu_gui_id, san_pham_id)) and (
    (select private.npp_la_vive_quan_tri())
    or ((select private.npp_phieu_cho_cua_toi(phieu_gui_id))
        and sl_nhan is null and sl_dat is null and sl_loi is null and ly_do_loi is null and sl_tester is null)));
create policy phieu_gui_dong_xoa on npp.phieu_gui_dong for delete to authenticated
  using ((select private.npp_la_vive_quan_tri()) or (select private.npp_phieu_cho_cua_toi(phieu_gui_id)));

-- ma_hang_anh_xa, ban_hang_dong: chỉ quản trị VIVE (NPP xem số qua hàm tổng hợp bên dưới, không thấy mã hóa đơn)
create policy ma_hang_anh_xa_quan_tri on npp.ma_hang_anh_xa for all to authenticated
  using ((select private.npp_la_vive_quan_tri())) with check ((select private.npp_la_vive_quan_tri()));
create policy ban_hang_dong_quan_tri on npp.ban_hang_dong for all to authenticated
  using ((select private.npp_la_vive_quan_tri())) with check ((select private.npp_la_vive_quan_tri()));

-- 6. Phân bổ dòng bán về sản phẩm NPP.
-- Mã hàng có ánh xạ: dùng ánh xạ (combo chia doanh thu theo he_so × giá bán lẻ; thiếu giá thì theo he_so).
-- Không có ánh xạ: khớp mã vạch = barcode.
create or replace function private.npp_ban_hang_phan_bo(p_tu timestamptz, p_den timestamptz)
returns table (ban_hang_dong_id bigint, ma_hoa_don_goc text, thoi_gian timestamptz, san_pham_id uuid,
               nha_phan_phoi_id uuid, so_luong numeric, doanh_thu numeric)
language sql stable security definer set search_path = '' as $$
  with dong as (
    select b.* from npp.ban_hang_dong b where b.thoi_gian >= p_tu and b.thoi_gian < p_den
  ), qua_anh_xa as (
    select d.id, d.ma_hoa_don_goc, d.thoi_gian, s.id as san_pham_id, s.nha_phan_phoi_id,
           d.so_luong * a.he_so as so_luong,
           d.thanh_tien * case
             when sum(a.he_so * coalesce(s.gia_ban_le_vat, 0)) over (partition by d.id) > 0
               then (a.he_so * coalesce(s.gia_ban_le_vat, 0)) / sum(a.he_so * coalesce(s.gia_ban_le_vat, 0)) over (partition by d.id)
             else a.he_so / sum(a.he_so) over (partition by d.id) end as doanh_thu
    from dong d join npp.ma_hang_anh_xa a on a.ma_hang = d.ma_hang
    join npp.san_pham_npp s on s.id = a.san_pham_id
  ), qua_ma_vach as (
    select d.id, d.ma_hoa_don_goc, d.thoi_gian, s.id, s.nha_phan_phoi_id, d.so_luong, d.thanh_tien::numeric
    from dong d join npp.san_pham_npp s on s.barcode = d.ma_vach
    where not exists (select 1 from npp.ma_hang_anh_xa a where a.ma_hang = d.ma_hang)
  )
  select * from qua_anh_xa union all select * from qua_ma_vach;
$$;
revoke execute on function private.npp_ban_hang_phan_bo(timestamptz, timestamptz) from public, anon, authenticated;

-- 7. Hàm cho tab Hiệu quả (NPP và quản trị VIVE gọi). Ngày tính theo giờ Việt Nam.
create or replace function npp.hieu_qua_san_pham(p_npp uuid, p_tu date, p_den date)
returns table (san_pham_id uuid, barcode text, ten_vi text, so_luong numeric, doanh_thu bigint,
               so_hoa_don bigint, gia_ban_tb bigint, hoa_hong bigint, tien_ve_npp bigint, ton_uoc_tinh numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not ((select private.npp_la_thanh_vien(p_npp)) or (select private.npp_la_vive_quan_tri())) then
    raise exception 'khong_quyen' using errcode = '42501';
  end if;
  if p_den < p_tu or p_den - p_tu > 366 then
    raise exception 'khoang_ngay_sai' using errcode = '22023';
  end if;
  return query
  with ban as (
    select pb.san_pham_id, sum(pb.so_luong) as sl, sum(pb.doanh_thu) as dt, count(distinct pb.ma_hoa_don_goc) as hd
    from private.npp_ban_hang_phan_bo((p_tu::timestamp at time zone 'Asia/Ho_Chi_Minh'),
                                      ((p_den + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh')) pb
    where pb.nha_phan_phoi_id = p_npp
    group by pb.san_pham_id
  ), ban_tat_ca as (
    select pb.san_pham_id, sum(pb.so_luong) as sl
    from private.npp_ban_hang_phan_bo('-infinity', 'infinity') pb
    where pb.nha_phan_phoi_id = p_npp group by pb.san_pham_id
  ), nhan as (
    select d.san_pham_id, sum(d.sl_dat) as sl
    from npp.phieu_gui_dong d join npp.phieu_gui p on p.id = d.phieu_gui_id
    where p.nha_phan_phoi_id = p_npp and p.trang_thai = 'da_nhan' group by d.san_pham_id
  )
  select s.id, s.barcode, s.ten_vi,
         coalesce(b.sl, 0),
         round(coalesce(b.dt, 0))::bigint,
         coalesce(b.hd, 0),
         case when coalesce(b.sl, 0) > 0 then round(b.dt / b.sl)::bigint end,
         round(coalesce(b.dt, 0) / (1 + coalesce(s.thue_gtgt, 0) / 100)
               * coalesce(s.ty_le_hoa_hong, n.ty_le_hoa_hong_mac_dinh, 0) / 100)::bigint,
         round(coalesce(b.dt, 0) / (1 + coalesce(s.thue_gtgt, 0) / 100)
               * (1 - coalesce(s.ty_le_hoa_hong, n.ty_le_hoa_hong_mac_dinh, 0) / 100))::bigint,
         case when nh.sl is not null then nh.sl - coalesce(bt.sl, 0) end
  from npp.san_pham_npp s
  join npp.nha_phan_phoi n on n.id = s.nha_phan_phoi_id
  left join ban b on b.san_pham_id = s.id
  left join ban_tat_ca bt on bt.san_pham_id = s.id
  left join nhan nh on nh.san_pham_id = s.id
  where s.nha_phan_phoi_id = p_npp
  order by coalesce(b.dt, 0) desc, s.ten_vi;
end;
$$;

create or replace function npp.hieu_qua_theo_ngay(p_npp uuid, p_tu date, p_den date)
returns table (ngay date, so_luong numeric, doanh_thu bigint, so_hoa_don bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not ((select private.npp_la_thanh_vien(p_npp)) or (select private.npp_la_vive_quan_tri())) then
    raise exception 'khong_quyen' using errcode = '42501';
  end if;
  if p_den < p_tu or p_den - p_tu > 366 then
    raise exception 'khoang_ngay_sai' using errcode = '22023';
  end if;
  return query
  select g.ngay::date,
         coalesce(sum(pb.so_luong), 0),
         round(coalesce(sum(pb.doanh_thu), 0))::bigint,
         count(distinct pb.ma_hoa_don_goc)
  from generate_series(p_tu::timestamp, p_den::timestamp, interval '1 day') g(ngay)
  left join private.npp_ban_hang_phan_bo((p_tu::timestamp at time zone 'Asia/Ho_Chi_Minh'),
                                         ((p_den + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh')) pb
    on pb.nha_phan_phoi_id = p_npp and (pb.thoi_gian at time zone 'Asia/Ho_Chi_Minh')::date = g.ngay::date
  group by g.ngay order by g.ngay;
end;
$$;

-- Quản trị VIVE: dòng bán chưa khớp sản phẩm nào (để gán mã vạch hoặc ánh xạ)
create or replace function npp.ban_hang_chua_khop(p_tu date, p_den date)
returns table (ma_hang text, ma_vach text, ten_hang text, thuong_hieu text, so_dong bigint, so_luong numeric, doanh_thu bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select private.npp_la_vive_quan_tri()) then
    raise exception 'khong_quyen' using errcode = '42501';
  end if;
  return query
  select b.ma_hang, max(b.ma_vach), max(b.ten_hang), max(b.thuong_hieu), count(*), sum(b.so_luong), sum(b.thanh_tien)::bigint
  from npp.ban_hang_dong b
  where b.thoi_gian >= (p_tu::timestamp at time zone 'Asia/Ho_Chi_Minh')
    and b.thoi_gian < ((p_den + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh')
    and not exists (select 1 from npp.ma_hang_anh_xa a where a.ma_hang = b.ma_hang)
    and not exists (select 1 from npp.san_pham_npp s where s.barcode = b.ma_vach)
  group by b.ma_hang order by sum(b.thanh_tien) desc;
end;
$$;

revoke execute on function npp.hieu_qua_san_pham(uuid, date, date) from public, anon;
revoke execute on function npp.hieu_qua_theo_ngay(uuid, date, date) from public, anon;
revoke execute on function npp.ban_hang_chua_khop(date, date) from public, anon;
grant execute on function npp.hieu_qua_san_pham(uuid, date, date) to authenticated;
grant execute on function npp.hieu_qua_theo_ngay(uuid, date, date) to authenticated;
grant execute on function npp.ban_hang_chua_khop(date, date) to authenticated;

comment on table npp.ban_hang_dong is 'Dòng bán từ KiotViet "Chi tiết hóa đơn". KHÔNG lưu cột khách hàng. Nhập: xóa dòng cũ cùng ma_hoa_don_goc rồi chèn bản mới nhất.';
