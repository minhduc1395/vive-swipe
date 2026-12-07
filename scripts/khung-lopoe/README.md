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

## Video ngắn giữa các điểm nghỉ (điện thoại, từ 06/12)

Từ 06/12 điện thoại mặc định KHÔNG vẽ chuỗi 799 khung nữa (iPhone thật giải mã WebP không kịp nên giật) mà phát video ngắn giữa 9 điểm nghỉ: `public/thu-nghiem/lopoe-video/` gồm `toi-N.mp4|webm` (điểm nghỉ N → N + 1), `lui-N` (N + 1 → N), `moc-K.jpg` (ảnh tĩnh từng điểm nghỉ) và `doan.json` (tiến trình cảnh + vị trí nhãn của từng hình, để chữ chạy khớp video). Công tắc `video_dien_thoai.bat` trong `data/thu-nghiem/lopoe-3d.yaml`; `/?video=0` chạy chuỗi khung cũ. Chuỗi 799 khung vẫn giữ làm đường lui và để lấy nhịp cho video, nên đổi ảnh sản phẩm thì chụp lại CẢ HAI.

Các bước (sau khi đã chụp lại chuỗi khung ở trên, server production còn chạy, cần `ffmpeg` có libx264 + libvpx-vp9):
1. Lập kế hoạch: `python3 -I scripts/khung-lopoe/video-ke-hoach.py /tmp/vd` (ghi `/tmp/vd/p.json` và `/tmp/vd/ke-hoach.json`; điểm nghỉ lấy từ `khung_dien_thoai.doan.moc`, 60 hình/giây, thời lượng mỗi đoạn theo `video_dien_thoai.toc_do`, kẹp `t_min`..`t_max`: hiện 1,3–2,2 giây).
2. Chụp: `KHUNG_URL=/ node scripts/khung-lopoe/chup.mjs /tmp/vd/p.json /tmp/vd/png` (~600 hình).
3. Xuất video + ảnh tĩnh + bảng kê vào repo: `python3 -I scripts/khung-lopoe/video-xuat.py /tmp/vd public/thu-nghiem/lopoe-video` (xoá file cũ trong `public/thu-nghiem/lopoe-video/` rồi ghi mới).
4. Kiểm: `npx vitest run tests/video-dien-thoai.test.ts` (đủ file, tổng mp4 dưới 8 MB, chữ hiện đủ ở từng điểm nghỉ) và `npx playwright test video-dien-thoai`.

Lưu ý màu: video gắn thẻ BT.709 với đường cong sRGB (`-color_trc iec61966-2-1`) và đổi màu bằng `accurate_rnd`, để hình đầu và hình cuối của video trùng màu với ảnh tĩnh JPEG (Safari quản lý màu video; gắn thẻ BT.709 thường thì video nhạt hơn ảnh và lộ chỗ nối).
