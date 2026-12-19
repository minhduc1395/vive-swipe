# Module: ca

Gói ngữ cảnh cho coder. Giữ dưới 80 dòng.

## Mục đích
App "Ca làm việc" cho staff cửa hàng trong `/nhan-vien/ca`: mở ca, giao ca, kết ca, tiền theo POS + đếm két, đếm kệ/kho, lấy hàng ra kệ, nhận hàng, hàng lỗi; màn Quản lý cho Đức (doanh thu, đối chiếu tồn POS, cài đặt). Thay phiếu giấy F05, F13.

## Thư mục và file chính
- `app/nhan-vien/ca/`: các màn (Hôm nay, Mở ca, Giao ca, Kết ca, Đếm hàng, Lấy ra kệ, Nhận hàng, Hàng lỗi, Lịch sử, Quản lý).
- `lib/ca/`: kho Supabase + kho tạm, Server Actions, hàm tính (tổng doanh thu, chênh lệch két, nhóm kho xoay vòng, luật 15 phút).
- Test: `tests/ca-*.test.ts`, `tests/e2e/ca-*.spec.ts`.
- Migration: `supabase/migrations/20261207210000_ca_lam_viec.sql` (WEB viết, J0). Đổi schema thì WEB làm migration mới, coder không sửa file migration.

## Dữ liệu vào/ra
- Bảng (tiền tố `ca_`): `ca_muc_checklist`, `ca_vat_tu`, `ca_cau_hinh_san_pham`, `ca_ngay`, `ca_phieu`, `ca_tien`, `ca_dem_hang`, `ca_xuat_nhap_kho`, `ca_hang_loi`, `ca_ton_pos`, `ca_nhat_ky`. Cột xem trong migration.
- Đọc thêm: `san_pham` (tìm tên), `giu_hang` (đếm đơn chờ, chỉ đọc), `nhan_vien` (tên, vai trò).
- Ảnh: bucket riêng tư `ca-anh`, đường dẫn `ngay/phieu_id/ten.jpg`, xem bằng URL ký hạn.
- Server dùng `layAdmin()` (service role) như module giữ hàng; máy dev/e2e dùng kho tạm khi `choPhepKhoTam()`.

## Quy ước riêng
- Đăng nhập: dùng lại `lib/nhan-vien/auth.ts`, `xacThucNhanVien` ở server. Mọi action kiểm vai trò ở server. `quan_tri` = chỉ Đức.
- Tiền là số nguyên đồng; hiện bằng hàm định dạng sẵn có (`300.000đ`).
- Ngày làm việc theo `Asia/Ho_Chi_Minh` (`hom_nay_vn()` ở DB).
- Sửa trong 15 phút: DB đã chặn bằng trigger (lỗi bắt đầu bằng `CA_QUA_15_PHUT` hoặc `CA_KHONG_DOI_DUOC`). App bắt lỗi này, hiện "Đã quá 15 phút, hãy nhập lần mới" và tạo dòng mới có `thay_cho`. Số dùng để tính luôn là dòng mới nhất (dòng không bị dòng khác `thay_cho`).
- Phiếu giao ca: `nhap` → `cho_nhan` (người giao bấm Giao ca, ghi `hoan_tat_luc`) → `xong` hoặc `bao_lech` (người nhận, ghi `nguoi_nhan`, `nhan_luc`; báo lệch bắt buộc `ly_do_lech`). Mở ca, kết ca: `nhap` → `xong`.
- `ca_tien.chenh_lech` là cột tính ở DB: `tien_mat_thuc − (quy_dau + tien_mat_pos − hoan_tien_mat)`. Không ghi vào cột này. Lệch khác 0 thì app bắt buộc lý do.
- Không có nút xóa trên giao diện. Không quét mã vạch (QD-BOD-101): nhập bằng gõ tên → gợi ý (`chuanHoaTimKiem` trong `lib/dinh-dang.ts`) → thẻ xác nhận barcode chữ to → số → Xác nhận.
- Giao diện mobile-first (máy tính bảng ở quầy, điện thoại): nút ≥ 44px, ô số ≥ 48px, `inputMode="numeric"`; màu theo `docs/modules/_chung.md`. Trang `robots: noindex`, không vào sitemap.
- Không thêm thư viện. Xuất Excel dùng `exceljs` đã có. Nén ảnh bằng canvas ≤ 300 KB.

## Quyết định đã chốt (không tự đổi)
- 07/12 QD-BOD-100: app nằm trong `/nhan-vien`, staff nhập tiền theo POS, bỏ phiếu giấy F05/F13, lưu lịch sử ở backend, không ảnh hưởng trang chính.
- 07/12 QD-BOD-101: staff quầy làm luôn việc kho; chỉ Đức là quản trị; bỏ quét mã, thứ tự kệ, vị trí kho; sửa trong 15 phút rồi nhập mới, bản cũ giữ làm lịch sử.
- Đặc tả đầy đủ: project doc `claude/HR-006-dac-ta-app-ca.md` (job đã chép phần cần, không bắt buộc mở).

## Không được sửa
`app/(khach)/`, `components/` dùng chung, `data/`, `supabase/migrations/`, `lib/giu-hang/`, `lib/nhan-vien/auth.ts` (chỉ gọi), `package.json`.

## Bẫy
- Server Actions ở `app/nhan-vien/ca/actions.ts` nhận `token` đầu tiên, trả `{ ok, data }` hoặc `{ ok: false, ma, loi }` (không ném lỗi). Token rỗng luôn bị từ chối (khác `xacThucNhanVien` ở máy dev, vốn cho token rỗng thành quản trị thử).
- Token thử ở dev/e2e: `thu:nhan_vien` (id `dev-nv`), `thu:kho` (`dev-kho`), `thu:quan_tri` (`dev`). Thử giao/nhận ca cần 2 token khác nhau.
- Kho tạm (`lib/ca/kho-ca.ts`) chép luật trigger 15 phút và ràng buộc check của migration. Đổi trigger/ràng buộc ở DB thì sửa cả kho tạm. Test xóa kho bằng `datLaiKhoCaTam()`.
- Checklist phiếu lưu `{ "<id mục>": giá trị }`. Mục `anh` bắt buộc: J1 chưa tải ảnh nên nhận `true` hoặc đường dẫn ảnh. Kiểm đủ mục bắt buộc áp cho cả 3 loại phiếu.
- `actionLuuTien` gộp với bản đã lưu; gửi `menh_gia` mà không gửi `tien_mat_thuc` thì tiền mặt thực = tổng mệnh giá.

