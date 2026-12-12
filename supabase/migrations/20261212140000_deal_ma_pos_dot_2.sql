-- 12/12: mã POS cho tab Khuyến mãi nhân viên (#249). Nguồn: cột "Mã POS" phiếu F09 đợt 2 v3 (11/12/2026).
-- Chỉ thêm khoá ma_pos vào du_lieu của 4 combo; không đổi giá, quà, điều kiện hay ngày.
update public.deal
set du_lieu = jsonb_set(du_lieu, '{ma_pos}', to_jsonb(id))
where id in ('LP-SRM-2T1', 'LP-AMP-2T1', 'LP-KEM-2T1', 'MIND-CB2');
