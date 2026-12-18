-- VIVE Distribution Hub GĐ2–4 bản nháp (BOD 18–19/12, docs/10-distribution-hub.md mục 12).
-- Điều khoản hợp tác, đối soát tháng, hồ sơ & chứng từ, biểu mẫu, đề xuất khuyến mãi (+ giới hạn lượt AI),
-- trung tâm hỗ trợ, hộp thư nháp (email chưa gửi thật), cấu hình.
-- Chỉ thêm mới trong schema npp.

-- 0. Hàm kiểm: chủ NPP hoặc nhân viên NPP; quản trị VIVE
--    (private.npp_la_thanh_vien, private.npp_la_vive_quan_tri, private.npp_la_chu đã có)

-- 1. Cấu hình chung (chỉ quản trị)
create table npp.cau_hinh (
  khoa text primary key,
  gia_tri jsonb not null,
  cap_nhat timestamptz not null default now()
);
insert into npp.cau_hinh (khoa, gia_tri) values
  ('nguoi_xac_nhan_doi_soat', '[]'::jsonb),   -- danh sách email (Đức, Thọ): quản trị điền trên Hub
  ('email_ho_tro', 'null'::jsonb);            -- hộp thư nhận yêu cầu hỗ trợ (để sau, BOD 19/12)

-- 2. Điều khoản hợp tác theo NPP, có hiệu lực theo thời gian (mục 12.3)
create table npp.dieu_khoan (
  id uuid primary key default gen_random_uuid(),
  nha_phan_phoi_id uuid not null references npp.nha_phan_phoi on delete cascade,
  so_hop_dong text,
  hieu_luc_tu date not null,
  hieu_luc_den date,
  ty_le_hoa_hong numeric(5,2) not null check (ty_le_hoa_hong between 0 and 100),
  phi_quan_ly_co_dinh bigint not null default 0 check (phi_quan_ly_co_dinh >= 0),
  phi_quan_ly_phan_tram numeric(5,2) not null default 0 check (phi_quan_ly_phan_tram between 0 and 100),
  km_cach_chia text not null default 'theo_hop_dong' check (km_cach_chia in ('theo_hop_dong', 'rieng')),
  km_ty_le_npp numeric(5,2) check (km_ty_le_npp between 0 and 100),
  phi_khac jsonb not null default '[]'::jsonb check (jsonb_typeof(phi_khac) = 'array'),
  han_thanh_toan_ngay integer not null default 15 check (han_thanh_toan_ngay between 0 and 365),
  ghi_chu text,
  tao_boi uuid default auth.uid(),
  tao_luc timestamptz not null default now(),
  cap_nhat timestamptz not null default now(),
  constraint dieu_khoan_ngay check (hieu_luc_den is null or hieu_luc_den >= hieu_luc_tu),
  constraint dieu_khoan_km check (km_cach_chia = 'theo_hop_dong' or km_ty_le_npp is not null)
);
create index dieu_khoan_npp_idx on npp.dieu_khoan (nha_phan_phoi_id, hieu_luc_tu desc);

-- 3. Hồ sơ & chứng từ (file ở R2 bucket vive-hub-files)
create table npp.tai_lieu (
  id uuid primary key default gen_random_uuid(),
  nha_phan_phoi_id uuid not null references npp.nha_phan_phoi on delete cascade,
  loai text not null check (loai in ('hop_dong', 'phu_luc', 'dkkd', 'uy_quyen', 'cong_bo_my_pham',
    'chung_tu_nhap_khau', 'bang_ke_doanh_thu', 'hoa_don_gtgt', 'tai_khoan_ngan_hang', 'chinh_sach_doi_tra',
    'huong_dan', 'khac')),
  ten text not null check (length(ten) between 1 and 200),
  khoa_r2 text not null,
  kich_thuoc integer check (kich_thuoc >= 0),
  mime text,
  chieu text not null default 'npp_gui' check (chieu in ('npp_gui', 'vive_gui')),
  san_pham_id uuid references npp.san_pham_npp on delete set null,
  ky date,
  hieu_luc_den date,
  ghi_chu text,
  tai_boi uuid default auth.uid(),
  tao_luc timestamptz not null default now()
);
create index tai_lieu_npp_idx on npp.tai_lieu (nha_phan_phoi_id, tao_luc desc);

