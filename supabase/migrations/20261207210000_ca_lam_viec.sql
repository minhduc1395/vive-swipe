-- WEB-023 J0 · App "Ca làm việc" trong /nhan-vien (HR-006, QD-BOD-100, QD-BOD-101; 07/12/2026)
-- Đặc tả: project doc claude/HR-006-dac-ta-app-ca.md mục 2, 4. Gói module: docs/modules/ca.md.
-- Chỉ THÊM bảng, hàm, trigger, bucket. Không đổi bảng cũ.
-- Luật chính:
--   * Tiền là số nguyên đồng (bigint).
--   * Sửa trong 15 phút kể từ lúc xác nhận (giờ server). Quá 15 phút thì trigger từ chối
--     (lỗi 'CA_QUA_15_PHUT'); app tạo dòng mới có thay_cho trỏ dòng cũ. Áp cho mọi vai trò,
--     kể cả service role mà server đang dùng.
--   * Mọi thêm/sửa/xóa ở bảng ca_* ghi vào ca_nhat_ky. ca_nhat_ky không sửa, không xóa được.
--   * RLS: nhân viên đọc danh mục + dữ liệu 7 ngày; quản trị đọc hết; staff chỉ ghi dòng của mình.

-- ===== Danh mục (quản trị sửa) =====
create table public.ca_muc_checklist (
  id bigint generated always as identity primary key,
  loai_phieu text not null check (loai_phieu in ('mo_ca', 'giao_ca', 'ket_ca')),
  noi_dung text not null check (length(trim(noi_dung)) > 0),
  kieu text not null default 'tich' check (kieu in ('tich', 'so', 'anh', 'ghi_chu')),
  bat_buoc boolean not null default true,
  thu_tu integer not null default 0,
  dang_dung boolean not null default true,
  tao_luc timestamptz not null default now()
);
create index ca_muc_checklist_loai on public.ca_muc_checklist (loai_phieu, thu_tu);

create table public.ca_vat_tu (
  id bigint generated always as identity primary key,
  ten text not null unique,
  don_vi text,
  dang_dung boolean not null default true,
  thu_tu integer not null default 0
);

create table public.ca_cau_hinh_san_pham (
  san_pham_id text primary key references public.san_pham (id) on delete cascade,
  nhom_chu_luc boolean not null default false,
  so_chuan_ke integer check (so_chuan_ke is null or so_chuan_ke >= 0),
  ghi_chu text,
  cap_nhat_luc timestamptz not null default now()
);

create table public.ca_ngay (
  ngay date primary key,
  ghi_chu_dau_ca text,
  cap_nhat_boi uuid references public.nhan_vien (id),
  cap_nhat_luc timestamptz not null default now()
);
create index ca_ngay_cap_nhat_boi on public.ca_ngay (cap_nhat_boi);

-- ===== Phiếu mở ca / giao ca / kết ca =====
create table public.ca_phieu (
  id uuid primary key default gen_random_uuid(),
  ngay date not null default public.hom_nay_vn(),
  loai text not null check (loai in ('mo_ca', 'giao_ca', 'ket_ca')),
  trang_thai text not null default 'nhap' check (trang_thai in ('nhap', 'cho_nhan', 'xong', 'bao_lech')),
  nguoi_lap uuid not null references public.nhan_vien (id),
  nguoi_nhan uuid references public.nhan_vien (id),
  bat_dau_luc timestamptz not null default now(),
  hoan_tat_luc timestamptz,
  nhan_luc timestamptz,
  checklist jsonb not null default '{}'::jsonb,
  vat_tu jsonb not null default '{}'::jsonb,
  ghi_chu text,
  ly_do_lech text,
  anh text[] not null default '{}',
  thay_cho uuid references public.ca_phieu (id),
  tao_luc timestamptz not null default now(),
  -- Giao ca mới có người nhận; mở ca, kết ca không có bước nhận
  check (loai = 'giao_ca' or trang_thai in ('nhap', 'xong')),
  check (trang_thai = 'nhap' or hoan_tat_luc is not null),
  check (trang_thai <> 'bao_lech' or length(trim(coalesce(ly_do_lech, ''))) > 0),
  check (trang_thai not in ('xong', 'bao_lech') or loai <> 'giao_ca' or (nguoi_nhan is not null and nhan_luc is not null))
);
create index ca_phieu_ngay on public.ca_phieu (ngay, loai);
create index ca_phieu_nguoi_lap on public.ca_phieu (nguoi_lap);
create index ca_phieu_nguoi_nhan on public.ca_phieu (nguoi_nhan);
create index ca_phieu_thay_cho on public.ca_phieu (thay_cho);

