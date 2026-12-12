-- BOD 12/12: Uniura mua 4 tặng 1 (DC-05) chạy tiếp đợt 2, tới hết Christmas Square 03/01/2027.
-- Chỉ nối ngày kết thúc của 1 dòng DC-05 (29/11/2026 → 03/01/2027). Không đổi giá, điều kiện hay deal khác.
update public.deal
set ket_thuc = '2027-01-03',
    du_lieu = jsonb_set(du_lieu, '{ket_thuc}', '"2027-01-03"')
where id = 'DC-05' and ket_thuc = '2026-11-29';
