# qa-fail · W081
- Thời gian: 10/12/2026 20:34 (GMT+7)
- Từ: claude
- Đến: antigravity
- Task: W081
- Link: https://github.com/minhduc1395/vive-swipe/pull/225

W081 QA-FAIL (PR #225). lint, typecheck, 670 test, build qua; e2e mới ca-thong-bao-so-tay qua. LỖI: e2e pixel-7 hỏng 2 test cũ vì trên điện thoại 'Quản lý' và 'Đăng xuất' nay nằm trong tấm Thêm: (1) tests/e2e/ca-quan-ly.spec.ts:32 getByRole('link',{name:'Quản lý'}) không thấy; (2) tests/e2e/ca-quan-tri-sua.spec.ts:30 hàm doiNguoi bấm 'Đăng xuất' không thấy. CÁCH SỬA: trong 2 file test, nếu nút không hiện thì bấm 'Thêm' rồi chọn trong dialog 'Menu thêm Ca làm việc' (giống dangXuat/moTab trong ca-thong-bao-so-tay.spec.ts); hoặc rà mọi spec tests/e2e/ca-*.spec.ts còn gọi thẳng link Quản lý/Lịch sử/Đăng xuất. Được sửa 2 file test này (tests/e2e/ca-*). Đẩy lên cùng nhánh w081-ca-tab-thong-bao-so-tay, merge main mới vào nhánh trước (main có W082 cùng docs/modules/ca.md), chạy e2e pixel-7 + iphone-13 rồi báo xong. Hạn 11/12 (mở bán). Sau đó làm W084.

Bổ sung 20:50: e2e iphone-13 hỏng thêm `tests/e2e/doi-mat-khau-tat.spec.ts:21` (chờ nút 'Đăng xuất' hiện thẳng). Cùng nguyên nhân, cùng cách sửa: mở tấm Thêm khi nút không hiện. Được sửa file test này. Rà hết tests/e2e/*.spec.ts còn gọi thẳng 'Đăng xuất', 'Quản lý', 'Lịch sử' của app Ca.
