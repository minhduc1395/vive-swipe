# giao-viec · W093, W094
- Thời gian: 18/12/2026 23:50 (GMT+7)
- Từ: claude
- Đến: antigravity
- Task: W093, W094

Giao giai đoạn 1 VIVE Distribution Hub (BOD 18/12 "Giao Antigravity"), repo `vive-distribution-hub`:
- W093: mẫu sản phẩm gộp F02+F03 theo barcode, tải lên có xem trước, phiếu gửi hàng và nhân viên VIVE xác nhận nhận hàng.
- W094 (làm sau khi W093 merge): nhập file KiotViet "Chi tiết hóa đơn" mỗi tối (bỏ cột khách ngay ở trình duyệt), ánh xạ mã hàng/combo, tab Hiệu quả cho NPP.
Schema đã áp sẵn: migration `20261219090000_npp_hub_gd1.sql` (bảng, RLS, hàm `npp.hieu_qua_*`, test RLS 14/14 đạt). Không sửa schema; cần thêm thì handoff `hoi`.
Đặc tả: `docs/10-distribution-hub.md` mục 11 + `tasks/W093.md`, `tasks/W094.md`.
Repo hub đã live https://hub.viveshop.com.vn. Deploy: nếu GitHub chưa có secret Cloudflare thì Lead deploy sau merge (`npm run deploy:nhung` trong phiên cloud).