-- 4. Đối soát tháng (mục 12.2, 12.3). Số liệu là ảnh chụp lúc lập; lập lại khi chưa chốt.
create table npp.doi_soat (
  id uuid primary key default gen_random_uuid(),
  nha_phan_phoi_id uuid not null references npp.nha_phan_phoi on delete cascade,
  ky date not null check (extract(day from ky) = 1),
  dieu_khoan_id uuid references npp.dieu_khoan on delete set null,
  doanh_thu bigint not null default 0,
  doanh_thu_chua_vat bigint not null default 0,
  hoa_hong bigint not null default 0,
  phi_quan_ly bigint not null default 0,
  phi_khac bigint not null default 0,
  dieu_chinh_km bigint not null default 0,
  thanh_toan bigint not null default 0,
  chi_tiet jsonb not null default '[]'::jsonb,
  trang_thai text not null default 'nhap'
    check (trang_thai in ('nhap', 'vive_da_xac_nhan', 'npp_khieu_nai', 'chot')),
  vive_xac_nhan_boi uuid,
  vive_xac_nhan_luc timestamptz,
  npp_xac_nhan_boi uuid,
  npp_xac_nhan_luc timestamptz,
  khieu_nai text,
  lap_luc timestamptz not null default now(),
  constraint doi_soat_duy_nhat unique (nha_phan_phoi_id, ky)
);

-- 5. Biểu mẫu (F01–F09), có phiên bản
create table npp.bieu_mau (
  id uuid primary key default gen_random_uuid(),
  ma text not null unique,
  ten text not null,
  mo_ta text,
  phien_ban text not null default '1.0',
  ban_hanh date,
  khoa_r2 text,
  duong_dan text,               -- trang trong Hub (vd. /san-pham/mau)
  hien_thi boolean not null default true,
  thu_tu integer not null default 0,
  cap_nhat timestamptz not null default now()
);
insert into npp.bieu_mau (ma, ten, mo_ta, phien_ban, ban_hanh, duong_dan, thu_tu) values
  ('F01', 'Danh mục hồ sơ nhãn hàng', 'Danh sách hồ sơ cần nộp trước khi giao hàng', '01', '2026-10-01', null, 1),
  ('F02-F03', 'Mẫu khai sản phẩm và số lượng (gộp F02 + F03)', 'Một file: thông tin sản phẩm theo barcode, số lượng gửi', '1.0', '2026-12-19', '/san-pham/mau', 2),
  ('F04', 'Phiếu đề nghị bổ sung hàng', null, '01', '2026-10-01', null, 4),
  ('F05', 'Phiếu bàn giao ca, đối soát tiền', null, '01', '2026-10-01', null, 5),
  ('F06', 'Báo cáo bán hàng', null, '01', '2026-10-01', null, 6),
  ('F07', 'Biên bản sự cố hàng hóa', null, '01', '2026-10-01', null, 7),
  ('F08', 'Phiếu đổi trả, khiếu nại', null, '01', '2026-10-01', null, 8),
  ('F09', 'Phiếu phê duyệt giá khuyến mãi', 'Căn cứ cho đề xuất chương trình khuyến mãi', '01', '2026-10-01', null, 9);

-- 6. Đề xuất khuyến mãi của NPP (mục 12.2)
create table npp.de_xuat_km (
  id uuid primary key default gen_random_uuid(),
  nha_phan_phoi_id uuid not null references npp.nha_phan_phoi on delete cascade,
  tieu_de text not null check (length(tieu_de) between 1 and 200),
  mo_ta_tu_do text check (length(mo_ta_tu_do) <= 4000),
  co_che text not null default 'khac'
    check (co_che in ('giam_phan_tram', 'dong_gia', 'mua_x_tang_y', 'combo', 'qua_tang', 'khac')),
  gia_tri text,
  san_pham_ids uuid[] not null default '{}',
  bat_dau date,
  ket_thuc date,
  gia_de_xuat bigint check (gia_de_xuat >= 0),
  npp_chiu_phan_tram numeric(5,2) check (npp_chiu_phan_tram between 0 and 100),
  ghi_chu text,
  trang_thai text not null default 'nhap' check (trang_thai in ('nhap', 'da_gui', 'da_duyet', 'tra_lai', 'huy')),
  ly_do_tra_lai text,
  duyet_boi uuid,
  duyet_luc timestamptz,
  tao_boi uuid default auth.uid(),
  tao_luc timestamptz not null default now(),
  cap_nhat timestamptz not null default now(),
  constraint de_xuat_km_ngay check (ket_thuc is null or bat_dau is null or ket_thuc >= bat_dau)
);
create index de_xuat_km_npp_idx on npp.de_xuat_km (nha_phan_phoi_id, tao_luc desc);

