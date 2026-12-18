-- VIVE Distribution Hub, giai đoạn 0 (BOD 18/12, docs/10-distribution-hub.md).
-- Schema riêng `npp` cho app Hub (repo vive-distribution-hub). Web khách không đọc schema này.
-- Chỉ thêm mới, không đụng bảng public.*. anon không có quyền gì trên npp.
-- Việc tay của chủ project sau khi áp: Supabase → Project Settings → Data API → Exposed schemas: thêm `npp`.

create schema if not exists npp;
revoke all on schema npp from public, anon;
grant usage on schema npp to authenticated, service_role;

-- 1. Nhà phân phối
create table npp.nha_phan_phoi (
  id uuid primary key default gen_random_uuid(),
  ma text unique not null check (ma ~ '^[A-Z0-9-]{2,20}$'),   -- mã ngắn, ví dụ NPP-HCM01
  ten text not null check (char_length(ten) between 1 and 200),
  ma_so_thue text,
  khu_vuc text,
  lien_he jsonb not null default '{}',                           -- {ten, sdt, email}
  trang_thai text not null default 'thu_nghiem' check (trang_thai in ('thu_nghiem','hoat_dong','tam_dung','ngung')),
  tao_luc timestamptz not null default now(),
  cap_nhat timestamptz not null default now()
);

-- 2. Điểm bán của nhà phân phối
create table npp.diem_ban (
  id uuid primary key default gen_random_uuid(),
  nha_phan_phoi_id uuid not null references npp.nha_phan_phoi on delete cascade,
  ma_diem text unique not null check (ma_diem ~ '^[a-z0-9-]{3,32}$'),  -- dùng trong URL QR /d/<ma_diem>/...
  ten text not null check (char_length(ten) between 1 and 200),
  dia_chi text,
  loai text not null default 'cua_hang' check (loai in ('cua_hang','spa','nha_thuoc','sieu_thi','online','khac')),
  trang_thai text not null default 'hoat_dong' check (trang_thai in ('hoat_dong','tam_dung','ngung')),
  tao_luc timestamptz not null default now(),
  cap_nhat timestamptz not null default now()
);
create index diem_ban_npp_idx on npp.diem_ban (nha_phan_phoi_id);

-- 3. Thành viên: ai thuộc nhà phân phối nào, vai trò gì.
-- vive_quan_tri: người VIVE quản lý cả mạng lưới (không gắn NPP). Quản trị web VIVE (public.nhan_vien quan_tri) cũng được coi là vive_quan_tri.
create table npp.thanh_vien (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  nha_phan_phoi_id uuid references npp.nha_phan_phoi on delete cascade,
  vai_tro text not null check (vai_tro in ('chu_npp','nhan_vien_npp','vive_quan_tri')),
  ten text,
  tao_luc timestamptz not null default now(),
  constraint thanh_vien_gan_npp check ((vai_tro = 'vive_quan_tri') = (nha_phan_phoi_id is null)),
  constraint thanh_vien_duy_nhat unique nulls not distinct (user_id, nha_phan_phoi_id)
);
create index thanh_vien_user_idx on npp.thanh_vien (user_id);
create index thanh_vien_npp_idx on npp.thanh_vien (nha_phan_phoi_id);

-- 4. Hàng đợi sự kiện ra cho agent (n8n...). Chỉ server (service role) và quản trị VIVE đọc.
create table npp.su_kien_ra (
  id bigint generated always as identity primary key,
  loai text not null check (loai ~ '^[a-z_]+\.[a-z_]+$'),       -- ví dụ sku.gan_npp, ton.thap
  nha_phan_phoi_id uuid references npp.nha_phan_phoi on delete set null,
  du_lieu jsonb not null default '{}',
  trang_thai text not null default 'cho' check (trang_thai in ('cho','dang_gui','xong','loi')),
  so_lan_thu integer not null default 0,
  loi text,
  tao_luc timestamptz not null default now(),
  xu_ly_luc timestamptz
);
create index su_kien_ra_cho_idx on npp.su_kien_ra (tao_luc) where trang_thai in ('cho','loi');

-- 5. Sản phẩm dùng chung với web VIVE: chỉ cột công khai, đọc theo quyền người gọi.
create view npp.san_pham with (security_invoker = true) as
  select id, barcode, thuong_hieu, ten_goc, ten_hien_thi, ten_en, quy_cach,
         gia_goc, gia_ban, danh_muc, van_de, thanh_phan, loai_da,
         mo_ta, mo_ta_en, con_hang, hien_thi, anh
  from public.san_pham;

-- Hàm kiểm quyền (security definer để tránh RLS gọi vòng)
create or replace function private.npp_la_vive_quan_tri() returns boolean
language sql stable security definer set search_path = '' as $$
  select (select private.la_quan_tri())
      or exists (select 1 from npp.thanh_vien
                 where user_id = (select auth.uid()) and vai_tro = 'vive_quan_tri');