-- Tiền theo POS + đếm két của 1 phiếu giao ca / kết ca (mở ca chỉ dùng quy_dau)
create table public.ca_tien (
  phieu_id uuid primary key references public.ca_phieu (id),
  tien_mat_pos bigint not null default 0 check (tien_mat_pos >= 0),
  the_pos bigint not null default 0 check (the_pos >= 0),
  chuyen_khoan_pos bigint not null default 0 check (chuyen_khoan_pos >= 0),
  vi_khac_pos bigint not null default 0 check (vi_khac_pos >= 0),
  hoan_tien_pos bigint not null default 0 check (hoan_tien_pos >= 0),
  hoan_tien_mat bigint not null default 0 check (hoan_tien_mat >= 0),
  so_hoa_don integer check (so_hoa_don is null or so_hoa_don >= 0),
  bill_tu text,
  bill_den text,
  bill_huy integer not null default 0 check (bill_huy >= 0),
  ly_do_bill_huy text,
  quy_dau bigint not null default 0 check (quy_dau >= 0),
  menh_gia jsonb not null default '{}'::jsonb,           -- {"500000": 2, "200000": 1, ..., "khac": 3000}
  tien_mat_thuc bigint check (tien_mat_thuc is null or tien_mat_thuc >= 0),
  chenh_lech bigint generated always as (tien_mat_thuc - (quy_dau + tien_mat_pos - hoan_tien_mat)) stored,
  ly_do_chenh_lech text,
  tien_nop bigint not null default 0 check (tien_nop >= 0),
  quy_ban_giao bigint check (quy_ban_giao is null or quy_ban_giao >= 0),
  cap_nhat_luc timestamptz not null default now(),
  check (bill_huy = 0 or length(trim(coalesce(ly_do_bill_huy, ''))) > 0)
);

-- ===== Đếm hàng, xuất nhập kho, hàng lỗi (1 dòng mỗi lần xác nhận 1 mã) =====
create table public.ca_dem_hang (
  id bigint generated always as identity primary key,
  ngay date not null default public.hom_nay_vn(),
  phieu_id uuid references public.ca_phieu (id),
  che_do text not null check (che_do in ('ke', 'kho', 'kiem_ke')),
  san_pham_id text not null references public.san_pham (id),
  so_luong integer not null check (so_luong >= 0),
  nguoi uuid not null references public.nhan_vien (id),
  luc timestamptz not null default now(),
  sua_luc timestamptz,
  thay_cho bigint references public.ca_dem_hang (id)
);
create index ca_dem_hang_ngay on public.ca_dem_hang (ngay, che_do);
create index ca_dem_hang_san_pham on public.ca_dem_hang (san_pham_id, luc desc);
create index ca_dem_hang_phieu on public.ca_dem_hang (phieu_id);
create index ca_dem_hang_nguoi on public.ca_dem_hang (nguoi);
create index ca_dem_hang_thay_cho on public.ca_dem_hang (thay_cho);

create table public.ca_xuat_nhap_kho (
  id bigint generated always as identity primary key,
  ngay date not null default public.hom_nay_vn(),
  chieu text not null check (chieu in ('ra_ke', 'nhap_kho', 'tra_nhan')),
  san_pham_id text not null references public.san_pham (id),
  so_luong integer not null check (so_luong > 0),
  ghi_chu text,
  nguoi uuid not null references public.nhan_vien (id),
  luc timestamptz not null default now(),
  sua_luc timestamptz,
  thay_cho bigint references public.ca_xuat_nhap_kho (id)
);
create index ca_xuat_nhap_kho_ngay on public.ca_xuat_nhap_kho (ngay, chieu);
create index ca_xuat_nhap_kho_san_pham on public.ca_xuat_nhap_kho (san_pham_id, luc desc);
create index ca_xuat_nhap_kho_nguoi on public.ca_xuat_nhap_kho (nguoi);
create index ca_xuat_nhap_kho_thay_cho on public.ca_xuat_nhap_kho (thay_cho);

