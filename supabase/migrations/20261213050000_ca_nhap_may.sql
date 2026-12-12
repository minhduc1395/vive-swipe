-- BOD 13/12: phiếu Kết ca 12/12 thiếu tiền vì số chỉ nằm trong máy nhân viên (bản cũ chưa gửi tiền
-- nháp lên server), rồi phiếu tự đóng. Bảng này giữ phần nháp còn trên máy được gửi lên SAU KHI phiếu
-- đã khoá: không đổi phiếu, chỉ để quản trị xem và tự quyết có dùng số đó không.
-- Server (service role) ghi/đọc; không mở cho client.

create table public.ca_nhap_may (
  id bigint generated always as identity primary key,
  phieu_id uuid not null references public.ca_phieu (id),
  nguoi uuid not null references public.nhan_vien (id),
  -- { tien, checklist, vat_tu, ghi_chu } như trên máy
  du_lieu jsonb not null,
  -- giờ máy ghi nháp lần cuối (máy báo, chỉ để tham khảo)
  luu_tren_may_luc timestamptz,
  gui_luc timestamptz not null default now(),
  unique (phieu_id, nguoi)
);
create index ca_nhap_may_nguoi on public.ca_nhap_may (nguoi);
alter table public.ca_nhap_may enable row level security;
revoke all on public.ca_nhap_may from anon, authenticated;
