-- 12/12: mã POS cho tab Khuyến mãi nhân viên (#249/#251).
-- Nguồn: mã combo THẬT trên KiotViet (OPI xuất POS 12/12, project doc OPI-ma-POS-khuyen-mai-dot2):
-- dòng "mua 2 tính tiền 1" LOPOE trên POS là CB_LOPOE_L1/L2/L3 (SALE đặt id deal LP-*-2T1).
-- Combo RUEM (MIND-CB2) CHƯA được tạo trên POS nên chưa gán mã.
-- Chỉ thêm khoá ma_pos vào du_lieu của 3 combo; không đổi giá, quà, điều kiện hay ngày.
update public.deal set du_lieu = jsonb_set(du_lieu, '{ma_pos}', '"CB_LOPOE_L1"') where id = 'LP-SRM-2T1';
update public.deal set du_lieu = jsonb_set(du_lieu, '{ma_pos}', '"CB_LOPOE_L2"') where id = 'LP-AMP-2T1';
update public.deal set du_lieu = jsonb_set(du_lieu, '{ma_pos}', '"CB_LOPOE_L3"') where id = 'LP-KEM-2T1';