create table public.ca_hang_loi (
  id bigint generated always as identity primary key,
  ngay date not null default public.hom_nay_vn(),
  san_pham_id text not null references public.san_pham (id),
  so_luong integer not null check (so_luong > 0),
  loai text not null check (loai in ('hong_tai_quay', 'loi_nsx', 'khach_tra', 'tester')),
  anh_path text,
  so_hoa_don text,
  ghi_chu text,
  nguoi uuid not null references public.nhan_vien (id),
  luc timestamptz not null default now(),
  sua_luc timestamptz,
  thay_cho bigint references public.ca_hang_loi (id),
  check (loai not in ('hong_tai_quay', 'loi_nsx') or anh_path is not null)
);
create index ca_hang_loi_ngay on public.ca_hang_loi (ngay);
create index ca_hang_loi_san_pham on public.ca_hang_loi (san_pham_id);
create index ca_hang_loi_nguoi on public.ca_hang_loi (nguoi);
create index ca_hang_loi_thay_cho on public.ca_hang_loi (thay_cho);

-- Tồn KiotViet tải lên (mỗi lần tải 1 lô)
create table public.ca_ton_pos (
  id bigint generated always as identity primary key,
  lo uuid not null,
  ngay date not null default public.hom_nay_vn(),
  san_pham_id text references public.san_pham (id),   -- null khi mã KiotViet chưa khớp sản phẩm
  ma_hang text not null,
  ton integer not null,
  nguoi uuid not null references public.nhan_vien (id),
  luc timestamptz not null default now()
);
create index ca_ton_pos_lo on public.ca_ton_pos (lo);
create index ca_ton_pos_ngay on public.ca_ton_pos (ngay);
create index ca_ton_pos_san_pham on public.ca_ton_pos (san_pham_id);
create index ca_ton_pos_nguoi on public.ca_ton_pos (nguoi);

-- ===== Nhật ký (ai, lúc nào, cũ, mới) =====
create table public.ca_nhat_ky (
  id bigint generated always as identity primary key,
  bang text not null,
  ban_ghi_id text,
  hanh_dong text not null check (hanh_dong in ('INSERT', 'UPDATE', 'DELETE')),
  nguoi uuid,
  luc timestamptz not null default now(),
  cu jsonb,
  moi jsonb
);
create index ca_nhat_ky_bang on public.ca_nhat_ky (bang, ban_ghi_id);
create index ca_nhat_ky_luc on public.ca_nhat_ky (luc desc);

-- ===== Hàm, trigger =====
create schema if not exists private;

-- Ghi nhật ký. Server dùng service role (auth.uid() null) nên lấy người từ chính dòng dữ liệu.
create or replace function private.ca_ghi_nhat_ky() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_cu jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_moi jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_dong jsonb := coalesce(v_moi, v_cu);
  v_nguoi uuid;
begin
  v_nguoi := coalesce(
    (select auth.uid()),
    case when tg_table_name = 'ca_phieu' and tg_op = 'UPDATE'
          and (v_moi ->> 'nhan_luc') is distinct from (v_cu ->> 'nhan_luc')
         then (v_moi ->> 'nguoi_nhan')::uuid end,
    (v_dong ->> 'nguoi')::uuid,
    (v_dong ->> 'nguoi_lap')::uuid,
    (v_dong ->> 'cap_nhat_boi')::uuid
  );
  if v_nguoi is null and tg_table_name = 'ca_tien' then
    select p.nguoi_lap into v_nguoi from public.ca_phieu p where p.id = (v_dong ->> 'phieu_id')::uuid;
  end if;
  insert into public.ca_nhat_ky (bang, ban_ghi_id, hanh_dong, nguoi, cu, moi)
  values (
    tg_table_name,
    coalesce(v_dong ->> 'id', v_dong ->> 'phieu_id', v_dong ->> 'san_pham_id', v_dong ->> 'ngay'),
    tg_op, v_nguoi, v_cu, v_moi
  );
  return null;
end;
$$;

-- Dòng nhập (đếm, xuất nhập, hàng lỗi): chỉ sửa trong 15 phút, không đổi người/giờ/thay_cho.
create or replace function private.ca_khoa_dong_15_phut() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.luc < now() - interval '15 minutes' then
    raise exception 'CA_QUA_15_PHUT: dòng % đã quá 15 phút, hãy nhập lần mới (thay_cho)', old.id
      using errcode = 'P0001';
  end if;
  if new.nguoi is distinct from old.nguoi or new.luc is distinct from old.luc
     or new.thay_cho is distinct from old.thay_cho or new.ngay is distinct from old.ngay then
    raise exception 'CA_KHONG_DOI_DUOC: không đổi người, giờ, ngày, thay_cho' using errcode = 'P0001';
  end if;
  new.sua_luc := now();
  return new;
