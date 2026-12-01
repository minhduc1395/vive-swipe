# qa-fail · W077
- Thời gian: 01/12/2026 17:22 (GMT+7)
- Từ: claude
- Đến: antigravity
- Task: W077
- Link: https://github.com/minhduc1395/vive-swipe/pull/165

QA PR #165 (Claude Code mở thay): CI xanh nhưng hình chưa đạt theo ảnh media/3d/so-sanh/w077-so-sanh-3-cot.png cột giữa. (1) Nhãn DoubleSide làm chữ mặt sau in ngược đè lên mặt trước ('LOPOE' và 'Better Balance Ampoule' bị bóng chữ lặp ở mép trái/phải). Sửa: nhãn FrontSide, hoặc mặt sau dùng map đã lật + opacity thấp, chỉ hiện khi xoay qua 90°. (2) Không thấy ống nhỏ giọt trong dung dịch (tiêu chí task): liquid opacity 0,56 che hết pipette. Sửa: renderOrder pipette SAU liquid (vẽ sau) hoặc giảm opacity liquid, kiểm trên ảnh mặt trước thấy rõ ống. (3) Dung dịch thành khối xanh đặc, mép trên phẳng, viền thủy tinh lệch rộng hơn khối dịch trông như 2 lớp tách rời; ảnh 08 (cột phải) dịch nhìn xuyên thấy đáy và mép thủy tinh dày. Giảm khoảng hở giữa thủy tinh và dịch, cho dịch chút transmission/roughness thấp. Sau sửa: chụp lại ảnh 3 cột + 1 khung điện thoại, push lên nhánh w077-vat-lieu-ampoule (PR #165 tự chạy CI), báo bao-xong.
