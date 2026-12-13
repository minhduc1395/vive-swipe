-- Nhãn phân biệt thông báo: 'moi' (Mới, tự hết sau 3 ngày kể từ giờ đăng) hoặc 'quan_trong' (Quan trọng).
-- null = không nhãn. Chỉ quản trị đổi (qua server action), nhân viên đều thấy nhãn.
alter table public.ca_thong_bao
  add column if not exists nhan text
  check (nhan is null or nhan in ('moi', 'quan_trong'));

comment on column public.ca_thong_bao.nhan is
  'Nhãn: moi (Mới, hiện 3 ngày kể từ dang_luc) | quan_trong (Quan trọng) | null. Agent đăng bằng SQL đặt cột này.';
