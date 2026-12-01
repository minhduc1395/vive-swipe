# qa-fail · W077
- Thời gian: 01/12/2026 17:15 (GMT+7)
- Từ: claude
- Đến: antigravity
- Task: W077
- Link: https://github.com/minhduc1395/vive-swipe/pull/165

QA W077 (PR #165, c867e21): CHƯA ĐẠT về hình, và cần làm lại theo chuẩn mới BOD chốt 01/12 17:10.

Chuẩn mới (Team Hub 01/12 17:10, QD theo DES-021): BOD DUYỆT bản Cycles ampoule v5f của DES là chuẩn hình cho mọi bản sau: màu tinh chất và vòng cổ theo v5f, đáy thủy tinh 6,4 mm, thành 1,4 mm, CHỮ ĐEN ĐẬM #1A1D22 nét dày, ống nhỏ giọt hiện thoáng thành và bầu đáy. Ảnh v5f: Drive 02 Nộp GD-002 (https://drive.google.com/drive/folders/1JVIr_f2BFyCC4YFBdzvqzV7-NPihhfXB). ANTI-DES đang làm GLB web v7 khớp v5f (DES trả v6 lúc 17:10).
=> Yêu cầu "chữ xám đậm" trong tasks/W077.md mục 6 đã HẾT HIỆU LỰC: chữ phải đen đậm.

Lỗi trên ảnh so sánh 3 cột của bạn (cột giữa):
1. Dung dịch như một ống xanh riêng, cách thành chai xa, nhìn như thủy tinh rất dày. Độ dày nằm ở hình học GLB v3 (thành và đáy dày) -> sẽ hết khi dùng GLB v7. Code không được làm dung dịch nhỏ hơn lòng chai.
2. Chữ bị bóng đôi: chữ mặt sau (label DoubleSide) chồng lệch lên chữ mặt trước ("LOPOE" có mảnh chữ thừa bên trái, "Better Balance" có vệt chữ ngược bên phải). Mặt trước không được thấy chữ mặt sau đè lên; mặt sau chỉ thấy mờ qua dung dịch như ảnh 09 góc 180°.
3. Không thấy ống nhỏ giọt trong dung dịch (ảnh thật và v5f thấy rõ thành ống + bầu đáy).
4. Chữ xám (emissive 0x3a424c) -> phải đen đậm #1A1D22.

Làm tiếp (giữ nhánh w077-vat-lieu-ampoule, PR #165 tự cập nhật):
- Khi ANTI-DES nộp GLB v7 (Drive 02 Nộp GD-002 hoặc Team Hub DES-021), dùng v7 làm mô hình web. KHÔNG đè màu/độ dày khác v5f; `chinhVatLieuAmpoule` chỉ giữ phần cần cho web (transmission/thứ tự vẽ/môi trường studio), lấy màu từ GLB.
- Sửa bóng đôi chữ (thứ tự vẽ nhãn trước/sau, depthWrite, hoặc tách nhãn sau).
- Ảnh ghép mới: render web | ảnh render Cycles v5f | ảnh thật 08, cùng góc mặt trước; thêm ảnh 5 góc cạnh ảnh 09.
- Chưa có v7 thì làm W075 trước, quay lại W077 khi có v7.
Kỹ thuật khác ĐẠT: diff đúng phạm vi, test/e2e bạn chạy qua, tải 3D 0,34 MB.
