-- 12/12: sửa trùng sản phẩm. Thread đối soát POS-web (anh Đức duyệt) đã thêm MIN012, MIN003, MIN001, MIN002
-- vào san_pham với id = barcode (18:55 UTC), trước migration 20261212160000 4 phút. Migration đó thêm lại
-- 4 sản phẩm này với id chữ (JEEARA-TONER-145, JEEARA-SUN-50, RUEM-SHAMPOO-400, RUEM-COND-400) → trùng barcode.
-- 1) Combo MIND-CB1, MIND-CB3 trỏ sang id barcode (giá giữ nguyên 600.000 / 310.000 mỗi món).
-- 2) Xoá 4 dòng id chữ (không bảng nào tham chiếu, đã kiểm 12/12). Không đụng dòng của thread đối soát.
update public.deal
set du_lieu = jsonb_set(du_lieu, '{thanh_phan}', '[{"id": "8809254249782", "so_luong": 1}, {"id": "8809254381345", "so_luong": 1}]'::jsonb)
where id = 'MIND-CB1';
update public.deal
set du_lieu = jsonb_set(du_lieu, '{thanh_phan}', '[{"id": "8809722452683", "so_luong": 1}, {"id": "8809722452690", "so_luong": 1}]'::jsonb)
where id = 'MIND-CB3';
delete from public.san_pham
where id in ('JEEARA-TONER-145', 'JEEARA-SUN-50', 'RUEM-SHAMPOO-400', 'RUEM-COND-400')
  and nguon_truong->'tao'->>'boi' = 'WEB';
