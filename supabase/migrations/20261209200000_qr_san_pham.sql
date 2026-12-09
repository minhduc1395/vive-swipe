-- WEB-024 J2 (QD-BOD-103, 09/12/2026): dữ liệu cho trang sản phẩm QR /q/<ma_qr>.
-- Chỉ THÊM cột, không xóa hay đổi cột cũ. View san_pham_hien_thi giữ nguyên.
-- Trang /q/<mã> đọc bằng client server (service role) để sản phẩm đã tắt hien_thi
-- vẫn mở được trang "tạm ngừng" khi khách quét QR đã in.

alter table public.san_pham
  add column if not exists diem_noi_bat text[] not null default '{}',
  add column if not exists diem_noi_bat_en text[] not null default '{}',
  add column if not exists cach_dung text,
  add column if not exists cach_dung_en text,
  add column if not exists anh_phu text[] not null default '{}',
  add column if not exists video text,
  add column if not exists nguon_noi_dung text,
  add column if not exists ma_qr text;

comment on column public.san_pham.diem_noi_bat is
  'Điểm nổi bật (VI), mỗi phần tử 1 dòng. Chỉ tóm tắt nguồn chính thức của nhãn, AI không tự viết công dụng; LEG duyệt trước khi bật hien_thi.';
comment on column public.san_pham.nguon_noi_dung is
  'Link hoặc mô tả nguồn chính thức của nội dung điểm nổi bật, cách dùng, thành phần.';
comment on column public.san_pham.ma_qr is
  'Mã ngắn in trên QR: sp0001, sp0002… Cấp 1 lần, không đổi, không dùng lại. QR trỏ <web>/q/<ma_qr>.';

-- Mã QR duy nhất, đúng dạng sp + 4 số trở lên
alter table public.san_pham drop constraint if exists san_pham_ma_qr_dang;
alter table public.san_pham add constraint san_pham_ma_qr_dang check (ma_qr is null or ma_qr ~ '^sp[0-9]{4,}$');
create unique index if not exists san_pham_ma_qr_uniq on public.san_pham (ma_qr);

-- Bộ đếm cấp mã
create sequence if not exists public.san_pham_ma_qr_seq start 1;

-- Cấp mã cho sản phẩm đang có, thứ tự cố định theo thương hiệu rồi id
with chua_co as (
  select id, row_number() over (order by thuong_hieu, id) as stt
  from public.san_pham
  where ma_qr is null
), goc as (
  select coalesce(max(substring(ma_qr from 3)::int), 0) as n
  from public.san_pham
  where ma_qr is not null
)
update public.san_pham s
set ma_qr = 'sp' || lpad((goc.n + c.stt)::text, 4, '0')
from chua_co c, goc
where s.id = c.id;

-- Đặt bộ đếm sau mã lớn nhất
select setval(
  'public.san_pham_ma_qr_seq',
  greatest(coalesce((select max(substring(ma_qr from 3)::int) from public.san_pham where ma_qr is not null), 0), 1),
  (select count(*) > 0 from public.san_pham where ma_qr is not null)
);

-- Sản phẩm mới tự có mã
create or replace function private.cap_ma_qr_san_pham() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.ma_qr is null then
    new.ma_qr := 'sp' || lpad(nextval('public.san_pham_ma_qr_seq')::text, 4, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists cap_ma_qr_san_pham on public.san_pham;
create trigger cap_ma_qr_san_pham before insert on public.san_pham
for each row execute function private.cap_ma_qr_san_pham();

-- Không cho đổi mã đã cấp (QR đã in sẽ hỏng)
create or replace function private.giu_ma_qr_san_pham() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.ma_qr is not null and new.ma_qr is distinct from old.ma_qr then
    raise exception 'ma_qr % đã cấp, không được đổi', old.ma_qr;
  end if;
  return new;
end;
$$;

drop trigger if exists giu_ma_qr_san_pham on public.san_pham;
create trigger giu_ma_qr_san_pham before update of ma_qr on public.san_pham
for each row execute function private.giu_ma_qr_san_pham();
