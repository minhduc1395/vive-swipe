-- BOD 13/12 "Thêm cả 2 món": MIND-QUA-2 (mua lẻ tặng 2 miếng mặt nạ Ruem) áp dụng thêm RUEM White Tone-up
-- Body Cream 250ml (MIN014, 8809975194378) và RUEM Deep Clearing Body Scrub 350g (MIN011, 8809872442336),
-- theo file VIVE_Ma_POS_khuyen_mai_dot2. Chỉ đổi ap_dung_cho và câu điều kiện.
update public.deal set du_lieu = du_lieu
  || jsonb_build_object('ap_dung_cho', '["RUEM-TONER-110", "RUEM-SUN-50", "RUEM-TXA-50", "JEEARA-SERUM-50", "8809254249782", "8809254381345", "8809975194378", "8809872442336"]'::jsonb)
  || jsonb_build_object('dieu_kien', 'Mua Nước cân bằng RUEM Vital Hydrating Toner, Kem chống nắng RUEM Tone-up UV, Kem dưỡng RUEM TXA Niacinamide, Tinh chất JEEARA Age Control Serum, Nước cân bằng JEEARA Vital Hydrating Balancer, Kem chống nắng JEEARA Tone-up UV, Kem dưỡng body RUEM White Tone-up Body Cream hoặc Tẩy tế bào chết body RUEM Deep Clearing Body Scrub: mỗi sản phẩm tặng 2 miếng mặt nạ Ruem Peptide Moisture Deep Mask. Mua combo thì nhận quà theo combo. Số lượng quà có hạn'::text)
  || jsonb_build_object('dieu_kien_en', 'Buy RUEM Vital Hydrating Toner, RUEM Tone-up UV Sunscreen, RUEM TXA Niacinamide Brightening Cream, JEEARA Age Control Serum, JEEARA Vital Hydrating Balancer Toner, JEEARA Tone-up UV Sunscreen, RUEM White Tone-up Body Cream or RUEM Deep Clearing Body Scrub: 2 free Ruem Peptide Moisture Deep Mask sheets per item. Combos get the combo gift instead. While stocks last'::text)
where id = 'MIND-QUA-2';