end;
$$;

-- Mốc khóa của 1 phiếu: null = còn sửa tự do (nháp)
create or replace function private.ca_moc_khoa_phieu(p public.ca_phieu) returns timestamptz
language sql immutable set search_path = '' as $$
  select case
    when p.trang_thai in ('xong', 'bao_lech') then coalesce(p.nhan_luc, p.hoan_tat_luc)
    when p.trang_thai = 'cho_nhan' then p.hoan_tat_luc
    else null
  end;
$$;

-- Phiếu: quá 15 phút sau khi hoàn tất (hoặc sau khi nhận) thì khóa.
-- Ngoại lệ: phiếu giao ca đang chờ nhận được chuyển sang xong / bao_lech (nhận ca) bất kỳ lúc nào.
create or replace function private.ca_khoa_phieu() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_moc timestamptz := private.ca_moc_khoa_phieu(old);
  v_bo text[] := array['trang_thai', 'nguoi_nhan', 'nhan_luc', 'ly_do_lech'];
begin
  if new.nguoi_lap is distinct from old.nguoi_lap or new.ngay is distinct from old.ngay
     or new.loai is distinct from old.loai or new.tao_luc is distinct from old.tao_luc then
    raise exception 'CA_KHONG_DOI_DUOC: không đổi người lập, ngày, loại phiếu' using errcode = 'P0001';
  end if;
  if old.trang_thai = 'cho_nhan' and new.trang_thai in ('xong', 'bao_lech')
     and (to_jsonb(new) - v_bo) = (to_jsonb(old) - v_bo) then
    return new;  -- nhận ca / báo lệch
  end if;
  if v_moc is not null and v_moc < now() - interval '15 minutes' then
    raise exception 'CA_QUA_15_PHUT: phiếu % đã khóa, hãy lập phiếu mới (thay_cho)', old.id
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Tiền của phiếu: khóa theo phiếu.
create or replace function private.ca_khoa_tien() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_phieu public.ca_phieu;
  v_moc timestamptz;
begin
  select * into v_phieu from public.ca_phieu where id = new.phieu_id;
  v_moc := private.ca_moc_khoa_phieu(v_phieu);
  if v_moc is not null and v_moc < now() - interval '15 minutes' then
    raise exception 'CA_QUA_15_PHUT: tiền của phiếu % đã khóa', new.phieu_id using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' and new.phieu_id is distinct from old.phieu_id then
    raise exception 'CA_KHONG_DOI_DUOC: không đổi phiếu' using errcode = 'P0001';
  end if;
  new.cap_nhat_luc := now();
  return new;
end;
$$;

-- Nhật ký: không sửa, không xóa (kể cả service role).
create or replace function private.ca_chan_sua_nhat_ky() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'CA_NHAT_KY_CHI_DOC' using errcode = 'P0001';
end;
$$;

revoke execute on function private.ca_ghi_nhat_ky() from public;
revoke execute on function private.ca_khoa_dong_15_phut() from public;
revoke execute on function private.ca_moc_khoa_phieu(public.ca_phieu) from public;
revoke execute on function private.ca_khoa_phieu() from public;
revoke execute on function private.ca_khoa_tien() from public;
revoke execute on function private.ca_chan_sua_nhat_ky() from public;
grant execute on function private.ca_moc_khoa_phieu(public.ca_phieu) to authenticated, service_role;

create trigger ca_dem_hang_khoa before update on public.ca_dem_hang
  for each row execute function private.ca_khoa_dong_15_phut();
create trigger ca_xuat_nhap_kho_khoa before update on public.ca_xuat_nhap_kho
  for each row execute function private.ca_khoa_dong_15_phut();
create trigger ca_hang_loi_khoa before update on public.ca_hang_loi
  for each row execute function private.ca_khoa_dong_15_phut();
create trigger ca_phieu_khoa before update on public.ca_phieu
  for each row execute function private.ca_khoa_phieu();
create trigger ca_tien_khoa before insert or update on public.ca_tien
  for each row execute function private.ca_khoa_tien();
