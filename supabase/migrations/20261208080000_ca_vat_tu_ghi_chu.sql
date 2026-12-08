-- BOD 08/12: vật tư Mở ca mới; Sample cần ghi chú khi Còn ít/Hết; "Khác" là ô tích + ghi chú.
-- Đã áp lên Supabase VIVE_APPS ngày 08/12 (WEB, MCP).
alter table public.ca_vat_tu
  add column ghi_chu_khi_thieu boolean not null default false,
  add column kieu text not null default 'muc' check (kieu in ('muc', 'khac'));

update public.ca_vat_tu set dang_dung = false where ten in ('Bông tăm', 'Găng tay', 'Khăn lau', 'Cồn', 'Giỏ');
update public.ca_vat_tu set ten = 'Túi giấy VIVE', thu_tu = 40 where ten = 'Túi VIVE';
update public.ca_vat_tu set thu_tu = 30, ghi_chu_khi_thieu = true where ten = 'Sample';
update public.ca_vat_tu set thu_tu = 50 where ten = 'Giấy in bill';

insert into public.ca_vat_tu (ten, don_vi, thu_tu, ghi_chu_khi_thieu, kieu) values
  ('Bông tẩy trang', 'gói', 10, false, 'muc'),
  ('Nước tẩy trang', 'chai', 20, false, 'muc'),
  ('Nước lọc', 'chai', 60, false, 'muc'),
  ('Ghim', 'hộp', 70, false, 'muc'),
  ('Băng keo', 'cuộn', 80, false, 'muc'),
  ('Khác', null, 90, true, 'khac')
on conflict (ten) do nothing;