$$;

create or replace function private.npp_cua_toi() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select nha_phan_phoi_id from npp.thanh_vien
  where user_id = (select auth.uid()) and nha_phan_phoi_id is not null;
$$;

create or replace function private.npp_la_chu(p_npp uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from npp.thanh_vien
                 where user_id = (select auth.uid()) and nha_phan_phoi_id = p_npp and vai_tro = 'chu_npp');
$$;

revoke execute on function private.npp_la_vive_quan_tri() from public, anon;
revoke execute on function private.npp_cua_toi() from public, anon;
revoke execute on function private.npp_la_chu(uuid) from public, anon;
grant execute on function private.npp_la_vive_quan_tri() to authenticated;
grant execute on function private.npp_cua_toi() to authenticated;
grant execute on function private.npp_la_chu(uuid) to authenticated;

-- Tự cập nhật cột cap_nhat
create or replace function private.npp_dat_cap_nhat() returns trigger
language plpgsql set search_path = '' as $$
begin new.cap_nhat := now(); return new; end;
$$;
create trigger nha_phan_phoi_cap_nhat before update on npp.nha_phan_phoi for each row execute function private.npp_dat_cap_nhat();
create trigger diem_ban_cap_nhat before update on npp.diem_ban for each row execute function private.npp_dat_cap_nhat();

-- Quyền bảng (RLS quyết định từng dòng)
grant select, insert, update, delete on npp.nha_phan_phoi, npp.diem_ban, npp.thanh_vien to authenticated;
grant select on npp.su_kien_ra to authenticated;
grant select on npp.san_pham to authenticated;
grant all on all tables in schema npp to service_role;

alter table npp.nha_phan_phoi enable row level security;
alter table npp.diem_ban enable row level security;
alter table npp.thanh_vien enable row level security;
alter table npp.su_kien_ra enable row level security;

-- nha_phan_phoi: thành viên đọc NPP của mình; chỉ quản trị VIVE tạo, sửa, xóa
create policy npp_doc on npp.nha_phan_phoi for select to authenticated
  using (id in (select private.npp_cua_toi()) or (select private.npp_la_vive_quan_tri()));
create policy npp_them on npp.nha_phan_phoi for insert to authenticated
  with check ((select private.npp_la_vive_quan_tri()));
create policy npp_sua on npp.nha_phan_phoi for update to authenticated
  using ((select private.npp_la_vive_quan_tri())) with check ((select private.npp_la_vive_quan_tri()));
create policy npp_xoa on npp.nha_phan_phoi for delete to authenticated
  using ((select private.npp_la_vive_quan_tri()));

-- diem_ban: thành viên đọc; chủ NPP và quản trị VIVE thêm, sửa; chỉ quản trị VIVE xóa
create policy diem_ban_doc on npp.diem_ban for select to authenticated
  using (nha_phan_phoi_id in (select private.npp_cua_toi()) or (select private.npp_la_vive_quan_tri()));
create policy diem_ban_them on npp.diem_ban for insert to authenticated
  with check ((select private.npp_la_chu(nha_phan_phoi_id)) or (select private.npp_la_vive_quan_tri()));
create policy diem_ban_sua on npp.diem_ban for update to authenticated
  using ((select private.npp_la_chu(nha_phan_phoi_id)) or (select private.npp_la_vive_quan_tri()))
  with check ((select private.npp_la_chu(nha_phan_phoi_id)) or (select private.npp_la_vive_quan_tri()));
create policy diem_ban_xoa on npp.diem_ban for delete to authenticated
  using ((select private.npp_la_vive_quan_tri()));

-- thanh_vien: thấy dòng của mình và đồng nghiệp cùng NPP; chỉ quản trị VIVE thêm, sửa, xóa
-- (mời thành viên đi qua server action dùng service role, kiểm quyền ở server)
create policy thanh_vien_doc on npp.thanh_vien for select to authenticated
  using (user_id = (select auth.uid())
         or nha_phan_phoi_id in (select private.npp_cua_toi())
         or (select private.npp_la_vive_quan_tri()));
create policy thanh_vien_them on npp.thanh_vien for insert to authenticated
  with check ((select private.npp_la_vive_quan_tri()));
create policy thanh_vien_sua on npp.thanh_vien for update to authenticated
  using ((select private.npp_la_vive_quan_tri())) with check ((select private.npp_la_vive_quan_tri()));
create policy thanh_vien_xoa on npp.thanh_vien for delete to authenticated
  using ((select private.npp_la_vive_quan_tri()));

-- su_kien_ra: chỉ quản trị VIVE đọc; ghi bằng service role hoặc trigger security definer (giai đoạn sau)
create policy su_kien_ra_doc on npp.su_kien_ra for select to authenticated
  using ((select private.npp_la_vive_quan_tri()));

comment on schema npp is 'VIVE Distribution Hub (docs/10-distribution-hub.md). Chỉ app Hub dùng.';