create trigger ca_nhat_ky_chi_doc before update or delete on public.ca_nhat_ky
  for each row execute function private.ca_chan_sua_nhat_ky();

create trigger ca_muc_checklist_nhat_ky after insert or update or delete on public.ca_muc_checklist
  for each row execute function private.ca_ghi_nhat_ky();
create trigger ca_vat_tu_nhat_ky after insert or update or delete on public.ca_vat_tu
  for each row execute function private.ca_ghi_nhat_ky();
create trigger ca_cau_hinh_san_pham_nhat_ky after insert or update or delete on public.ca_cau_hinh_san_pham
  for each row execute function private.ca_ghi_nhat_ky();
create trigger ca_ngay_nhat_ky after insert or update or delete on public.ca_ngay
  for each row execute function private.ca_ghi_nhat_ky();
create trigger ca_phieu_nhat_ky after insert or update or delete on public.ca_phieu
  for each row execute function private.ca_ghi_nhat_ky();
create trigger ca_tien_nhat_ky after insert or update or delete on public.ca_tien
  for each row execute function private.ca_ghi_nhat_ky();
create trigger ca_dem_hang_nhat_ky after insert or update or delete on public.ca_dem_hang
  for each row execute function private.ca_ghi_nhat_ky();
create trigger ca_xuat_nhap_kho_nhat_ky after insert or update or delete on public.ca_xuat_nhap_kho
  for each row execute function private.ca_ghi_nhat_ky();
create trigger ca_hang_loi_nhat_ky after insert or update or delete on public.ca_hang_loi
  for each row execute function private.ca_ghi_nhat_ky();
create trigger ca_ton_pos_nhat_ky after insert or update or delete on public.ca_ton_pos
  for each row execute function private.ca_ghi_nhat_ky();

-- ===== RLS =====
alter table public.ca_muc_checklist enable row level security;
alter table public.ca_vat_tu enable row level security;
alter table public.ca_cau_hinh_san_pham enable row level security;
alter table public.ca_ngay enable row level security;
alter table public.ca_phieu enable row level security;
alter table public.ca_tien enable row level security;
alter table public.ca_dem_hang enable row level security;
alter table public.ca_xuat_nhap_kho enable row level security;
alter table public.ca_hang_loi enable row level security;
alter table public.ca_ton_pos enable row level security;
alter table public.ca_nhat_ky enable row level security;

-- Danh mục: nhân viên đọc, quản trị ghi
create policy ca_muc_checklist_doc on public.ca_muc_checklist for select to authenticated using ((select private.la_nhan_vien()));
create policy ca_muc_checklist_them on public.ca_muc_checklist for insert to authenticated with check ((select private.la_quan_tri()));
create policy ca_muc_checklist_sua on public.ca_muc_checklist for update to authenticated using ((select private.la_quan_tri())) with check ((select private.la_quan_tri()));
create policy ca_muc_checklist_xoa on public.ca_muc_checklist for delete to authenticated using ((select private.la_quan_tri()));

create policy ca_vat_tu_doc on public.ca_vat_tu for select to authenticated using ((select private.la_nhan_vien()));
create policy ca_vat_tu_them on public.ca_vat_tu for insert to authenticated with check ((select private.la_quan_tri()));
create policy ca_vat_tu_sua on public.ca_vat_tu for update to authenticated using ((select private.la_quan_tri())) with check ((select private.la_quan_tri()));
create policy ca_vat_tu_xoa on public.ca_vat_tu for delete to authenticated using ((select private.la_quan_tri()));

create policy ca_cau_hinh_san_pham_doc on public.ca_cau_hinh_san_pham for select to authenticated using ((select private.la_nhan_vien()));
create policy ca_cau_hinh_san_pham_them on public.ca_cau_hinh_san_pham for insert to authenticated with check ((select private.la_quan_tri()));
create policy ca_cau_hinh_san_pham_sua on public.ca_cau_hinh_san_pham for update to authenticated using ((select private.la_quan_tri())) with check ((select private.la_quan_tri()));
create policy ca_cau_hinh_san_pham_xoa on public.ca_cau_hinh_san_pham for delete to authenticated using ((select private.la_quan_tri()));