-- 7. Lượt dùng AI (chống spam). Chỉ ghi qua npp.xin_luot_ai.
create table npp.luot_ai (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  loai text not null,
  tao_luc timestamptz not null default now()
);
create index luot_ai_user_idx on npp.luot_ai (user_id, tao_luc desc);

-- 8. Trung tâm hỗ trợ
create sequence npp.yeu_cau_ho_tro_so;
create table npp.yeu_cau_ho_tro (
  id uuid primary key default gen_random_uuid(),
  ma text not null unique default ('HT-' || lpad(nextval('npp.yeu_cau_ho_tro_so')::text, 4, '0')),
  nha_phan_phoi_id uuid not null references npp.nha_phan_phoi on delete cascade,
  loai text not null check (loai in ('san_pham', 'giao_nhan', 'doi_soat', 'khuyen_mai', 'tai_khoan', 'khac')),
  tieu_de text not null check (length(tieu_de) between 1 and 200),
  trang_thai text not null default 'moi' check (trang_thai in ('moi', 'da_phan_cong', 'dang_xu_ly', 'da_dong')),
  phu_trach text,
  tao_boi uuid default auth.uid(),
  tao_luc timestamptz not null default now(),
  cap_nhat timestamptz not null default now()
);
create table npp.tin_nhan_ho_tro (
  id bigint generated always as identity primary key,
  yeu_cau_id uuid not null references npp.yeu_cau_ho_tro on delete cascade,
  nguoi_gui uuid not null default auth.uid(),
  nguoi_gui_email text,
  la_vive boolean not null default false,
  noi_dung text not null check (length(noi_dung) between 1 and 4000),
  tao_luc timestamptz not null default now()
);
create index tin_nhan_ho_tro_yc_idx on npp.tin_nhan_ho_tro (yeu_cau_id, tao_luc);

-- 9. Hộp thư nháp: email hệ thống muốn gửi (chưa gửi thật trong bản nháp)
create table npp.thu_gui (
  id bigint generated always as identity primary key,
  nha_phan_phoi_id uuid references npp.nha_phan_phoi on delete cascade,
  den text[] not null default '{}',
  tieu_de text not null,
  noi_dung text not null,
  loai text not null,
  trang_thai text not null default 'nhap' check (trang_thai in ('nhap', 'da_gui', 'loi')),
  tao_luc timestamptz not null default now()
);

-- 10. Quyền bảng
grant usage on sequence npp.yeu_cau_ho_tro_so to authenticated;
grant select, insert, update, delete on npp.cau_hinh, npp.dieu_khoan, npp.tai_lieu, npp.doi_soat, npp.bieu_mau,
  npp.de_xuat_km, npp.yeu_cau_ho_tro, npp.tin_nhan_ho_tro, npp.thu_gui to authenticated;
grant all on npp.cau_hinh, npp.dieu_khoan, npp.tai_lieu, npp.doi_soat, npp.bieu_mau, npp.de_xuat_km,
  npp.luot_ai, npp.yeu_cau_ho_tro, npp.tin_nhan_ho_tro, npp.thu_gui to service_role;

alter table npp.cau_hinh enable row level security;
alter table npp.dieu_khoan enable row level security;
alter table npp.tai_lieu enable row level security;
alter table npp.doi_soat enable row level security;
alter table npp.bieu_mau enable row level security;
alter table npp.de_xuat_km enable row level security;
alter table npp.luot_ai enable row level security;
alter table npp.yeu_cau_ho_tro enable row level security;
alter table npp.tin_nhan_ho_tro enable row level security;
alter table npp.thu_gui enable row level security;

