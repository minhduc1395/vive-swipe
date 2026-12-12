-- QD-SALE-017 (BOD 11/12/2026), phiếu F09-HANSUNG-02: giá máy Beaund đợt 2 (Christmas Square 11/12/2026 – 03/01/2027).
-- Chỉ SỬA gia_ban và giam_tren_tag của 5 mã; gia_goc, D-Therma (4.500.000) và mọi sản phẩm khác giữ nguyên.
-- Mỗi dòng chỉ chạy khi giá đang đúng giá cũ, chạy lại không đổi gì thêm.
-- Hoàn tác: đặt lại gia_ban / giam_tren_tag theo cột "cũ" ghi ở từng dòng.

update public.san_pham set gia_ban = 2990000, giam_tren_tag = '-14%'
  where id = '8809953160081' and gia_ban = 2900000;   -- N Mode Pro: cũ 2.900.000, '-17%'
update public.san_pham set gia_ban = 2690000, giam_tren_tag = '-32%'
  where id = '9880201379621' and gia_ban = 2600000;   -- Foincle: cũ 2.600.000, '-35%'
update public.san_pham set gia_ban = 2590000, giam_tren_tag = '-41%'
  where id = '8809953160258' and gia_ban = 2400000;   -- Eye Rejuv: cũ 2.400.000, '-45%'
update public.san_pham set gia_ban = 839000, giam_tren_tag = 'giảm 60.000'
  where id = '8809953160012' and gia_ban = 849000;    -- Lashcurl: cũ 849.000, 'giảm 50.000'
update public.san_pham set gia_ban = 839000, giam_tren_tag = 'giảm 60.000'
  where id = '8809953160043' and gia_ban = 849000;    -- Eyebrow Trimmer: cũ 849.000, 'giảm 50.000'
