-- BOD 17/12: người lập phiếu Mở ca / Kết ca đã hoàn tất, quá 15 phút, mà VẪN là người đang trong ca
-- (chưa giao ca cho người khác, chưa kết ca), hôm nay, trước 22:00 giờ VN → vẫn sửa phiếu và tiền.
-- Chỉ sửa nội dung: không đổi trạng thái, không đổi người lập. Giao ca giữ luật cũ.
-- Luật "người đang trong ca" chép từ lib/ca/hien-thi.ts (nguoiDangTrongCa, nguoiLapConTrongCa):
-- đổi một bên thì sửa bên kia; kho tạm (lib/ca/kho-ca.ts) cũng chép luật này.
-- Đã áp lên Supabase (VIVE_APPS) qua MCP ngày 17/12/2026, BOD đồng ý.

create or replace function private.ca_nguoi_lap_trong_ca(p public.ca_phieu)
returns boolean language sql stable set search_path = '' as $$
  with thu as (
    select nv.id from public.nhan_vien nv where nv.la_tai_khoan_thu
  ),
  -- Phiếu cùng ngày, cùng "thế giới" (thật / thử) với p, bỏ phiếu huỷ
  cung as (
    select q.* from public.ca_phieu q
    where q.ngay = p.ngay
      and q.trang_thai <> 'huy'
      and (coalesce(q.nguoi_lap in (select id from thu), false)
           or coalesce(q.nguoi_nhan in (select id from thu), false))
        = (coalesce(p.nguoi_lap in (select id from thu), false)
           or coalesce(p.nguoi_nhan in (select id from thu), false))
  ),
  -- Phiếu hiện hành: không bị phiếu khác (trong cùng tập) thay
  hien_hanh as (
    select c.* from cung c
    where not exists (select 1 from cung r where r.thay_cho = c.id)
  ),
  dang_ca as (
    select coalesce(
      (select g.nguoi_nhan from hien_hanh g
        where g.loai = 'giao_ca' and g.trang_thai in ('xong', 'bao_lech') and g.nguoi_nhan is not null
        order by g.nhan_luc desc nulls last limit 1),
      (select m.nguoi_lap from hien_hanh m
        where m.loai = 'mo_ca' and m.trang_thai = 'xong'
        order by m.tao_luc desc limit 1)
    ) as id
  )
  select p.loai in ('mo_ca', 'ket_ca')
     and p.trang_thai in ('xong', 'bao_lech')
     and p.ngay = (now() at time zone 'Asia/Ho_Chi_Minh')::date
     and (now() at time zone 'Asia/Ho_Chi_Minh')::time < time '22:00'
     and not exists (select 1 from hien_hanh k where k.loai = 'ket_ca' and k.trang_thai = 'xong')
     and (select id from dang_ca) is not distinct from p.nguoi_lap;
$$;
revoke execute on function private.ca_nguoi_lap_trong_ca(public.ca_phieu) from public;
grant execute on function private.ca_nguoi_lap_trong_ca(public.ca_phieu) to authenticated, service_role;

create or replace function private.ca_khoa_phieu() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_moc timestamptz := private.ca_moc_khoa_phieu(old);
  v_bo text[] := array['trang_thai', 'nguoi_nhan', 'nhan_luc', 'ly_do_lech'];
begin
  if new.ngay is distinct from old.ngay or new.loai is distinct from old.loai
     or new.tao_luc is distinct from old.tao_luc then
    raise exception 'CA_KHONG_DOI_DUOC: không đổi ngày, loại phiếu' using errcode = 'P0001';
  end if;
  -- Quản trị sửa (server đặt quan_tri_sua_boi/luc sau khi kiểm vai trò): bỏ khoá 15 phút.
  if private.ca_la_quan_tri_sua(new.quan_tri_sua_boi, new.quan_tri_sua_luc, old.quan_tri_sua_luc) then
    return new;
  end if;
  -- Người lập chỉ đổi khi phiếu còn nháp (chuyển cho người đúng ca).
  if new.nguoi_lap is distinct from old.nguoi_lap and old.trang_thai <> 'nhap' then
    raise exception 'CA_KHONG_DOI_DUOC: chỉ chuyển người lập khi phiếu còn nháp' using errcode = 'P0001';
  end if;
  -- Huỷ phiếu nháp.
  if old.trang_thai = 'nhap' and new.trang_thai = 'huy' then
    return new;
  end if;
  if old.trang_thai = 'huy' then
    raise exception 'CA_KHONG_DOI_DUOC: phiếu đã huỷ' using errcode = 'P0001';
  end if;
  if old.trang_thai = 'cho_nhan' and new.trang_thai in ('xong', 'bao_lech')
     and (to_jsonb(new) - v_bo) = (to_jsonb(old) - v_bo) then
    return new;
  end if;
  -- BOD 17/12: người lập còn trong ca sửa nội dung phiếu (không đổi trạng thái).
  if new.trang_thai = old.trang_thai and private.ca_nguoi_lap_trong_ca(old) then
    return new;
  end if;
  if v_moc is not null and v_moc < now() - interval '15 minutes' then
    raise exception 'CA_QUA_15_PHUT: phiếu % đã khóa, hãy lập phiếu mới (thay_cho)', old.id
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create or replace function private.ca_khoa_tien() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_phieu public.ca_phieu;
  v_moc timestamptz;
begin
  if tg_op = 'UPDATE' and new.phieu_id is distinct from old.phieu_id then
    raise exception 'CA_KHONG_DOI_DUOC: không đổi phiếu' using errcode = 'P0001';
  end if;
  new.cap_nhat_luc := now();
  if private.ca_la_quan_tri_sua(new.quan_tri_sua_boi, new.quan_tri_sua_luc,
       case when tg_op = 'UPDATE' then old.quan_tri_sua_luc end) then
    return new;
  end if;
  select * into v_phieu from public.ca_phieu where id = new.phieu_id;
  -- BOD 17/12: người lập phiếu còn trong ca sửa tiền.
  if private.ca_nguoi_lap_trong_ca(v_phieu) then
    return new;
  end if;
  v_moc := private.ca_moc_khoa_phieu(v_phieu);
  if v_moc is not null and v_moc < now() - interval '15 minutes' then
    raise exception 'CA_QUA_15_PHUT: tiền của phiếu % đã khóa', new.phieu_id using errcode = 'P0001';
  end if;
  return new;
end;
$$;