-- cau_hinh, thu_gui: chỉ quản trị
create policy cau_hinh_quan_tri on npp.cau_hinh for all to authenticated
  using ((select private.npp_la_vive_quan_tri())) with check ((select private.npp_la_vive_quan_tri()));
create policy thu_gui_quan_tri on npp.thu_gui for all to authenticated
  using ((select private.npp_la_vive_quan_tri())) with check ((select private.npp_la_vive_quan_tri()));

-- dieu_khoan: thành viên đọc của NPP mình; chỉ quản trị ghi
create policy dieu_khoan_doc on npp.dieu_khoan for select to authenticated
  using ((select private.npp_la_thanh_vien(nha_phan_phoi_id)) or (select private.npp_la_vive_quan_tri()));
create policy dieu_khoan_them on npp.dieu_khoan for insert to authenticated
  with check ((select private.npp_la_vive_quan_tri()));
create policy dieu_khoan_sua on npp.dieu_khoan for update to authenticated
  using ((select private.npp_la_vive_quan_tri())) with check ((select private.npp_la_vive_quan_tri()));
create policy dieu_khoan_xoa on npp.dieu_khoan for delete to authenticated
  using ((select private.npp_la_vive_quan_tri()));

-- tai_lieu: thành viên đọc NPP mình, tải lên chiều npp_gui; quản trị mọi thứ. Xóa: quản trị hoặc người tải.
create policy tai_lieu_doc on npp.tai_lieu for select to authenticated
  using ((select private.npp_la_thanh_vien(nha_phan_phoi_id)) or (select private.npp_la_vive_quan_tri()));
create policy tai_lieu_them on npp.tai_lieu for insert to authenticated
  with check ((select private.npp_la_vive_quan_tri())
    or ((select private.npp_la_thanh_vien(nha_phan_phoi_id)) and chieu = 'npp_gui'
        and tai_boi = (select auth.uid()) and loai <> 'bang_ke_doanh_thu'));
create policy tai_lieu_xoa on npp.tai_lieu for delete to authenticated
  using ((select private.npp_la_vive_quan_tri())
    or (tai_boi = (select auth.uid()) and (select private.npp_la_thanh_vien(nha_phan_phoi_id))));
create policy tai_lieu_sua on npp.tai_lieu for update to authenticated
  using ((select private.npp_la_vive_quan_tri())) with check ((select private.npp_la_vive_quan_tri()));

-- doi_soat: thành viên đọc; ghi trực tiếp chỉ quản trị; NPP xác nhận/khiếu nại qua hàm
create policy doi_soat_doc on npp.doi_soat for select to authenticated
  using ((select private.npp_la_thanh_vien(nha_phan_phoi_id)) or (select private.npp_la_vive_quan_tri()));
create policy doi_soat_quan_tri on npp.doi_soat for all to authenticated
  using ((select private.npp_la_vive_quan_tri())) with check ((select private.npp_la_vive_quan_tri()));

-- bieu_mau: ai vào được Hub đều đọc mẫu đang hiện; quản trị ghi
create policy bieu_mau_doc on npp.bieu_mau for select to authenticated
  using ((hien_thi and exists (select 1 from npp.thanh_vien t where t.user_id = (select auth.uid())))
    or (select private.npp_la_vive_quan_tri()));
create policy bieu_mau_quan_tri on npp.bieu_mau for all to authenticated
  using ((select private.npp_la_vive_quan_tri())) with check ((select private.npp_la_vive_quan_tri()));

-- de_xuat_km: thành viên đọc/thêm/sửa của NPP mình khi chưa duyệt, không tự duyệt; quản trị mọi thứ
create policy de_xuat_km_doc on npp.de_xuat_km for select to authenticated
  using ((select private.npp_la_thanh_vien(nha_phan_phoi_id)) or (select private.npp_la_vive_quan_tri()));
create policy de_xuat_km_them on npp.de_xuat_km for insert to authenticated
  with check ((select private.npp_la_vive_quan_tri())
    or ((select private.npp_la_thanh_vien(nha_phan_phoi_id)) and trang_thai in ('nhap', 'da_gui')
        and duyet_boi is null and duyet_luc is null and ly_do_tra_lai is null));
