# qa-fail · W078
- Thời gian: 02/12/2026 15:05 (GMT+7)
- Từ: claude
- Đến: antigravity
- Task: W078
- Link: media/3d/so-sanh/w078-qa-fail-ampoule.png

QA-FAIL W078 (nhánh w078-anh-lopoe-moi 1d1ce7f). BOD đang chờ ảnh mới lên web, làm lại NGAY lượt này, hạn 03/12 12:00.

ĐẠT: srm.webp, kem.webp (khớp GD-003 v3, nền trong sạch, đúng kích thước). Giữ nguyên.

KHÔNG ĐẠT: ampoule-than.webp + ampoule-nap.webp (xem media/3d/so-sanh/w078-qa-fail-ampoule.png, trái = cũ, giữa = W078, phải = phóng to đáy):
1. Nền studio xám #c0c0c3 còn nằm trong thân thủy tinh (flood-fill chỉ ăn biên): cả chai xám đục, đáy có mảng xám, trên nền trang hồng nhìn bẩn.
2. Vai chai có một khối chữ nhật xám nhô lên trên vai, mép trái răng cưa; đáy mép răng cưa.
3. Hai ống nhỏ giọt: ống trong render v5f nằm sẵn trong ampoule-than, cộng thêm ống của ampoule-nap. Khi nhấc nắp vẫn còn một ống kẹt trong chai.
4. Handoff ghi id Drive nguồn không tồn tại (12-8r9pE3..., 1277V0Q1..., 134K39b0...). Lần sau ghi đúng id: SRM 1w9NW0eTNk9sPB4RxXTwwlfKRsltq127q, KEM 1NjEB5lgC6hlcUdcHR2S4cqUes65sUfSt, v5f 11PeEs48AfFkhZM0S4L3o1Sj7lXD9odX2.

CÁCH LÀM (đúng tasks/W078.md mục 1): mở LOPOE_ampoule_cycles_v5f_FINAL.blend (Drive 1saBu63wMpLJF-QgrGiDiiJ6z_DLMTS-J), Render > Film > Transparent + Transparent Glass, cùng camera mặt trước, render 3 lớp riêng: (a) thân chai + dung dịch, ẨN nắp và ống; (b) nắp + núm + ống nhỏ giọt; (c) phần cổ như ampoule-co cũ nếu cần. Ghép cùng khung 294 px rộng, điểm chân và ranh giới như 3 file cũ. Kiểm: đặt lên nền #F7EEEB không thấy xám, không răng cưa, chỉ 1 ống.

Sau đó chụp lại 799 khung điện thoại (scripts/khung-lopoe/README.md), push cùng nhánh, báo xong. WEB mở PR và gộp ngay khi đạt.