create policy ca_ngay_doc on public.ca_ngay for select to authenticated using ((select private.la_nhan_vien()));
create policy ca_ngay_them on public.ca_ngay for insert to authenticated with check ((select private.la_quan_tri()));
create policy ca_ngay_sua on public.ca_ngay for update to authenticated using ((select private.la_quan_tri())) with check ((select private.la_quan_tri()));
create policy ca_ngay_xoa on public.ca_ngay for delete to authenticated using ((select private.la_quan_tri()));

-- Phiếu: nhân viên đọc 7 ngày, quản trị đọc hết; staff lập phiếu của mình; người nhận được nhận ca
create policy ca_phieu_doc on public.ca_phieu for select to authenticated
  using ((select private.la_quan_tri()) or ((select private.la_nhan_vien()) and ngay >= public.hom_nay_vn() - 7));
create policy ca_phieu_them on public.ca_phieu for insert to authenticated
  with check ((select private.la_nhan_vien()) and nguoi_lap = (select auth.uid()));
create policy ca_phieu_sua on public.ca_phieu for update to authenticated
  using ((select private.la_nhan_vien()) and (nguoi_lap = (select auth.uid()) or trang_thai = 'cho_nhan'))
  with check (nguoi_lap = (select auth.uid()) or nguoi_nhan = (select auth.uid()));
create policy ca_phieu_xoa on public.ca_phieu for delete to authenticated using ((select private.la_quan_tri()));

create policy ca_tien_doc on public.ca_tien for select to authenticated
  using (exists (select 1 from public.ca_phieu p where p.id = phieu_id));  -- theo RLS của ca_phieu
create policy ca_tien_them on public.ca_tien for insert to authenticated
  with check (exists (select 1 from public.ca_phieu p where p.id = phieu_id and p.nguoi_lap = (select auth.uid())));
create policy ca_tien_sua on public.ca_tien for update to authenticated
  using (exists (select 1 from public.ca_phieu p where p.id = phieu_id and p.nguoi_lap = (select auth.uid())))
  with check (exists (select 1 from public.ca_phieu p where p.id = phieu_id and p.nguoi_lap = (select auth.uid())));
create policy ca_tien_xoa on public.ca_tien for delete to authenticated using ((select private.la_quan_tri()));

-- Đếm hàng, xuất nhập kho, hàng lỗi: cùng một kiểu
create policy ca_dem_hang_doc on public.ca_dem_hang for select to authenticated
  using ((select private.la_quan_tri()) or ((select private.la_nhan_vien()) and ngay >= public.hom_nay_vn() - 7));
create policy ca_dem_hang_them on public.ca_dem_hang for insert to authenticated
  with check ((select private.la_nhan_vien()) and nguoi = (select auth.uid()));
create policy ca_dem_hang_sua on public.ca_dem_hang for update to authenticated
  using (nguoi = (select auth.uid())) with check (nguoi = (select auth.uid()));
create policy ca_dem_hang_xoa on public.ca_dem_hang for delete to authenticated using ((select private.la_quan_tri()));

create policy ca_xuat_nhap_kho_doc on public.ca_xuat_nhap_kho for select to authenticated
  using ((select private.la_quan_tri()) or ((select private.la_nhan_vien()) and ngay >= public.hom_nay_vn() - 7));
create policy ca_xuat_nhap_kho_them on public.ca_xuat_nhap_kho for insert to authenticated
  with check ((select private.la_nhan_vien()) and nguoi = (select auth.uid()));
create policy ca_xuat_nhap_kho_sua on public.ca_xuat_nhap_kho for update to authenticated
  using (nguoi = (select auth.uid())) with check (nguoi = (select auth.uid()));
create policy ca_xuat_nhap_kho_xoa on public.ca_xuat_nhap_kho for delete to authenticated using ((select private.la_quan_tri()));

create policy ca_hang_loi_doc on public.ca_hang_loi for select to authenticated
  using ((select private.la_quan_tri()) or ((select private.la_nhan_vien()) and ngay >= public.hom_nay_vn() - 7));
create policy ca_hang_loi_them on public.ca_hang_loi for insert to authenticated
  with check ((select private.la_nhan_vien()) and nguoi = (select auth.uid()));
create policy ca_hang_loi_sua on public.ca_hang_loi for update to authenticated
  using (nguoi = (select auth.uid())) with check (nguoi = (select auth.uid()));
create policy ca_hang_loi_xoa on public.ca_hang_loi for delete to authenticated using ((select private.la_quan_tri()));