create policy de_xuat_km_sua on npp.de_xuat_km for update to authenticated
  using ((select private.npp_la_vive_quan_tri())
    or ((select private.npp_la_thanh_vien(nha_phan_phoi_id)) and trang_thai in ('nhap', 'da_gui', 'tra_lai')))
  with check ((select private.npp_la_vive_quan_tri())
    or ((select private.npp_la_thanh_vien(nha_phan_phoi_id)) and trang_thai in ('nhap', 'da_gui', 'huy')
        and duyet_boi is null and duyet_luc is null));
create policy de_xuat_km_xoa on npp.de_xuat_km for delete to authenticated
  using ((select private.npp_la_vive_quan_tri()));

-- yeu_cau_ho_tro: thành viên đọc/tạo của NPP mình (trạng thái mới, chưa phân công); quản trị cập nhật
create policy yeu_cau_doc on npp.yeu_cau_ho_tro for select to authenticated
  using ((select private.npp_la_thanh_vien(nha_phan_phoi_id)) or (select private.npp_la_vive_quan_tri()));
create policy yeu_cau_them on npp.yeu_cau_ho_tro for insert to authenticated
  with check ((select private.npp_la_vive_quan_tri())
    or ((select private.npp_la_thanh_vien(nha_phan_phoi_id)) and trang_thai = 'moi' and phu_trach is null
        and tao_boi = (select auth.uid())));
create policy yeu_cau_sua on npp.yeu_cau_ho_tro for update to authenticated
  using ((select private.npp_la_vive_quan_tri())) with check ((select private.npp_la_vive_quan_tri()));
create policy yeu_cau_xoa on npp.yeu_cau_ho_tro for delete to authenticated
  using ((select private.npp_la_vive_quan_tri()));

-- tin_nhan_ho_tro: ai xem được yêu cầu thì đọc và gửi; la_vive phải khớp quyền; không sửa/xóa
create or replace function private.npp_xem_yeu_cau(p_yc uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from npp.yeu_cau_ho_tro y where y.id = p_yc
    and ((select private.npp_la_thanh_vien(y.nha_phan_phoi_id)) or (select private.npp_la_vive_quan_tri())));
$$;
revoke execute on function private.npp_xem_yeu_cau(uuid) from public, anon;
grant execute on function private.npp_xem_yeu_cau(uuid) to authenticated;

create policy tin_nhan_doc on npp.tin_nhan_ho_tro for select to authenticated
  using ((select private.npp_xem_yeu_cau(yeu_cau_id)));
create policy tin_nhan_them on npp.tin_nhan_ho_tro for insert to authenticated
  with check ((select private.npp_xem_yeu_cau(yeu_cau_id)) and nguoi_gui = (select auth.uid())
    and la_vive = (select private.npp_la_vive_quan_tri()));

-- luot_ai: không ai đọc/ghi trực tiếp (không policy) — chỉ qua hàm

-- 11. Cập nhật cột cap_nhat
create trigger dieu_khoan_cap_nhat before update on npp.dieu_khoan
  for each row execute function private.npp_dat_cap_nhat();
create trigger de_xuat_km_cap_nhat before update on npp.de_xuat_km
  for each row execute function private.npp_dat_cap_nhat();
create trigger yeu_cau_cap_nhat before update on npp.yeu_cau_ho_tro
  for each row execute function private.npp_dat_cap_nhat();
create trigger bieu_mau_cap_nhat before update on npp.bieu_mau
  for each row execute function private.npp_dat_cap_nhat();

