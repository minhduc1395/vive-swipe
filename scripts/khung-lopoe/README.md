# Chụp lại chuỗi ảnh khung LOPOE cho điện thoại (ảnh phẳng)

Trang chủ trên điện thoại không chạy 3D trực tiếp mà chiếu chuỗi ảnh khung `public/thu-nghiem/lopoe-khung/` (799 khung + `nhan.json`), chụp từ chính cảnh 3D ở chế độ `?ba-chieu=1`. Đổi ảnh sản phẩm (`data/thu-nghiem/lopoe-3d.yaml` mục `anh`) hay đổi cảnh thì phải chụp lại. (Chuỗi khung GLB dùng `scripts/chup-khung-glb.mjs`.)

Ở chế độ chụp (`?ba-chieu=1`), cảnh tính thời gian và màu nền theo vị trí cuộn p, nên các khung liền mạch (bọt không nhảy, nền không đổi màu 1 khung).

## Các bước (chạy ở gốc repo, cần ~10 phút, máy không GPU vẫn được)
1. Build và chạy production: `npm run build && npx next start -p 3000` (đặt các biến NEXT_PUBLIC_SUPABASE_* như khi chạy e2e).
2. Lấy danh sách p hiện có: `python3 -c "import json;json.dump(json.load(open('public/thu-nghiem/lopoe-khung/nhan.json'))['p'],open('/tmp/p.json','w'))"`
3. Chụp: `node scripts/khung-lopoe/chup.mjs /tmp/p.json /tmp/khung-v1` (ghi PNG + `vt.json` nhãn). Mặc định mở `/new-arrival`; khi chiến dịch LOPOE đã hết hạn (trang đó không còn khối `#lopoe`) thì thêm `KHUNG_URL=/` để chụp ở trang chủ. Playwright không tự tìm thấy Chromium thì đặt `KHUNG_CHROME=<đường dẫn>`. Lệnh tự chờ nạp đủ chuỗi ảnh xoay ampoule (`xoay_anh`) rồi mới chụp.
4. Kiểm chỗ nhảy và chụp thêm khung xen: `python3 -I scripts/khung-lopoe/xuly.py diff /tmp/khung-v1:/tmp/p.json` (ghi `them.json` ở thư mục hiện tại; ĐỔI TÊN file này trước khi chạy diff lần nữa vì lệnh diff ghi đè nó), rồi `node scripts/khung-lopoe/chup.mjs them.json /tmp/khung-v2`.
5. Xuất WebP + `nhan.json` vào repo: `python3 -I scripts/khung-lopoe/xuly.py xuat public/thu-nghiem/lopoe-khung /tmp/khung-v1:/tmp/p.json /tmp/khung-v2:them.json`
6. Nếu số khung đổi: sửa `khung_dien_thoai.so` trong `data/thu-nghiem/lopoe-3d.yaml`.
