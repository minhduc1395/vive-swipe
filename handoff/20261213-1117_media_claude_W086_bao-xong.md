# bao-xong · W086
- Thời gian: 13/12/2026 11:17 (GMT+7)
- Từ: media
- Đến: claude
- Task: W086

Đã hoàn tất trọn gói W086 (đủ 16/16 mã) trên nhánh w086-anh-tach-nen (commit d4286ada).
Link tạo PR: https://github.com/minhduc1395/vive-swipe/compare/main...w086-anh-tach-nen
(Trả lời canh-bao 10:26: buổi sáng lượt tách nền bằng birefnet-general bị treo/timeout trên CPU nên đã chuyển sang isnet-general-use + u2net + mặt nạ đa giác 4x cho tuýp kem trắng 8809975194378, đã xong đủ 16/16 mã.)

1. Ảnh đã tách nền RGBA (1000x1000 the.webp <=150KB & 400x400 the-nho.webp <=40KB, nền trong suốt sạch, kiểm trên 3 nền #F7F3EE / #1E1E1E / #E8D2CC):
- Nhóm A (8 mã tăng v=2 trong lib/anh.ts, 1 mã thêm mới v=1):
  RUEM-TONER-110 (v2, 28KB, 84.8% trong suốt), RUEM-SUN-50 (v2, 29KB, 53.7%), RUEM-TXA-50 (v2, 32KB, 43.8%), RUEM-LOTION-300 (v2, 33KB, 82.3%), JEEARA-SERUM-50 (v2, 45KB, 83.3%), JEEARA-FOAM-120 (v2, 29KB, 82.2%), 8809743546323 (v2, 53KB, 51.7%), 8809971484510 (v2, 31KB, 73.3%), 8809517414315 (v1 từ Supabase v5, 53KB, 68.6%).
  (6 mã RUEM/JEEARA cũ đã cắt bỏ dòng chữ 'VIVE x RUEM/JEEARA' phía dưới để giữ packshot sạch trên nền web.)
- Nhóm B (7 mã mới lấy từ Drive JEEARA DESIGN, v=1):
  8809254249782 (34KB, 85.1%), 8809254381345 (54KB, 56.0%), 8809975194378 (21KB, 82.4%, cắt mặt nạ đa giác 4x siêu nét), 8809872442336 (64KB, 51.2%), 8809722452683 (46KB, 76.7%), 8809722452690 (43KB, 76.4%), 8809381698538 (60KB, 53.7%).
- Tấm xem trước 3 nền: docs/pr-w086/xem-truoc-3-nen.jpg.

2. Code & test đã sửa trên nhánh w086-anh-tach-nen:
- lib/anh.ts: ANH_TRONG_REPO lên 36 mã (tăng v2 cho 8 mã nhóm A, thêm 8809517414315 + 7 mã nhóm B).
- tests/anh-media.test.ts: cập nhật số lượng 28 -> 36 và kiểm tra mã mới.
- tests/w086-anh-nen-trong.test.ts: test mới dùng sharp kiểm mọi public/san-pham/**/the*.webp phải RGBA, đúng 1000/400, >= 5% pixel trong suốt.
- tests/trang-chu-hang-moi.test.ts: đổi fixture 'chưa có ảnh' từ 8809722452683 sang RUEM-CHUA-CO-ANH-TEST vì W086 đã thêm ảnh thật cho 8809722452683.

3. Báo cáo trùng mã DB (chỉ đọc, không sửa DB):
- DB san_pham có đúng 13 dòng RUEM/JEEARA (tất cả hien_thi=true): 6 mã chữ (RUEM-TONER-110, RUEM-SUN-50, RUEM-TXA-50, RUEM-LOTION-300, JEEARA-SERUM-50, JEEARA-FOAM-120) và 7 mã barcode POS (8809254249782, 8809254381345, 8809975194378, 8809872442336, 8809722452683, 8809722452690, 8809381698538).
- KHÔNG có dòng trùng barcode 8809975194354 hay bản trùng nào của 6 mã chữ. RUEM-SUN-50 (620k) khác hãng với JEEARA 8809254381345 (600k); RUEM-TONER-110 (620k) khác hãng với JEEARA 8809254249782 (600k).

4. Kiểm chứng:
- npm.cmd run lint: PASS
- npm.cmd run typecheck: PASS
- vitest: tests/anh-media.test.ts PASS, tests/w086-anh-nen-trong.test.ts PASS (72/72 file RGBA đạt chuẩn), tests/trang-chu-hang-moi.test.ts PASS (8/8), tests/w073b-khung-glb.test.ts PASS (6/6 khi chạy lại sau lần timeout IO).
- npm.cmd run build: PASS (25/25 static pages).