-- 12. Giới hạn lượt AI: 5 lượt đầu trong 5 phút chạy ngay; lượt 6–10 chờ 30s, 1, 2, 4, 8 phút
--     tính từ lượt trước; quá 10 lượt khóa đến khi lượt cũ nhất qua 5 phút.
create or replace function npp.xin_luot_ai(p_loai text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_so integer;
  v_cuoi timestamptz;
  v_cu_nhat timestamptz;
  v_cho integer;
begin
  if v_uid is null then raise exception 'khong_quyen' using errcode = '42501'; end if;
  if p_loai is null or length(p_loai) > 40 then raise exception 'loai_sai' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('npp_luot_ai'), hashtext(v_uid::text));
  select count(*), max(tao_luc), min(tao_luc) into v_so, v_cuoi, v_cu_nhat
  from npp.luot_ai where user_id = v_uid and tao_luc > now() - interval '5 minutes';
  if v_so >= 10 then
    v_cho := ceil(extract(epoch from (v_cu_nhat + interval '5 minutes' - now())))::integer;
    return jsonb_build_object('ok', false, 'cho_giay', greatest(v_cho, 1), 'da_dung', v_so);
  elsif v_so >= 5 then
    v_cho := ceil(extract(epoch from (v_cuoi + make_interval(secs => 30 * power(2, v_so - 5)) - now())))::integer;
    if v_cho > 0 then
      return jsonb_build_object('ok', false, 'cho_giay', v_cho, 'da_dung', v_so);
    end if;
  end if;
  insert into npp.luot_ai (user_id, loai) values (v_uid, p_loai);
  return jsonb_build_object('ok', true, 'cho_giay', 0, 'da_dung', v_so + 1);
end;
$$;
revoke execute on function npp.xin_luot_ai(text) from public, anon;
grant execute on function npp.xin_luot_ai(text) to authenticated;

-- 13. Đối soát: lập (quản trị), VIVE xác nhận (quản trị), NPP xác nhận / khiếu nại (thành viên)
create or replace function npp.lap_doi_soat(p_npp uuid, p_ky date) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ky date := date_trunc('month', p_ky)::date;
  v_den date := (date_trunc('month', p_ky) + interval '1 month')::date;
  v_dk npp.dieu_khoan%rowtype;
  v_ty_le_mac_dinh numeric;
  v_dt numeric := 0; v_dt_cv numeric := 0; v_hh numeric := 0;
  v_pql numeric := 0; v_pk numeric := 0; v_dc numeric := 0;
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
    select pb.san_pham_id, sum(pb.so_luong) sl, sum(pb.doanh_thu) dt
    from private.npp_ban_hang_phan_bo((v_ky::timestamp at time zone 'Asia/Ho_Chi_Minh'),
                                      (v_den::timestamp at time zone 'Asia/Ho_Chi_Minh')) pb
    where pb.nha_phan_phoi_id = p_npp group by pb.san_pham_id
  ), dong as (
    select s.id, s.barcode, s.ten_vi, b.sl, b.dt,
           b.dt / (1 + coalesce(s.thue_gtgt, 0) / 100) as dt_cv,
           coalesce(s.ty_le_hoa_hong, v_dk.ty_le_hoa_hong, v_ty_le_mac_dinh, 0) as ty_le,
           greatest(coalesce(s.gia_ban_le_vat, 0) * b.sl - b.dt, 0) as giam,
           greatest(coalesce(s.gia_ban_le_vat, 0) * b.sl - b.dt, 0) / (1 + coalesce(s.thue_gtgt, 0) / 100) as giam_cv
    from ban b join npp.san_pham_npp s on s.id = b.san_pham_id
  )
  select coalesce(sum(dt), 0), coalesce(sum(dt_cv), 0), coalesce(sum(dt_cv * ty_le / 100), 0),
         coalesce(jsonb_agg(jsonb_build_object('san_pham_id', id, 'barcode', barcode, 'ten', ten_vi,
           'so_luong', sl, 'doanh_thu', round(dt), 'doanh_thu_chua_vat', round(dt_cv), 'ty_le', ty_le,
           'hoa_hong', round(dt_cv * ty_le / 100), 'giam_gia', round(giam)) order by dt desc), '[]'::jsonb),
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

  insert into npp.doi_soat (nha_phan_phoi_id, ky, dieu_khoan_id, doanh_thu, doanh_thu_chua_vat, hoa_hong,
    phi_quan_ly, phi_khac, dieu_chinh_km, thanh_toan, chi_tiet, trang_thai, lap_luc,
    vive_xac_nhan_boi, vive_xac_nhan_luc, npp_xac_nhan_boi, npp_xac_nhan_luc, khieu_nai)
  values (p_npp, v_ky, v_dk.id, round(v_dt), round(v_dt_cv), round(v_hh), round(v_pql), round(v_pk), round(v_dc),
    round(v_dt_cv - v_hh - v_pql - v_pk - v_dc), v_ct, 'nhap', now(), null, null, null, null, null)
  on conflict (nha_phan_phoi_id, ky) do update set dieu_khoan_id = excluded.dieu_khoan_id,
    doanh_thu = excluded.doanh_thu, doanh_thu_chua_vat = excluded.doanh_thu_chua_vat, hoa_hong = excluded.hoa_hong,
    phi_quan_ly = excluded.phi_quan_ly, phi_khac = excluded.phi_khac, dieu_chinh_km = excluded.dieu_chinh_km,
    thanh_toan = excluded.thanh_toan, chi_tiet = excluded.chi_tiet, trang_thai = 'nhap', lap_luc = now(),
    vive_xac_nhan_boi = null, vive_xac_nhan_luc = null, npp_xac_nhan_boi = null, npp_xac_nhan_luc = null
  returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function npp.lap_doi_soat(uuid, date) from public, anon;
