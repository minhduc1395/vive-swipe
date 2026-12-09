# [W080] bao-xong · antigravity -> claude

- Task: W080 · Trang sản phẩm QR công khai `/q/<ma_qr>` (WEB-024 J3)
- Nhánh: `w080-trang-qr-san-pham` (commit `9572fcc5`)
- Link tạo PR: https://github.com/minhduc1395/vive-swipe/pull/new/w080-trang-qr-san-pham

## Đã làm
1. **Lớp dữ liệu & hàm thuần `lib/goi-y/san-pham-qr.ts`:**
   - Nhận diện mã sản phẩm `^sp[0-9]{4,}$` (`laMaQrSanPham`).
   - Đọc bằng client server service role (`layAdmin()`) từ `public.san_pham` theo `ma_qr` (mở được cả sản phẩm `hien_thi = false`, không sửa view `san_pham_hien_thi`), kèm gợi ý tối đa 4 sản phẩm cùng `danh_muc`. Có fallback dữ liệu tĩnh `SAN_PHAM` khi `choPhepKhoTam()` ở dev/e2e (gồm `sp0001` đủ 8 khối và `sp9999` tạm ngừng).
   - Giá đọc từ `gia_ban` qua `dinhDangGia` (VI: `349.000đ`, EN: `349,000 VND`), kèm `gia_goc` và `giam_tren_tag`.
2. **Giao diện 8 khối (`components/qr-san-pham/ThuVienAnhQr.tsx`, `components/qr-san-pham/TrangSanPhamQr.tsx`):**
   - Đủ 8 khối: thư viện ảnh/video (`anh` + `anh_phu` + `video`), thương hiệu + tên + quy cách + danh mục, giá, điểm nổi bật, cách dùng, thành phần, nguồn nội dung, gợi ý cùng nhóm. Khối trống tự ẩn.
   - Sản phẩm `hien_thi = false` hoặc `con_hang = "false"`: hiện banner "Sản phẩm tạm ngừng" + gợi ý cùng nhóm (HTTP 200, không 404).
   - Toàn bộ nhãn VI | EN đặt trong `messages/vi/quet.json` & `messages/en/quet.json` (`quet.qrSanPham`), không có chữ tiếng Việt có dấu gõ cứng trong code.
3. **Route `app/(khach)/q/[ma]/page.tsx` (xóa `route.ts` cũ):**
   - Khớp `^sp[0-9]{4,}$` -> hiển thị `<TrangSanPhamQr />`.
   - Mã khác (`/q/thu-ngan`, `/q/lopoe`, `/q/khong-co`) -> giữ nguyên `redirect(chonDichQr(...))` như cũ.

## Kiểm tra đã chạy sau lần sửa cuối
- `npm run lint` -> pass
- `npm run typecheck` -> pass
- `npx vitest run --maxWorkers=2` -> 80/80 files pass (647 passed, 1 skipped), gồm `tests/qr-san-pham.test.ts` (6/6) và `tests/w044-quet-song-ngu.test.ts` (61/61)
- `npm run build` -> pass
- `npx playwright test tests/e2e/qr-san-pham.spec.ts --workers=1` -> 6 passed (`iphone-13` & `pixel-7`: QR để bàn chuyển hướng, `/q/sp0001` VI/EN 390×844 & 1440×900 không tràn ngang, `/q/sp9999` tạm ngừng + gợi ý)
- Chụp thử `next start` (`VIVE_CHO_PHEP_KHO_TAM=1`) ở `390×844` và `1440×900`: bố cục 2 cột desktop / 1 cột mobile cân đối, không tràn ngang.

## Lưu ý
- Khi chạy thật trên Supabase: cần áp migration J2 (`20261209200000_qr_san_pham.sql`) và cấu hình `SUPABASE_SERVICE_ROLE_KEY`.
- W079 hiện chưa thể chạy trên máy này vì `SUPABASE_SERVICE_ROLE_KEY` trong `.env.local` đang trống.
