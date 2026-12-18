-- W095: tin nhắn hỗ trợ — người gửi, email và cờ VIVE do máy chủ gán (không tin giá trị từ trình duyệt).
-- Đồng thời đẩy cap_nhat của yêu cầu khi có tin mới (NPP không có quyền update yeu_cau_ho_tro).

create or replace function private.npp_tin_nhan_gan_nguoi_gui()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.nguoi_gui := auth.uid();
  new.nguoi_gui_email := (select u.email from auth.users u where u.id = auth.uid());
  new.la_vive := coalesce(private.npp_la_vive_quan_tri(), false);
  return new;
end;
$$;
revoke all on function private.npp_tin_nhan_gan_nguoi_gui() from public, anon, authenticated;

drop trigger if exists tin_nhan_gan_nguoi_gui on npp.tin_nhan_ho_tro;
create trigger tin_nhan_gan_nguoi_gui
  before insert on npp.tin_nhan_ho_tro
  for each row execute function private.npp_tin_nhan_gan_nguoi_gui();

create or replace function private.npp_yeu_cau_cham_cap_nhat()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update npp.yeu_cau_ho_tro set cap_nhat = now() where id = new.yeu_cau_id;
  return null;
end;
$$;
revoke all on function private.npp_yeu_cau_cham_cap_nhat() from public, anon, authenticated;

drop trigger if exists tin_nhan_cham_yeu_cau on npp.tin_nhan_ho_tro;
create trigger tin_nhan_cham_yeu_cau
  after insert on npp.tin_nhan_ho_tro
  for each row execute function private.npp_yeu_cau_cham_cap_nhat();

create or replace function private.npp_yeu_cau_cap_nhat_luc()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.cap_nhat := now();
  return new;
end;
$$;
revoke all on function private.npp_yeu_cau_cap_nhat_luc() from public, anon, authenticated;

drop trigger if exists yeu_cau_cap_nhat_luc on npp.yeu_cau_ho_tro;
create trigger yeu_cau_cap_nhat_luc
  before update on npp.yeu_cau_ho_tro
  for each row execute function private.npp_yeu_cau_cap_nhat_luc();