grant execute on function npp.lap_doi_soat(uuid, date) to authenticated;

create or replace function npp.doi_soat_chuyen(p_id uuid, p_hanh_dong text, p_ghi_chu text default null) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ds npp.doi_soat%rowtype;
  v_moi text;
begin
  select * into v_ds from npp.doi_soat where id = p_id for update;
  if not found then raise exception 'khong_tim_thay' using errcode = 'P0002'; end if;
  if p_hanh_dong = 'vive_xac_nhan' then
    if not (select private.npp_la_vive_quan_tri()) then raise exception 'khong_quyen' using errcode = '42501'; end if;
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
revoke execute on function npp.doi_soat_chuyen(uuid, text, text) from public, anon;
grant execute on function npp.doi_soat_chuyen(uuid, text, text) to authenticated;

-- 14. Chương trình khuyến mãi đang chạy / sắp chạy liên quan NPP (khớp thương hiệu sản phẩm)
create or replace function npp.chuong_trinh_cua_npp(p_npp uuid)
returns table (id text, ten text, loai text, trang_thai text, bat_dau date, ket_thuc date, thuong_hieu text[])
language plpgsql stable security definer set search_path = '' as $$
begin
  if not ((select private.npp_la_thanh_vien(p_npp)) or (select private.npp_la_vive_quan_tri())) then
    raise exception 'khong_quyen' using errcode = '42501';
  end if;
  return query
  with th_npp as (
    select distinct lower(trim(s.thuong_hieu)) th from npp.san_pham_npp s
    where s.nha_phan_phoi_id = p_npp and s.thuong_hieu is not null
  ), sp_deal as (
    select d.id, x.sp from public.deal d,
      lateral (
        select jsonb_array_elements_text(coalesce(d.du_lieu->'ap_dung_cho', '[]'::jsonb)) sp
        union select e->>'id' from jsonb_array_elements(coalesce(d.du_lieu->'thanh_phan', '[]'::jsonb)) e
        union select jsonb_object_keys(case when jsonb_typeof(d.du_lieu->'gia_uu_dai') = 'object'
                                            then d.du_lieu->'gia_uu_dai' else '{}'::jsonb end)
      ) x
  ), th_deal as (
    select sd.id, array_agg(distinct p.thuong_hieu) ths
    from sp_deal sd join public.san_pham p on p.id = sd.sp
    group by sd.id
  )
  select d.id, d.du_lieu->>'ten', d.du_lieu->>'loai', d.trang_thai, d.bat_dau, d.ket_thuc, t.ths
  from public.deal d join th_deal t on t.id = d.id
  where d.trang_thai in ('DANG_CHAY', 'DA_DUYET')
    and (d.ket_thuc is null or d.ket_thuc >= (now() at time zone 'Asia/Ho_Chi_Minh')::date)
    and exists (select 1 from unnest(t.ths) u where lower(trim(u)) in (select th from th_npp))
  order by d.bat_dau nulls last, d.id;
end;
$$;
revoke execute on function npp.chuong_trinh_cua_npp(uuid) from public, anon;
grant execute on function npp.chuong_trinh_cua_npp(uuid) to authenticated;