-- Tồn POS: chỉ quản trị (staff không thấy bảng đối chiếu)
create policy ca_ton_pos_doc on public.ca_ton_pos for select to authenticated using ((select private.la_quan_tri()));
create policy ca_ton_pos_them on public.ca_ton_pos for insert to authenticated
  with check ((select private.la_quan_tri()) and nguoi = (select auth.uid()));

-- Nhật ký: chỉ quản trị đọc; ghi qua trigger
create policy ca_nhat_ky_doc on public.ca_nhat_ky for select to authenticated using ((select private.la_quan_tri()));

-- ===== Ảnh (bucket riêng tư; server tải lên và cấp URL ký hạn bằng service role) =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ca-anh', 'ca-anh', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- ===== Seed bản nháp (Claude Doc HR-006 mục 5; OPI-008 chốt nội dung 08/12, quản trị sửa trên app) =====
-- Mục nhập số (vật tư, đếm kệ, quỹ, tiền, đếm kho, hàng lỗi) là khối riêng của phiếu, không nằm trong checklist.
insert into public.ca_muc_checklist (loai_phieu, noi_dung, kieu, bat_buoc, thu_tu)
select v.loai_phieu, v.noi_dung, v.kieu, v.bat_buoc, v.thu_tu
from (values
  ('mo_ca', 'Nhận quầy từ bảo vệ: tủ, kệ còn khóa, bạt còn che như lúc về', 'tich', true, 10),
  ('mo_ca', 'Bật đèn LED, nhạc', 'tich', true, 20),
  ('mo_ca', 'POS, máy in bill (in thử), máy cà thẻ, QR chuyển khoản, máy tính bảng /nhan-vien', 'tich', true, 30),
  ('mo_ca', 'Lau chỗ ca trước sót: kệ, gương, bàn', 'tich', true, 40),
  ('mo_ca', 'Tester: sát khuẩn cồn, đúng vị trí, còn hạn, có nhãn, nhãn nào cũng có', 'tich', true, 50),
  ('mo_ca', 'Kệ từng nhãn đúng sơ đồ; tag giá khớp POS', 'tich', true, 60),
  ('mo_ca', 'Dựng standee, POSM đúng chỗ', 'tich', true, 70),
  ('mo_ca', 'Đọc ghi chú đầu ca: KM đang chạy, việc giao hôm nay', 'tich', true, 80),
  ('mo_ca', 'Chụp 1 ảnh quầy', 'anh', true, 90),
  ('mo_ca', '10:00 mở cửa', 'tich', true, 100),
  ('giao_ca', 'Kệ đã bù đủ, tester đúng chỗ, không rác, không thùng trong tầm mắt khách', 'tich', true, 10),
  ('giao_ca', 'Hàng sắp hết, sự cố, việc dở', 'ghi_chu', false, 20),
  ('ket_ca', 'Lau quầy, bàn, gương', 'tich', true, 10),
  ('ket_ca', 'Thu tester, lau sạch, cất tủ', 'tich', true, 20),
  ('ket_ca', 'Hàng lỗi, hỏng trong ngày để khu cách ly', 'tich', true, 30),
  ('ket_ca', 'Khóa két', 'tich', true, 40),
  ('ket_ca', 'Dọn rác, đổ đúng nơi tòa nhà', 'tich', true, 50),
  ('ket_ca', 'Che kệ, khóa tủ, tắt đèn, nhạc, thiết bị', 'tich', true, 60),
  ('ket_ca', 'Ghi chú cho ca sáng mai', 'ghi_chu', false, 70),
  ('ket_ca', 'Bàn giao bảo vệ', 'tich', true, 80)
) as v (loai_phieu, noi_dung, kieu, bat_buoc, thu_tu)
where not exists (select 1 from public.ca_muc_checklist);

insert into public.ca_vat_tu (ten, don_vi, thu_tu)
select v.ten, v.don_vi, v.thu_tu
from (values
  ('Bông tăm', 'hộp', 10), ('Găng tay', 'hộp', 20), ('Khăn lau', 'cái', 30), ('Cồn', 'chai', 40),
  ('Túi VIVE', 'cái', 50), ('Giỏ', 'cái', 60), ('Sample', 'gói', 70), ('Giấy in bill', 'cuộn', 80)
) as v (ten, don_vi, thu_tu)
where not exists (select 1 from public.ca_vat_tu);