## Lịch sử ngắn
- 2026-12-09 16:00: WEB áp `20261209160000_ca_thong_bao_so_tay.sql`: bảng `ca_thong_bao` (tieu_de, noi_dung markdown, loai su_kien|khuyen_mai|chung, ghim, hien_tu, hien_den, dang_dung, tao_boi), `ca_thong_bao_da_doc` (thong_bao_id, nhan_vien_id), `ca_so_tay` (nhom, tieu_de, noi_dung markdown, thu_tu, dang_dung) + 8 mục khung. Đọc: nhân viên; ghi: quản trị.
- 2026-12-09 chiều: WEB áp `20261209130000_ca_quan_tri_sua_thu_huy.sql`: `nhan_vien.la_tai_khoan_thu` (test@vive.vn = true); `ca_phieu.trang_thai` thêm 'huy' + `huy_boi`, `ly_do_huy`; trigger cho chuyển `nguoi_lap` khi phiếu còn nháp; `quan_tri_sua_boi`/`quan_tri_sua_luc` trên `ca_phieu` và `ca_tien` (server đặt sau khi kiểm vai trò quản trị, trong 2 phút) → bỏ khoá 15 phút; bảng `ca_binh_luan`. Cờ `phai_doi_mat_khau` của staff đã gỡ (BOD tạm ẩn tự đổi mật khẩu).
- 2026-12-09: Ảnh app Ca lưu **Google Drive** (BOD 09/12, không dùng bucket Supabase): Drive "Her Bazaar Pop up/App Ca làm việc - Ảnh" (folder 1JR0PlotBI7gEKHis9QpqK-hG12l3LkQ4) qua webhook n8n: POST multipart `ten` + `anh` (1 file/lần), header `x-vive-khoa`; trả `{ ok, id, link }`. URL và khoá đọc ở server từ bảng `he_thong_cau_hinh` (khoá `ca_anh_webhook_url`, `ca_anh_webhook_khoa`, chỉ service_role). Tài khoản staff: Như Ý, Huyền Trang, Lan Hương đã tạo (vai trò nhan_vien).
- 2026-12-09: WEB áp `20261209100000_ca_service_role_private_usage.sql` (sửa lỗi lưu phiếu 403: service_role thiếu USAGE schema private; kho tạm không có trigger nên e2e không bắt được) và `20261209110000_ca_lich_truc_hoa_don_do.sql` (bảng `ca_lich_truc`(ngay, vai mo_ca|ket_ca, nhan_vien_id), cột `ca_tien.hoa_don_do`).
- 2026-12-09: WEB áp migration `20261209020000_ca_quy_doi_pos.sql` (cột `ca_cau_hinh_san_pham.so_cai_moi_don_vi_pos`, mặc định 1). Gộp J3 (#203).
- 2026-12-08: WEB áp migration `20261208080000_ca_vat_tu_ghi_chu.sql` (thêm cột `ca_vat_tu.ghi_chu_khi_thieu`, `ca_vat_tu.kieu` 'muc'|'khac'; danh sách vật tư BOD 08/12: Bông tẩy trang, Nước tẩy trang, Sample (ghi chú khi thiếu), Túi giấy VIVE, Giấy in bill, Nước lọc, Ghim, Băng keo, Khác). Checklist Mở ca BOD sửa 08/12 (sửa dữ liệu, không migration).
- 2026-12-08: WEB áp migration ca_lam_viec lên Supabase VIVE_APPS (bản DB 20261208032005; 11 bảng, 39 policy, 16 trigger, seed 20 mục checklist + 8 vật tư; bucket ca-anh riêng tư). Gộp J2 (#197).
- 2026-12-07: WEB mở module, migration J0 (bảng, RLS, trigger nhật ký + khóa 15 phút, bucket `ca-anh`, seed checklist nháp chờ OPI-008).
- 2026-12-07 #192 J1: `lib/ca/` (types, tinh, kho-ca Supabase + kho tạm), Server Actions `app/nhan-vien/ca/actions.ts`, test `tests/ca-tinh.test.ts`, `tests/ca-kho-actions.test.ts`. Chưa có giao diện.
- 2026-12-08 #193 J2: giao diện `/nhan-vien/ca` (`CaClient`, `HomNay`, `PhieuCa`, `ONhap`), 2 tab `app/nhan-vien/TabNhanVien.tsx`, hàm thuần `lib/ca/hien-thi.ts`. Phiếu mở bằng `?p=<id>`. Kho thêm `layVatTu`, `layTenNhanVien`, `layTienNhieuPhieu`; `actionHomNayCa` trả thêm `toi`, `tien`, `tenNguoi`, `vatTu`.
- J2 quy ước: Quỹ bàn giao = tiền mặt thực − tiền nộp (app tính, không gõ). Tiền nháp giữ ở `localStorage` (`vive_ca_tien_<id>`) tới khi hoàn tất, vì server không nhận tiền khi két lệch chưa có lý do. Mục checklist kiểu ảnh tạm là ô tích (J3 làm tải ảnh).
- e2e `tests/e2e/ca-phieu.spec.ts`: luồng đầy đủ chỉ chạy ở iphone-13 vì kho tạm dùng chung giữa 2 máy thử.
- 2026-12-08 #199: phiếu Mở ca chia 3 bước (01 Checklist + Vật tư, 02 Kiểm tra số lượng sản phẩm, 03 Nhập quỹ đầu ca; `KhoiBuoc` trong `PhieuCa.tsx`). Bước 02 mới là chỗ giữ: #194 truyền `soDaDem`, `onBatDauDem`, `khoiDem` vào `PhieuCa`.
- #199 vật tư: `ca_phieu.vat_tu` lưu `{ "<id>": { muc?: 0|1|2, ghi_chu?, co? } }` (2 = Đủ, 1 = Còn ít, 0 = Hết; `co` cho món "Khác"). Phiếu cũ lưu số vẫn đọc được qua `chuanHoaVatTu` (`lib/ca/hien-thi.ts`); server ghi lại theo dạng mới. Thiếu ghi chú bắt buộc thì `loiVatTu` chặn ở máy và ở `actionHoanTatPhieu`. `vatTuThieu` trả câu nhắc, màn Hôm nay chưa dùng.
- e2e `ca-phieu`: CI chạy luồng ở cả 2 máy thử (mỗi máy 1 server); máy dev chỉ iphone-13.
- 2026-12-08 #194 J3: màn nhập dùng chung `NhapHang.tsx` (Đếm hàng Quầy/Kho/Kiểm kê, Lấy ra kệ, Nhận hàng, Hàng lỗi) mở từ lối tắt Hôm nay (`?m=dem|ra-ke|nhan|loi`) và từ phiếu (bước 02 Mở ca; khối "Đếm hàng" ở Giao ca/Kết ca), dòng đếm gắn `phieu_id`. Gõ nhãn → chọn → ô số trống → hộp xác nhận → lưu 1 dòng. Hàm thuần `lib/ca/nhap-hang.ts` (`timSanPhamNhap` tối đa 12, đúng tên nhãn thì hiện hết; `donViDem`; "Đã nhập"). Tìm chạy ở máy (SAN_PHAM), ảnh lấy kho media theo barcode.
- **Đơn vị đếm (cho J4 đối chiếu tồn POS):** `so_luong` lưu theo `donViDem`. Mặt nạ giấy (`danh_muc='mat-na'`, quy cách không phải chỉ g/ml: Dermal, Uniura hộp 4 miếng, Rep!el 25ml/4ea, Medicube, Lalarecipe) đếm theo **cái** (hộp 4 miếng = 4 cái); mặt nạ hũ SKINFOOD (120g, 270g) theo **hũ**; còn lại **sp**. POS bán Uniura theo miếng thì khớp; mã nào POS tính theo hộp thì J4 phải quy đổi.
- #194 server: `kiem_ke` chỉ quản trị; `actionNhapLanMoi` / `actionTaoPhieu` có `thay_cho` chỉ người nhập/lập cũ hoặc quản trị; `menh_gia` khóa lạ (ngoài 6 mệnh giá + `khac`) báo lỗi (`khoaMenhGiaLa`). Ảnh hàng lỗi: nén canvas ≤ 300 KB ở máy → `actionTaiAnhCa` (chỉ JPEG, đường dẫn `YYYY-MM-DD/hang-loi/<uuid>.jpg`, bucket `ca-anh`) → xem bằng `actionUrlAnhCa` (URL ký hạn 10 phút). Kho thêm `taiAnh`, `urlAnh`.

## Đang khóa
- #194 J3 chờ duyệt PR. Chờ: #195 J4.
- 2026-12-09 #205 (BOD 09/12): Giao ca / Kết ca chỉ còn Theo POS + Tổng doanh thu + "Tổng tiền mặt hiện có" (`tien_mat_thuc`) + "Số hoá đơn đỏ cần xuất trong ca" (`hoa_don_do`); bỏ quỹ đầu, mệnh giá, chênh lệch + lý do, bill, tiền nộp, quỹ bàn giao (cột DB giữ; phiếu cũ đọc qua `tienGonTuKho`). Server không còn chặn két lệch.
- #205 nhận ca: "Xác nhận nhận ca" / "Có sai sót" (ghi chú bắt buộc + tối đa 10 ảnh, tải lần lượt rồi `actionBaoLech(token, id, lyDo, anh[])`; ảnh ghi vào `ca_phieu.anh` ở lần cập nhật thứ 2 vì trigger `ca_khoa_phieu`).
- #205 ảnh: mọi ảnh mới lên Google Drive qua `lib/ca/anh-drive.ts` (`taiAnhLenDrive`, timeout 30 giây, thử lại 1 lần), lưu tham chiếu `drive:<id>` (`lib/ca/anh.ts`); nén ở máy bằng `lib/ca/nen-anh.ts`. Không còn tải lên bucket `ca-anh` (ảnh cũ vẫn xem bằng URL ký hạn). Mục checklist kiểu `anh` (ảnh quầy) là nút chụp, lưu `drive:<id>`.
- #205 Hôm nay: 3 thẻ cùng kích thước (`auto-rows-fr`), bỏ chú thích, màu theo trạng thái (`MAU_THE` trong `HomNay.tsx`), thẻ tới lượt viền 3px.

## #206 · Tài khoản thử, bấm nhầm, lịch trực, quyền theo ca (09/12)
- Tài khoản thử (`nhan_vien.la_tai_khoan_thu`): lọc ở server (`lib/ca/tai-khoan-thu.ts`); nhân viên thật không thấy phiếu / dòng của tài khoản thử; quản trị thấy kèm chip "THỬ", số tổng mặc định bỏ dòng thử.
- Bấm nhầm: `actionTiepNhanPhieu` (đổi `nguoi_lap` phiếu nháp), `actionHuyPhieuNhap` (`trang_thai='huy'`, không xoá dòng). Phiếu huỷ không tính ở Hôm nay.
- Hôm nay: khối "Lịch trực hôm nay" + "Đang trong ca" (`nguoiDangTrongCa` trong `lib/ca/hien-thi.ts`, dùng lại ở #207).
- Quyền: `quyenTheoCa`, `quyenNhanCa` (`lib/ca/quyen.ts`), kiểm ở server trong `actionTaoPhieu`, `actionTiepNhanPhieu`, nhận ca / báo lệch.
- Lịch trực (`?m=lich`, chỉ quản trị): `LichTruc.tsx`, `actionLichTuan`, `actionLuuLichTruc` (thay lịch cả ngày: bảng `ca_lich_truc` là bảng duy nhất app có xoá dòng). Kho tạm e2e: cookie `vive_ca_dev_khoang`, `vive_ca_dev_thu`.

## #207 · Kho chung "Tồn hàng" (09/12)
- Lịch trực chỉ để xem: bỏ ô dán bảng; `quyen.ts` không đọc lịch. Mở ca: ai cũng bắt đầu; giao ca / kết ca: người đang trong ca (hoặc quản trị); nhận ca: ai khác người giao. Hôm nay hiện lịch kèm ghi chú (`lichGhiChu`).
- Hàm thuần `lib/ca/ton-hang.ts` (`tonHang`, dùng lại ở J4 #195): Quầy = đếm `ke` gần nhất + ra kệ − lỗi (hỏng tại quầy, tester) sau đó; Kho = đếm `kho`/`kiem_ke` gần nhất + nhận − ra kệ − trả nhãn − lỗi NSX sau đó. Dòng `thay_cho` giữ mốc giờ của lần đếm gốc. Kho thêm `layDongTatCa` (đọc theo trang 1000).
- Màn `?m=ton` (`TonHang.tsx`; `?m=dem|ra-ke|nhan|loi` mở sẵn việc): mọi staff xem; chỉ người đang trong ca / quản trị có nút Đếm quầy, Kiểm kê kho, Lấy ra kệ, Nhận hàng, Hàng lỗi. Server kiểm ở `actionThemDong/SuaDong/NhapLanMoi` (`kiemQuyenTon`); ngoại lệ: dòng đếm gắn phiếu còn sửa được do chính người gọi lập (bước 02 Mở ca).
- Đếm quầy / Kiểm kê kho (`DemTon.tsx`): ô số điền sẵn số hiện tại, mỗi dòng Nhập → hộp xác nhận; "Đã xác nhận X/Y" (`tienDoDem`). Trong phiếu: Đếm quầy gắn `phieu_id`, thiếu thì cảnh báo vàng, không chặn. Lấy ra kệ > Kho: cảnh báo + bắt ghi chú (máy và server).
- Lịch sử ngắn: 2026-12-09 #207 thay màn Đếm hàng bằng Tồn hàng; bỏ chip Quầy/Kho/Kiểm kê.

## #212 · Quản trị sửa phiếu + bình luận (09/12)
- `actionQuanTriSuaPhieu(token, id, { checklist?, vat_tu?, ghi_chu?, trang_thai?, ly_do_lech?, tien? })`: chỉ `quan_tri` (kiểm ở `chay`), mọi phiếu trừ `huy`; server đặt `quan_tri_sua_boi` + `quan_tri_sua_luc = now()` cùng bản cập nhật phiếu và tiền (trigger bỏ khoá 15 phút). Client không bao giờ gửi được 2 cột này (`ganTien` chỉ chép cột tiền; `TienNhap` bỏ 2 cột). Kho tạm chép luật trigger (`laQuanTriSua`, cửa sổ 2 phút).
- Bình luận `ca_binh_luan`: `actionBinhLuanPhieu`, `actionThemBinhLuan`; quyền `quyenBinhLuan` (`lib/ca/quan-tri-sua.ts`): quản trị viết; người lập / nhận trả lời khi đã có bình luận quản trị; người khác chỉ xem. Không sửa / xoá.
- Nhật ký: `actionNhatKyQuanTriSua` đọc `ca_nhat_ky` (bảng `ca_phieu`/`ca_tien`, `ban_ghi_id` = id phiếu), `lanQuanTriSua` lọc lần quản trị sửa (cũ → mới). `actionLayPhieuCa(token, id)` đọc phiếu mọi ngày (cho lịch sử / J4).
- Chấm đỏ: `HomNayCa.binhLuanQuanTri` (giờ bình luận quản trị mới nhất của phiếu mình lập / nhận) so với `localStorage` `khoaDaXemBinhLuan(toi, phieu)` (`coBinhLuanChuaXem`). Khối Bình luận ghi mốc đã xem. Chưa gắn vào thẻ Hôm nay (`HomNay.tsx` ngoài phạm vi #212).
- Lịch sử ngắn: 2026-12-10 #212 nút "Sửa (quản trị)", dòng "Quản trị sửa lúc hh:mm dd/MM" + nhật ký, khối Bình luận cuối phiếu.

- 10/12: vá `private.ca_la_quan_tri_sua`: người dùng đăng nhập chỉ được ghi `quan_tri_sua_boi` là chính mình (chặn staff tự đánh dấu quản trị để vượt khoá). Server (service_role) không đổi. Migration 20261210050000.

## #195 J4 · Quản lý + Lịch sử (10/12)
- Route riêng: `/nhan-vien/ca/quan-ly` (`?tab=doanh-thu|cai-dat|ca-tre`, chỉ quản trị; staff bị chuyển về Hôm nay) và `/nhan-vien/ca/lich-su` (staff 7 ngày chỉ xem; quản trị lọc ngày/người/loại, nhật ký sửa, bình luận). `CaClient` có 2 liên kết "Lịch sử", "Quản lý".
- Server Actions: `app/nhan-vien/ca/quan-ly/actions.ts`, `app/nhan-vien/ca/lich-su/actions.ts` (khung `chayQuanLy` ở `lib/ca/quan-ly/chay.ts`, cùng quy ước `{ ok, data }`).
- Hàm thuần `lib/ca/quan-ly/tinh.ts`: `phieuDoanhThu` (Giao ca/Kết ca đã hoàn tất, bỏ nháp + huỷ trước rồi lấy bản mới nhất theo `thay_cho`, mặc định bỏ tài khoản thử), `congDoanhThu`, `caTre` (14 ngày, từ ngày đầu có phiếu), `gopLichSu`, `khacBiet`, `doiThuTu`, `goiYQuyDoiPos`. Excel `lib/ca/quan-ly/excel.ts` (sheet "Chi tiết" + "Theo ngày", `#,##0`).
- Kho riêng `lib/ca/quan-ly/kho.ts` (đọc theo khoảng ngày, ghi checklist/vật tư/cấu hình SP, đọc `ca_nhat_ky`, `ca_binh_luan`). Kho tạm: checklist ghi thẳng vào kho tạm của `KhoCaTam` (phiếu mới dùng ngay); bình luận, nhật ký đọc từ kho tạm `KhoCaTam` (#212); vật tư, cấu hình SP là kho tạm riêng (vật tư sửa ở dev không hiện trong phiếu vì `KhoCaTam.layVatTu` dùng danh sách mẫu).
- Lịch sử ngắn: 2026-12-10 #195 thêm màn Quản lý + Lịch sử.

## W081 · Tab chính thay Lối tắt, Bảng thông báo, Sổ tay (10/12)
- Thanh tab chính (`ThanhTabCa.tsx`): bỏ khối "Lối tắt" trên Hôm nay; trên máy tính/tablet (`>= 768px`) là thanh ngang (Hôm nay · Thông báo + chấm đỏ · Tồn hàng · Lịch trực · Lịch sử · Sổ tay · Quản lý nếu `quan_tri`); trên điện thoại (`< 768px`) là thanh dưới cố định 5 ô (Hôm nay · Thông báo · Tồn hàng · Lịch sử · Thêm mở tấm trượt Lịch trực, Sổ tay, Quản lý, Đăng xuất). Điều hướng qua `?tab=` (`hom-nay`, `thong-bao`, `ton-hang`, `lich-truc`, `so-tay`).
- Bảng thông báo (`BangThongBao.tsx`, `actions-thong-bao.ts`, `kho-thong-bao-so-tay.ts`): đọc `ca_thong_bao` + `ca_thong_bao_da_doc`; lọc theo `dang_dung` và `hien_tu`–`hien_den` (`thongBaoDangHien`); ghim lên đầu; mở bài ghi đã đọc ngay; thẻ nổi bật 1–2 bài đầu màn Hôm nay; quản trị đăng/sửa/ẩn và xem `"Đã đọc X/Y"` (bỏ tài khoản thử).
- Sổ tay (`SoTay.tsx`): nhóm theo `nhom`, tìm không dấu (`nhomSoTay`), đọc và soạn thảo markdown an toàn bằng React JSX (`phanTichMarkdown` + `MarkdownAnToan.tsx`, không HTML thô/script). Quản trị thêm/sửa có xem trước, đổi thứ tự lên/xuống, ẩn/hiện.
- Lịch sử ngắn: 2026-12-10 W081 hoàn thành tab chính, Bảng thông báo, Sổ tay.
- BOD 13/12 (`20261213050000_ca_thong_bao_dang_luc.sql`): thêm `dang_luc` (thời gian đăng, hẹn giờ được), `tao_boi` mặc định là người đăng nhập hoặc quản trị chính, để agent đăng thẳng bằng SQL. Web: chỉ hiện bài có `dang_luc <= now()`, sắp ghim rồi giờ đăng mới nhất, hiện "Đăng HH:mm · dd/mm/yyyy · tên người đăng", quản trị thấy bài "Hẹn đăng". Tự tải lại thông báo mỗi phút. Markdown mở rộng (đánh số, trích dẫn, bảng, kẻ ngang, mã, gạch, url trần, giữ xuống dòng), vẫn không render HTML. Hướng dẫn đăng cho agent: `docs/huong-dan-dang-thong-bao.md`.
- BOD 13/12 (2): quản trị sửa thông báo ngay trên bảng: thanh công cụ (đậm, nghiêng, gạch chân ++…++, gạch ngang, màu chữ [chữ]{do} trong bảng 7 màu cố định, tiêu đề, danh sách, lưu ý, lùi vào bằng 2 dấu cách/mức, liên kết) + xem trước; lưu vẫn là Markdown ở `noi_dung` (`lib/ca/soan-markdown.ts`, `SoanMarkdown.tsx`). Cột mới `ca_thong_bao.nhan` (`moi` hiện 3 ngày, `quan_trong` viền đỏ). Nút nhanh cho quản trị: Ghim lên đầu/Bỏ ghim, Ẩn với nhân viên/Hiện lại, đổi nhãn (`actionDoiNhanhThongBao`).
## W082 · Quản lý: Đối chiếu tồn POS (KiotViet) (10/12)
- Tab `?tab=doi-chieu-pos` trong `/nhan-vien/ca/quan-ly` (`DoiChieuPos.tsx`, chỉ `quan_tri`; staff bị chuyển về `/nhan-vien/ca` và bị chặn ở `chayQuanLy`).
- Đọc file CSV (`parseKiotVietCsv` từ `lib/admin/kiotviet.ts`) hoặc XLSX (`exceljs` chuyển sang cùng cấu trúc CSV ở `lib/ca/quan-ly/pos.ts`), lưu thành 1 lô mới vào `ca_ton_pos` (`KhoQuanLy.luuLoTonPos`, đọc lô mới nhất qua `layLoTonPosMoiNhat`). Mã khớp sản phẩm theo `san_pham.id` / `barcode`; mã chưa khớp lưu với `san_pham_id = null` và liệt kê riêng.
- Đối chiếu thuần trong `lib/ca/quan-ly/pos-tinh.ts` (`tinhDoiChieuPos`, `locDoiChieuPos`): ghép tồn app từ `tonHang` (`lib/ca/ton-hang.ts`, mặc định bỏ tài khoản thử trừ khi bật "Xem cả dữ liệu thử") và hệ số `so_cai_moi_don_vi_pos` trong `ca_cau_hinh_san_pham` (`Tồn POS quy đổi = Tồn POS × Hệ số`, `Lệch = Tổng app − Tồn POS quy đổi`, đỏ nếu `≠ 0`). Mã chưa từng đếm ở app hiện `"Chưa đếm"`.
- Bộ lọc: chỉ mã lệch, theo thương hiệu, tìm tên/barcode; xuất Excel (`taoExcelDoiChieuPos` trong `lib/ca/quan-ly/excel.ts` gồm sheet `"Đối chiếu POS"` và `"Mã chưa khớp"`).
- Lịch sử ngắn: 2026-12-10 W082 thêm màn Đối chiếu POS trong Quản lý.

## W084 · Bật lại Đổi mật khẩu + Quản trị đặt lại mật khẩu nhân viên (11/12)
- Tách công tắc `#211` trong `lib/nhan-vien/auth.ts` thành 3: `CHO_DOI_MAT_KHAU = true`, `CHO_QUEN_MAT_KHAU = false`, `BAT_DOI_LAN_DAU = false`; thêm `dichLoiDoiMatKhauSupabase` dịch lỗi mật khẩu yếu / cần xác thực lại / thử quá nhiều lần / trùng mật khẩu cũ sang tiếng Việt.
- Màn đăng nhập (`DangNhapNhanVien.tsx`): bỏ qua cờ lần đầu khi `BAT_DOI_LAN_DAU = false`; hiện `"Quên mật khẩu? Nhắn quản lý để đặt lại."` khi `CHO_QUEN_MAT_KHAU = false`; `/nhan-vien/dat-lai-mat-khau` vẫn trả 404.
- Màn Quản lý → Cài đặt → `"Tài khoản nhân viên"` (`TaiKhoanNhanVien.tsx`): `actionDanhSachTaiKhoanNhanVien` và `actionDatLaiMatKhauNhanVien` (`quan_tri`, chặn đặt lại cho chính mình, gọi `auth.admin.updateUserById` bằng service role, ghi nhật ký không kèm mật khẩu).
- Lịch sử ngắn: 2026-12-11 W084 bật lại Đổi mật khẩu và thêm mục Quản trị đặt lại mật khẩu.

## Đếm quầy: lưu tạm + thứ tự lần trước (BOD 11/12)
- `lib/ca/dem-nhap.ts`: bản nhập tạm ở máy (`localStorage` `vive_ca_dem_<người>_<nơi>_<phiếu|ngày>`: số đang gõ, mã thêm / bỏ, thứ tự, mã đã xác nhận; quá 2 ngày tự dọn) và `thuTuGoiYDem` (thứ tự như lần đếm trước, kể cả người khác).
- `DemTon.tsx`: bỏ nhóm theo nhãn và bỏ điền sẵn số; ô số để trống, dòng đã xác nhận hiện số vừa nhập. Thêm mã đã có → nhắc sửa ở dòng đã có. Nút "Bỏ" (không ghi gì vào tồn) và "Đếm lần mới" (khi mở riêng từ Tồn hàng).

- 2026-12-12 (BOD): "Nhận hàng" trong màn Tồn hàng tạm khoá (`VIEC_TAM_KHOA` trong `TonHang.tsx`): nút vẫn hiện, xám, ghi "sắp có", không bấm được; link `?m=nhan` không mở khối nhập. Server giữ nguyên. Mở lại: bỏ `"nhan"` khỏi `VIEC_TAM_KHOA`.

## Xem đếm quầy (BOD 12/12)
- Tồn hàng: người không được sửa (không trong ca, không phải quản trị) thấy nút "Xem đếm quầy" thay cho "Đếm quầy". Bấm mở danh sách chỉ đọc (`XemDem` trong `DemTon.tsx`): mã đã đếm quầy hôm nay, số, giờ, người đếm; xếp theo giờ đếm. Không có ô số, Nhập, Bỏ, Thêm.
- Hàm thuần `lanDemTrongNgay(ton, noi, ngay)` (`lib/ca/ton-hang.ts`): lần đếm gần nhất của từng mã trong ngày.
- Chỉ người đã nhập, trong ca của họ, mới sửa (BOD 12/12): ở Đếm quầy mở riêng, mã mà người khác đã đếm sau mốc bắt đầu ca hiện tại (`batDauCaHienTai`: lúc nhận ca gần nhất, chưa ai nhận thì lúc hoàn tất Mở ca) hiện số + "chỉ xem", không có ô nhập. Hàm `demCuaNguoiKhacTrongCa`. Server chặn ở `actionThemDong` (`kiemDemNguoiKhac`). Quản trị luôn sửa được. Đếm trong phiếu và Kiểm kê kho giữ như cũ.

## Đã nhập: hiện ai nhập (BOD 12/12)
- `NhapHang.tsx` (Lấy ra kệ, Nhận hàng, Hàng lỗi, đếm theo phiếu): mỗi dòng "Đã nhập" hiện "số · giờ · Tên người nhập" (`[data-nguoi-nhap]`).
- Tên lấy qua `actionTenNguoi(token, ids)` (tối đa 200 id; id lạ → "Nhân viên"). Không đổi `actionDongHomNay`.
- 2026-12-12 #238: `docThongBaoKho` chỉ đọc cột thật của `nhan_vien` (`id,la_tai_khoan_thu`; bảng không có `email`, `dang_hoat_dong`), lỗi truy vấn ghi `console.error`; test `tests/ca-thong-bao-dem-doc.test.ts`.

## Sản phẩm từ bảng san_pham (BOD 12/12, RUEM)
- Lỗi: gợi ý Đếm quầy / Lấy ra kệ / Hàng lỗi và bảng Tồn hàng chỉ dùng `lib/data/products.json` (tĩnh), không có RUEM, JEEARA… vốn chỉ có trên bảng `san_pham`.
- Sửa: `app/nhan-vien/ca/san-pham-ca.ts` (`useSanPhamCa`) tải `san_pham` 1 lần (qua `taiSanPhamTuSupabase`), gộp với bản tĩnh (`gopSanPhamCa`, dòng DB đè). Dùng ở `DemTon`, `XemDem`, `NhapHang`, `TonHang`.
- Còn dùng bản tĩnh (phía server): tên ở Lịch sử, tìm / cấu hình / đối chiếu POS ở Quản lý, `actionTimSanPhamCa`, kiểm mã của kho tạm (dev).

## Tiến độ đếm theo phiếu + xem số trong phiếu khoá (BOD 12/12)

- Sự cố: Mở ca đã đếm 120/120, tối tụt còn 1/120 vì tiến độ tính theo lần đếm quầy MỚI NHẤT của từng mã; người kết ca đếm lại 119 mã nên Mở ca chỉ còn 1. Dữ liệu không mất.
- `demTheoPhieu` (lib/ca/dem-nhap.ts): gom dòng đếm quầy hôm nay theo `phieu_id` (dòng mới nhất mỗi mã, bỏ dòng bị thay). `actionTonHang` trả thêm `demPhieu`.
- Tiến độ "Đã xác nhận X/Y" và số trong ô của phiếu tính theo `demPhieu` của đúng phiếu đó.
- Phiếu đã khoá (người khác, quá 15 phút, quản trị chưa bấm "Sửa (quản trị)"): nút Đếm quầy đổi thành "Xem số đã đếm" (`<details>`), liệt kê mã · số · giờ · người. Quản trị muốn sửa thì bấm "Sửa (quản trị)".
- Test: `tests/ca-dem-nhap.test.ts`, e2e `ca-ton-hang.spec.ts` ("BOD 12/12: Mở ca đã đếm đủ…").

## Còn trong ca vẫn sửa cả phiếu (BOD 17/12)

- Sự cố: phiếu Mở ca hoàn tất quá 15 phút thì khoá hết, nhân viên còn trong ca thấy đếm sai / thiếu nhưng không sửa được.
- Luật mới: người lập phiếu Mở ca / Kết ca đã hoàn tất, hôm nay, trước 22:00, mà vẫn là người đang trong ca (chưa giao ca cho người khác, chưa kết ca) → sửa được cả phiếu: checklist, vật tư, ghi chú, tiền, số đếm. Không đổi trạng thái / người lập. Giao ca giữ luật cũ. Đã giao ca hoặc kết ca → khoá 15 phút như cũ, chỉ quản trị sửa.
- Một luật, 3 nơi (đổi một nơi thì sửa cả 3):
  - DB: migration `20261217090000_ca_nguoi_lap_trong_ca.sql`, hàm `private.ca_nguoi_lap_trong_ca(phieu)`, `ca_khoa_phieu` và `ca_khoa_tien` bỏ khoá 15 phút khi hàm trả true. Đã áp lên VIVE_APPS 17/12 (BOD đồng ý).
  - App: `nguoiLapConTrongCa` (server + kho tạm, lib/ca/hien-thi.ts), `phieuConSuaTrongCa` (máy, dùng `hn.dangTrongCa`).
  - Kho tạm `KhoCaTam.capNhatPhieu` / `luuTien` chép luật trigger.
- `PhieuCa.tsx`: `conSua = phieuConSuaTrongCa(...)`; đồng hồ 15 phút chỉ hiện trong mốc; quá mốc mà còn trong ca hiện "Bạn còn trong ca nên vẫn sửa được phiếu này đến khi giao ca hoặc kết ca (trước 22:00)" (`data-sua-trong-ca`).
- Số đếm sửa = dòng đếm mới gắn phiếu (bản cũ giữ làm lịch sử).
- Server `kiemQuyenTon`: dòng đếm gắn phiếu chỉ nhận từ người lập (không phiếu người khác / phiếu huỷ / khác thế giới): "Chỉ người lập phiếu được đếm vào phiếu này."; phiếu nháp hoặc trong 15 phút, hoặc người lập còn trong ca; ngoài ra "Phiếu đã khoá (đã giao ca / kết ca)…".
- Test: `tests/ca-sua-trong-ca.test.ts`, `tests/ca-kho-actions.test.ts` (sửa trễ khi còn trong ca), e2e `ca-ton-hang.spec.ts` ("BOD 17/12: Mở ca đã quá 15 phút…").

## Giao giữa ca không đếm sản phẩm (BOD 13/12)

- Nhân viên chỉ đếm sản phẩm lúc mở ca (bước 02) và kết ca. Phiếu Giao ca không còn khối "Đếm quầy", không còn dòng cảnh báo "Đếm quầy mới xác nhận X/Y" (`PhieuCa.tsx`, `PhieuCoDem` trong `CaClient.tsx`). Người nhận ca cũng không thấy khối đếm.
- Server (`docNoiDung` trong `actions.ts`): không nhận dòng đếm mới gắn `phieu_id` của phiếu giao ca (kể cả "nhập lần mới"), báo "Giao ca không cần đếm sản phẩm. Chỉ đếm lúc mở ca và kết ca."
- Phiếu giao ca đã có dòng đếm từ trước (lúc đổi, database không có dòng nào): hôm đó vẫn mở "Xem số đã đếm" để xem, không đếm thêm; ngày cũ xem ở Lịch sử như cũ. Không đổi bảng, không xoá dữ liệu.
- Đếm quầy mở riêng ở tab Tồn hàng giữ nguyên.
- Test: `tests/ca-kho-actions.test.ts` ("BOD 13/12…"), e2e `ca-phieu.spec.ts` (phiếu giao ca không có khối Đếm quầy).

## Tab khu nhân viên: Thông báo → Khuyến mãi → Ca làm việc (BOD 12/12)

- `app/nhan-vien/TabNhanVien.tsx`: thứ tự Thông báo (`/nhan-vien/ca?tab=thong-bao`), Khuyến mãi, Ca làm việc. Giữ hàng chỉ quản trị thấy, nằm cuối (`/nhan-vien?xem=giu-hang`).
- Vào `/nhan-vien` không kèm gì (sau đăng nhập) → mở Thông báo. Quét QR đơn giữ hàng (`/nhan-vien?ma=`) vẫn mở như cũ.
- BOD 13/12: chuyển ở máy chủ (`app/nhan-vien/page.tsx`, `redirect`): `/nhan-vien` không có `?ma=` hay `?xem=giu-hang` → `/nhan-vien/ca?tab=thong-bao`, kể cả khi chưa đăng nhập (đăng nhập ngay ở trang Thông báo). Đường dẫn chung: `lib/nhan-vien/trang-dau.ts`.
- Thanh tab có đường gạch 2px phía dưới, ngăn với phần bên dưới (thanh tab Ca, nội dung).
- e2e: `tab-nhan-vien.spec.ts`; spec cũ vào Giữ hàng dùng `/nhan-vien?xem=giu-hang`.

## Tự đóng phiếu 22:00 + email nhắc 21:15 (BOD 12/12)

- Quầy đóng 21:00 (`lib/ca/tu-dong-dong.ts`). **21:15–21:59**: email nhắc người còn phiếu nháp, người trực kết ca chưa lập Kết ca, hoặc Kết ca có tổng tiền 0 (thường do quên). Email tự động, ghi rõ không trả lời; gửi qua Resend (`EMAIL_FROM`), không đi qua hộp thư của ai.
- **22:00**: mọi phiếu còn nháp (Mở ca, Giao ca, Kết ca) tự chuyển "xong" với dữ liệu đã lưu trên server. Giao ca chưa ai bấm Nhận: mặc định đồng ý, người nhận = người trực kết ca theo lịch (không có thì người lập Kết ca, cuối cùng là người giao). Phiếu hiện dòng "Hệ thống tự đóng lúc 22:00".
- Sau 22:00 nhân viên không sửa / lập phiếu của ngày đó; chỉ quản trị sửa ("Sửa (quản trị)").
- Tiền nháp giờ tự lưu lên server (trước chỉ lưu ở máy) để 22:00 có đủ số.
- Chạy: cron `/api/cron/dong-ca` (Cloud Scheduler, mỗi 15 phút, `Authorization: Bearer <CRON_SECRET>`) + dự phòng khi mở màn Ca / mở phiếu (chỉ đóng, không gửi mail).
- Quản lý → Cài đặt → "Email nhắc đóng ca": nút "Gửi mail nhắc thử cho tôi" (chỉ quản trị, chỉ gửi tới email người bấm, tiêu đề "[THỬ]") để kiểm khoá Resend trên máy chủ.
- Deploy: `RESEND_API_KEY` lấy từ Secret Manager (`--set-secrets`, anh Đức tạo 13/12), `EMAIL_FROM` trong `--set-env-vars` (cloudbuild.yaml). Tên miền viveshop.com.vn đã xác minh trên Resend.
- Test/e2e: `NEXT_PUBLIC_CA_TAT_TU_DONG=1` tắt tự đóng (vitest, playwright). Test: `tests/ca-tu-dong-dong.test.ts`.

## Điện thoại: một thanh dưới chung cho khu nhân viên (BOD 18/12)

- `< 768px`: bỏ hàng tab trên (Thông báo / Khuyến mãi / Ca làm việc + tên, Đổi mật khẩu, Đăng xuất) và thanh dưới riêng của Ca. Thay bằng **một thanh dưới cố định** `app/nhan-vien/ThanhDuoiNhanVien.tsx` (`nav "Khu nhân viên"`), hiện ở mọi trang `/nhan-vien/*`: **Thông báo** (chấm đỏ) · **Khuyến mãi** · **Ca trực** · **Tồn hàng** · **Lịch sử** · **Thêm**. 6 ô để ít mục bị giấu nhất; nhãn 1 dòng, không cắt chữ ở máy 390px.
- "Thêm" mở tấm trượt: tên người dùng, Lịch trực, Sổ tay, Quản lý + Giữ hàng (chỉ quản trị), Đổi mật khẩu, Đăng xuất. Ô "Thêm" sáng khi đang ở một mục trong đó.
- `>= 768px`: giữ nguyên hàng tab trên (`TabNhanVien`) và thanh ngang của Ca (`ThanhTabCa`).
- `TabNhanVien` nhận `mucDuoi` để thanh dưới biết ô đang chọn (Ca truyền tab con; Lịch sử / Quản lý truyền qua `KhungCa`). Trang có thanh dưới chừa `pb-24` để nội dung không bị che.
- Chỉnh tỷ lệ điện thoại: lịch trực ở Hôm nay tách mỗi vai một dòng; nút việc Tồn hàng chia 2 cột; bộ lọc Lịch sử và Quản lý → Doanh thu chia 2 cột; Lịch trực: dòng tuần ở trên, Tuần trước / Tuần sau chia đôi, ngày chỉ xem để Mở ca / Kết ca cạnh nhau.
- e2e: `tab-nhan-vien.spec.ts`; helper `oDuoiNv`, `bamTrongThemNv` trong `tests/e2e/fixtures.ts`.
- BOD 18/12: tab "Hôm nay" đổi tên thành **"Ca trực"** (thanh dưới, thanh ngang máy tính, nút quay lại "← Ca trực"); tiêu đề trang vẫn "Hôm nay" + ngày. Khối KPI doanh thu bỏ dòng chú thích cách tính.

## Yêu cầu sửa sau ca (BOD 19/12, W097)
- Phiếu đã khoá (`trang_thai <> 'nhap'`): chỉ người lập thấy nút "Gửi yêu cầu sửa", ghi chữ 5–1000 ký tự. Tối đa 3 yêu cầu đang chờ / phiếu.
- Bảng `ca_yeu_cau_sua`: `cho_duyet` → `dong_y` / `tu_choi` (quản trị, tab Quản lý "Yêu cầu sửa"; trigger tự điền `duyet_boi/duyet_luc`, chặn đổi cột khác) → `da_sua` / `khong_sua_duoc` (chỉ service_role, phiên trợ lý AI 12:00 trưa mỗi ngày, sửa phiếu bằng đường `quan_tri_sua_*` để có nhật ký, ghi `ghi_chu_xu_ly`).
- Có yêu cầu mới: email ngay cho quản trị (Resend). Phiên AI 12h trưa báo tổng hợp qua app Claude.
- Không ai xoá yêu cầu qua API (giữ dấu vết).
- Mã nguồn W097: `lib/ca/yeu-cau-sua.ts` (kiểm độ dài, quyền, nhãn trạng thái), `lib/email/yeu-cau-sua.ts` (email Resend / kho email dev, thoát HTML), `app/nhan-vien/ca/KhoiYeuCauSua.tsx` (gắn ở `PhieuCa.tsx` và `lich-su/XemPhieu.tsx`), `app/nhan-vien/ca/quan-ly/YeuCauSua.tsx` (tab `?tab=yeu-cau-sua` kèm số đếm chờ duyệt). Actions: `actionYeuCauSuaPhieu`, `actionGuiYeuCauSua`, `actionDsYeuCauSua`, `actionDuyetYeuCauSua`. Test: `tests/ca-yeu-cau-sua.test.ts`, `tests/e2e/ca-yeu-cau-sua.spec.ts`.
