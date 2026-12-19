# VIVE Distribution Hub: kế hoạch module mới

Phiên bản 1.0 · 18/12/2026 · WEB (Claude, Lead) soạn. **BOD chốt 18/12: Supabase giữ dữ liệu + đăng nhập + phân quyền; Cloudflare chạy app và lưu file.** Bắt đầu giai đoạn 0 (mục 10).

## 1. Mục tiêu
Trang/dashboard nội bộ dành cho **nhà phân phối (NPP) của VIVE**: mỗi NPP đăng nhập, thấy sản phẩm mình phân phối, tồn kho tại các điểm bán của mình, số liệu bán và báo cáo; VIVE thấy toàn bộ mạng lưới.

Yêu cầu BOD:
1. **Tách biệt** với web khách VIVE (`viveshop.com.vn`): app riêng, đưa lên riêng, lỗi bên này không làm sập bên kia.
2. **Đồng bộ dữ liệu** với web VIVE: sản phẩm, giá, ảnh, mô tả, tồn dùng chung một nguồn, không nhập hai lần.
3. **Sau này nối với các agent có sẵn** để tự động: onboarding sản phẩm, gửi số liệu/báo cáo cho NPP, báo tồn kho, đưa thông tin sản phẩm đến ngay điểm bán của NPP.

## 2. Kiến trúc (BOD chốt 18/12)
| Phần | Đề xuất | Lý do |
|---|---|---|
| Code | **Repo riêng** `minhduc1395/vive-distribution-hub`, cùng bộ công nghệ web VIVE (Next.js App Router, TypeScript, Tailwind, zod, Vitest, Playwright) | Tách hẳn quy trình merge và deploy; đội coder và Antigravity đã quen stack |
| Hosting | **Cloudflare Workers** (gói Workers Paid $5 đã mua), Worker `vive-hub`, chạy Next.js qua `@opennextjs/cloudflare`; tên miền con `hub.viveshop.com.vn` (DNS đã ở Cloudflare). Nếu OpenNext vướng thì quay về Cloud Run, dữ liệu không đổi | Deploy độc lập; tận dụng gói đã trả |
| File | **Cloudflare R2**, bucket `vive-hub-files`: Excel NPP tải lên, báo cáo PDF, tài liệu bán hàng; backup Supabase hằng đêm (`pg_dump`) | Không phí băng thông tải về; gói Supabase free không có backup hằng ngày |
| Việc định kỳ | Cloudflare Cron Triggers (gửi báo cáo, cảnh báo tồn, đẩy `su_kien_ra` sang n8n, backup); Queues khi cần | Thay Cloud Scheduler cho Hub |
| Database | **Cùng project Supabase** `dsrejhghgbvnwgxpdhee`, dữ liệu NPP nằm trong **schema riêng `npp`**. App gọi qua `@supabase/supabase-js` (REST, RLS theo phiên người dùng); Hyperdrive chỉ thêm khi báo cáo nặng | Đồng bộ tức thì, không cần job sync; web khách không đọc được schema `npp`. Supabase free đủ (DB 19 MB/500 MB, 18/12); lên Pro $25 khi có NPP thật nhập đơn, tồn |
| Migration | Mọi migration (cả `npp`) vẫn nằm trong repo `vive-swipe` `supabase/migrations/`, WEB viết và áp | Một project, một lịch sử migration |
| Dữ liệu dùng chung | Hub chỉ **đọc** sản phẩm qua view `npp.san_pham` (dựng trên `public.san_pham`, chỉ cột cần thiết). Không ghi vào `public.*` | Một nguồn sự thật cho sản phẩm; web khách không bị ảnh hưởng |
| Đăng nhập | Supabase Auth email (mã OTP qua email hoặc mật khẩu), vai trò trong `npp.thanh_vien` | Không dùng anonymous; mỗi người gắn đúng 1 NPP |
| Phân quyền | RLS theo `nha_phan_phoi_id`: NPP chỉ thấy dữ liệu của mình; vai trò `vive_quan_tri` thấy tất cả | Nhiều NPP dùng chung 1 app an toàn |
| Agent | Bảng hàng đợi sự kiện `npp.su_kien_ra` + webhook có chữ ký gửi sang n8n; agent ghi ngược qua RPC có kiểm quyền | Một cửa vào/ra cho mọi agent, dễ thêm agent mới |

Đã cân nhắc và bỏ (18/12): (1) project Supabase riêng, đồng bộ bằng n8n: trễ, thêm job; (2) thay Supabase bằng Cloudflare D1: mất đồng bộ với web, không có sẵn Auth và RLS, phải viết lại phân quyền.

```
 web khách (vive-swipe, Cloud Run)   Distribution Hub (vive-hub, Cloudflare Workers + R2)
        │ đọc/ghi public.*                │ đọc npp.san_pham (view), ghi npp.*
        └──────────── Supabase (1 project) ───────────┘
                               │ npp.su_kien_ra (outbox)
                               ▼
              n8n / Colab / Antigravity agent  ──► email, Zalo, Drive, Sheet
```

## 3. Dữ liệu (bản nháp, WEB viết migration ở giai đoạn 0)
```sql
create schema npp;
npp.nha_phan_phoi   (id, ten, ma, ma_so_thue, khu_vuc, lien_he, trang_thai, tao_luc)
npp.diem_ban        (id, nha_phan_phoi_id, ten, dia_chi, loai, ma_diem /* dùng trong QR */, trang_thai)
npp.thanh_vien      (user_id → auth.users, nha_phan_phoi_id, vai_tro: 'chu_npp'|'nhan_vien_npp'|'vive_quan_tri')
npp.danh_muc_npp    (nha_phan_phoi_id, san_pham_id, gia_si, chiet_khau, bat_dau, ket_thuc, trang_thai)  -- SKU NPP được phân phối
npp.onboarding      (nha_phan_phoi_id, san_pham_id, buoc, trang_thai, han, nguoi_lam, ghi_chu)          -- checklist từng SKU
npp.tai_lieu        (san_pham_id, loai: 'anh'|'video'|'huong_dan_ban'|'cong_bo'|'dao_tao', url, ngon_ngu, duyet)
npp.ton_kho         (diem_ban_id, san_pham_id, so_luong, nguon: 'tay'|'excel'|'agent'|'pos', cap_nhat_luc)
npp.don_dat         (id, nha_phan_phoi_id, trang_thai, tong, tao_luc) + npp.don_dat_dong (san_pham_id, so_luong, gia_si)
npp.ban_ra          (diem_ban_id, san_pham_id, ngay, so_luong, doanh_thu, nguon)                         -- sell-out NPP báo
npp.bao_cao_gui     (id, nha_phan_phoi_id, loai, ky, kenh, trang_thai, url, gui_luc)
npp.su_kien_ra      (id, loai, nha_phan_phoi_id, du_lieu jsonb, trang_thai, so_lan_thu, tao_luc)          -- outbox cho agent
npp.quet_diem_ban   (ma_diem, san_pham_id, tao_luc)                                                      -- lượt quét QR tại điểm bán
```
Quy tắc: giá sỉ, chiết khấu chỉ lấy từ nguồn BOD duyệt (như `data/`), không gõ tay trên giao diện. Không đoán số liệu.

## 4. Chức năng theo giai đoạn
> **Thay bởi mục 12 (BOD 18/12).** Bảng dưới là bản nháp ban đầu (NPP có điểm bán riêng); giữ để tham khảo.

| GĐ | Nội dung | Kết quả nghiệm thu |
|---|---|---|
| 0. Nền | Repo, CI, Cloud Run `vive-hub`, schema `npp` + RLS, đăng nhập, mời thành viên NPP | 1 NPP thử đăng nhập, chỉ thấy dữ liệu của mình (có test RLS) |
| 1. Danh mục & onboarding | Danh mục SKU theo NPP (ảnh, mô tả, thành phần lấy từ web VIVE), giá sỉ; tài liệu bán hàng; checklist onboarding từng SKU (hồ sơ công bố, tem phụ, đào tạo, trưng bày) | VIVE gán SKU cho NPP → NPP thấy ngay, checklist tự tạo |
| 2. Tồn kho & đặt hàng | NPP báo tồn theo điểm bán: sửa tay, tải Excel, hoặc thả file lên Drive cho agent nhập; cảnh báo tồn thấp; đơn đặt hàng gửi VIVE | Tồn cập nhật được 3 cách; đơn đặt hàng tới được VIVE |
| 3. Số liệu & báo cáo | Dashboard: nhập từ VIVE (sell-in), bán ra (sell-out), tồn, vòng quay, top SKU; xuất PDF/Excel | NPP tự xem; VIVE xem toàn mạng lưới |
| 4. Tại điểm bán | QR theo điểm bán `/d/<ma_diem>/<ma_qr>`: thông tin sản phẩm (tái dùng nội dung trang `/q/` của web VIVE), đo lượt quét theo điểm bán; tài liệu đào tạo nhân viên NPP | Quét QR ở điểm bán ra đúng sản phẩm, lượt quét ghi theo điểm |
| 5. Agent | Nối n8n và agent sẵn có (mục 5) | Mỗi luồng tự chạy, lỗi báo về Discord/email |

## 5. Nối agent (giai đoạn 5, khung đặt sẵn từ giai đoạn 0)
Agent đang có trong hệ VIVE: n8n (đăng bài theo Lịch đăng FB/IG/Threads, ảnh App Ca lên Drive, "việc treo lâu" gửi Discord), Colab render ảnh/video (docs/09), Antigravity Media nhập liệu qua Drive (W047), Team Hub.

| Luồng tự động | Kích hoạt | Agent | Kết quả |
|---|---|---|---|
| Onboarding sản phẩm | sự kiện `sku.gan_npp` | n8n | Tạo checklist, gửi bộ tài liệu (ảnh, mô tả, hướng dẫn bán) cho NPP, nhắc việc trễ hạn |
| Gửi báo cáo định kỳ | lịch tuần/tháng | n8n | Sinh báo cáo từ view số liệu, gửi email (Zalo sau), ghi `bao_cao_gui` |
| Báo tồn kho | sự kiện `ton.thap` hoặc lịch hằng ngày | n8n | Cảnh báo NPP và sale VIVE, gợi ý số lượng đặt |
| Nhập tồn/bán ra từ file | file mới trong thư mục Drive của NPP | agent nhập liệu (kiểu W047) | Đọc Excel/ảnh phiếu, chuẩn hóa, ghi qua RPC, báo dòng lỗi |
| Thông tin sản phẩm mới tại điểm bán | sự kiện `san_pham.cap_nhat` từ web VIVE | n8n + Colab | Đẩy nội dung, ảnh/video mới cho NPP, cập nhật trang QR điểm bán |

Hợp đồng chung: agent nhận sự kiện qua webhook có chữ ký (khóa trong Secret Manager), ghi ngược qua RPC `npp.*` với khóa riêng từng agent, không dùng thẳng service role trong n8n nếu tránh được. Mọi lượt chạy ghi log; lỗi gửi Discord như workflow "việc treo lâu".

## 6. Giao việc (sau khi BOD chốt mục 9)
| Việc | Ai | Ghi chú |
|---|---|---|
| Tạo repo, Worker `vive-hub`, R2, tên miền con, khóa bí mật Worker | Chủ dự án (tài khoản) + WEB hướng dẫn | Mục 10 |
| Migration schema `npp`, RLS, view `npp.san_pham`, test RLS | WEB (Claude) | Theo vai trò Lead: migration và bảo mật do WEB giữ |
| Khung app: đăng nhập, layout dashboard, chọn NPP, CI | Antigravity (task W) | Việc lõi, giao trước |
| Danh mục & onboarding (GĐ1) | Antigravity (BOD 18/12): W093 mẫu gộp + phiếu gửi, W094 KiotViet + Hiệu quả | Schema GĐ1 đã áp 18/12 (mục 11.4) |
| Tồn kho & đặt hàng (GĐ2) | Antigravity | |
| Báo cáo (GĐ3) | Đội coder | |
| QR điểm bán (GĐ4) | Đội coder | Tái dùng nội dung trang `/q/` |
| Luồng n8n (GĐ5) | WEB dựng workflow n8n, đội coder viết RPC | |

## 7. Ước lượng
GĐ0 ~1 tuần (phụ thuộc tài khoản Cloud Run, tên miền), GĐ1–2 ~2 tuần, GĐ3–4 ~2 tuần, GĐ5 nối dần từng luồng. Bản dùng được cho NPP thử nghiệm (GĐ0–2): khoảng 3 tuần sau khi BOD chốt.

## 8. Rủi ro
- **Lộ dữ liệu giữa các NPP**: bắt buộc RLS + test tự động cho từng bảng trước khi mở cho NPP thật.
- **Đụng web khách** do dùng chung Supabase: hub không ghi `public.*`; migration hub chỉ trong schema `npp`; WEB duyệt mọi migration.
- **Số liệu sai do nhập tay**: mỗi số tồn/bán ra ghi `nguon` và người nhập; agent chỉ ghi qua RPC có kiểm dữ liệu.
- **Giá sỉ lộ ra web khách**: giá sỉ chỉ ở `npp.danh_muc_npp`, không bao giờ trong `public.*`.

## 9. BOD cần chốt (câu 1–6 đã chốt 18/12; còn 7–8)
1. ~~Kiến trúc~~: đã chốt repo riêng + Cloudflare Workers/R2 + cùng Supabase, schema `npp`.
2. ~~NPP là ai~~ (BOD 18/12): đơn vị phân phối hàng vào cửa hàng VIVE (nguồn hàng của VIVE).
3. ~~Nguồn thông tin, giá~~ (BOD 18/12): NPP tự tải lên Hub theo mẫu. Gộp mẫu F02 (thông tin sản phẩm) và F03 (số lượng hàng) thành **một mẫu**, khóa chung là **barcode**, để NPP không nhập trùng. Thông tin sản phẩm nhập trước; số lượng và giá được để trống, cập nhật sau bằng cách tải lại file (ô trống không ghi đè).
4. ~~Số liệu bán~~ (BOD 18/12): lấy từ KiotViet. Nhân viên VIVE tải file xuất từ KiotViet **mỗi tối**, gửi lên Hub ở màn quản trị theo mẫu cố định; Hub tự trích, khớp theo barcode, tạo số liệu cho tab **Hiệu quả (Performance)** của từng NPP.
5. ~~Sell-out~~: gộp vào câu 4 (số bán tại cửa hàng VIVE, nguồn KiotViet).
6. Kênh gửi báo cáo cho NPP: trước mắt NPP xem trên Hub; email/Zalo tự động để sau.
7. Tên miền con và tên hiển thị (ví dụ "VIVE Partner Hub", `hub.viveshop.com.vn`)?
8. Ngôn ngữ: chỉ tiếng Việt hay song ngữ như web khách? → **BOD 18/12: song ngữ, làm tiếng Việt trước** (xem 12.2).

## 10. Giai đoạn 0: trạng thái (cập nhật 18/12 tối)
| Việc | Ai | Trạng thái |
|---|---|---|
| Migration `20261218150000_npp_hub_nen` (schema `npp`: `nha_phan_phoi`, `diem_ban`, `thanh_vien`, `su_kien_ra`, view `npp.san_pham`, RLS, hàm `private.npp_*`) | WEB | **Đã áp** 18/12; test RLS 2 NPP (không thấy chéo, nhân viên không thêm điểm bán, không tự nâng quyền) đạt |
| Tạo repo `minhduc1395/vive-distribution-hub` (private) | Chủ dự án | **Xong** 18/12 |
| Supabase → Data API → Exposed schemas: thêm `npp` | WEB (qua Management API, token chủ dự án) | **Xong** 18/12; anon gọi `npp` bị chặn 42501 (đúng) |
| Supabase → Auth → Redirect URLs: thêm `https://hub.viveshop.com.vn/**` (`localhost:3000/**` đã có sẵn) | WEB | **Xong** 18/12 |
| Cloudflare: R2 bucket `vive-hub-files` (vùng ENAM); Worker `vive-hub`; custom domain `hub.viveshop.com.vn`; secret `SUPABASE_SERVICE_ROLE_KEY` | WEB | **Xong** 18/12; https://hub.viveshop.com.vn chạy (đăng nhập 200, `/` → `/dang-nhap`, noindex) |
| Deploy tự động khi merge main (GitHub Actions, secret `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) | Chủ dự án | Done 18/12 (chạy thử thành công). Dự phòng: `npm run deploy:nhung` |
| Migration `20261218170000_npp_hub_rpc` (RPC `npp.quyen_cua_toi`, `npp.ds_thanh_vien`, `npp.moi_thanh_vien`) | WEB | **Đã áp** 18/12, test đạt |
| Khung app Hub (W092) | Claude (BOD 18/12 bảo tự làm) | **Done** 18/12: PR #1–#3 đã merge và deploy; chủ dự án đăng nhập thật thành công |
| Quyền quản trị Hub cho chủ dự án | WEB | Có sẵn: tài khoản là `quan_tri` ở `public.nhan_vien` nên `private.npp_la_vive_quan_tri()` trả true |

**Ghi chú bảo mật:** khách web đăng nhập ẩn danh cũng mang vai trò `authenticated`, nhưng không có dòng `npp.thanh_vien` nên không thấy gì trong `npp`; view `npp.san_pham` chỉ lộ đúng các cột đã công khai ở `public.san_pham`. Không bao giờ đưa giá sỉ vào view này.

## 11. Giai đoạn 1: đặc tả (WEB viết 18/12, theo câu trả lời BOD mục 9)
Nguồn đã đọc trên Drive: mẫu F02 (`F02_DKG_Phieu-thong-tin-san-pham.xlsx`, PL01 đăng ký hàng gửi bán), mẫu F03 (`F03_HANSUNG_bien-ban-giao-nhan_15-12-2026_v2.xlsx`, biên bản giao nhận), file KiotViet "Chi tiết hóa đơn" (`KiotViet - Chi tiết hóa đơn 10-17.12.2026.xlsx`, thư mục "POS · Dữ liệu KiotViet").

### 11.1 Mẫu gộp F02 + F03 cho NPP (một file, một dòng = một barcode)
Phần đầu (một lần cho cả file, lấy từ đầu F02): tên NPP/nhãn, MST, người đại diện, số hợp đồng, tỷ lệ hoa hồng mặc định.
Cột bảng (bắt buộc in đậm):
| Nhóm | Cột | Lấy từ |
|---|---|---|
| Khóa | **Barcode** | F02 "Barcode" = F03 "Mã vạch" |
| Thông tin (nhập trước) | Mã SKU của nhãn, **Tên sản phẩm (VN)**, Tên sản phẩm (EN), **Quy cách / dung tích**, **ĐVT**, Số tiếp nhận Phiếu công bố mỹ phẩm, Nhãn phụ tiếng Việt (có/không), Thương hiệu | F02 |
| Giá (nhập sau được) | Giá bán lẻ đã VAT, Thuế suất GTGT, Tỷ lệ hoa hồng (trống = mặc định phần đầu) | F02. Giá chưa VAT, hoa hồng/đv, thanh toán về nhãn/đv: **Hub tự tính**, không cho nhập |
| Lô hàng (nhập sau được) | Số lô, Hạn sử dụng, Số lượng gửi | F02 "Số lượng gửi" = F03 "SL theo phiếu" |
| Bỏ khỏi mẫu NPP | STT, Tổng giá trị; Mã POS VIVE, SL thực nhận, Đạt/Không đạt, Lý do, Tester | Mã POS do VIVE gán; phần kiểm nhận do nhân viên VIVE nhập trên Hub khi nhận hàng (thay F03 giấy) |

Quy tắc tải lên:
- Upsert theo barcode trong phạm vi NPP. Ô trống **không** ghi đè giá trị cũ. Tải lại cùng file không tạo trùng.
- Barcode: chỉ số, 8/12/13/14 ký tự, kiểm số kiểm tra (GS1). Excel hay làm mất số 0 đầu và đổi sang dạng `8.8E+12`: đọc ô dạng text, báo lỗi dòng nếu sai.
- Một barcode đã thuộc NPP khác: không ghi, báo xung đột cho quản trị VIVE.
- Trước khi ghi: màn xem trước (dòng mới, dòng đổi, dòng lỗi kèm lý do). Ghi theo lô (một lần tải = một bản ghi `lan_tai_len`, lưu file gốc vào R2).
- Số lượng/lô gửi tạo **phiếu gửi hàng** (một lần gửi), không cộng dồn vào thông tin sản phẩm; nhân viên VIVE xác nhận SL thực nhận/đạt trên phiếu.

### 11.2 Số bán từ KiotViet (nhân viên VIVE tải mỗi tối)
File: KiotViet → Hóa đơn → Xuất file **Chi tiết hóa đơn** (.xlsx, dòng = một mặt hàng trong một hóa đơn).
Cột dùng: Mã hóa đơn, Thời gian, Trạng thái, Mã trả hàng, Chi nhánh, Mã hàng, Mã vạch, Tên hàng, Thương hiệu, ĐVT, Số lượng, Đơn giá, Giảm giá, Giá bán, Thành tiền.
**Không đọc, không lưu** cột khách hàng (Mã/Tên khách, Email, Điện thoại, Địa chỉ, Ngày sinh, Người nhận…): bỏ ngay khi đọc file.
Quy tắc:
- Khớp sản phẩm theo **Mã vạch**; dòng không có mã vạch (combo `CB_…`, gói dịch vụ) khớp theo **Mã hàng** qua bảng ánh xạ do quản trị VIVE gán (combo → các barcode thành phần, có số lượng).
- Gán NPP theo sản phẩm đã khớp; cột "Thương hiệu" của KiotViet chỉ để gợi ý khi chưa khớp.
- Chỉ tính hóa đơn "Hoàn thành". Hóa đơn sửa có hậu tố `.01`, `.02` thay bản trước cùng gốc. Dòng có "Mã trả hàng" ghi nhận là trả.
- Tải trùng khoảng ngày: upsert theo (mã hóa đơn gốc, mã hàng, thứ tự dòng), không cộng hai lần.
- Sau mỗi lần tải: báo cáo dòng chưa khớp (mã vạch lạ) để quản trị gán.

### 11.3 Tab Hiệu quả (NPP xem)
Theo NPP đang chọn, lọc khoảng ngày (mặc định 7 ngày, có 30 ngày, tháng này):
- Doanh thu (Thành tiền), số lượng bán, số hóa đơn có hàng của NPP.
- Bảng theo sản phẩm: SL bán, doanh thu, giá bán TB, hoa hồng VIVE và tiền về NPP (theo giá/tỷ lệ đã khai ở 11.1).
- Biểu đồ doanh thu theo ngày.
- Tồn ước tính = SL đạt đã nhận − SL bán (chỉ khi có phiếu gửi hàng); cảnh báo sắp hết.
- NPP **không** thấy mã hóa đơn, giờ bán chi tiết từng khách, hay số của NPP khác.

### 11.4 Dữ liệu (WEB viết migration)
`npp.san_pham_npp` (barcode, NPP, thông tin 11.1, giá), `npp.lan_tai_len` (loại: san_pham/kiotviet, người tải, file R2, tổng/lỗi), `npp.phieu_gui` + `npp.phieu_gui_dong` (lô, HSD, SL gửi, SL nhận, đạt, lỗi), `npp.ban_hang_dong` (từ KiotViet, không cột khách), `npp.ma_hang_anh_xa` (mã hàng KiotViet → barcode, hệ số). RLS: NPP chỉ đọc dòng của mình; ghi số bán và ánh xạ chỉ quản trị VIVE.

## 12. Cấu trúc chức năng cho NPP (BOD 18/12)
BOD chốt 7 mục cho NPP. Tên mục (menu) và nội dung:

| # | Tên trên menu | Nội dung chính | Trạng thái |
|---|---|---|---|
| 1 | **Tổng quan** | Doanh thu 7 ngày, sản phẩm bán chạy, tồn sắp hết, phiếu gửi chờ nhận, việc cần làm (giấy tờ sắp hết hạn, đối soát chờ xác nhận, yêu cầu hỗ trợ đang mở) | Có khung (W092), bổ sung dần theo từng mục |
| 2 | **Sản phẩm & Giao nhận** | Danh mục sản phẩm đã khai (mẫu gộp F02+F03), tải lên/cập nhật, phiếu gửi hàng, biên bản nhận hàng, tồn tại VIVE | W093 (đang giao) |
| 3 | **Chương trình khuyến mãi** | Chương trình đang chạy và sắp chạy có sản phẩm của NPP; đăng ký/đề xuất chương trình; kết quả từng chương trình | Kế hoạch GĐ3 |
| 4 | **Doanh thu & Đối soát** | Hiệu quả bán hàng (W094); đối soát tháng: bảng kê bán, hoa hồng VIVE, số tiền thanh toán, xác nhận hai bên, xuất PDF/Excel | W094 + GĐ2 |
| 5 | **Hồ sơ & Chứng từ** | Hợp đồng, phụ lục, giấy phép kinh doanh, phiếu công bố mỹ phẩm theo sản phẩm, CO/CQ, biên bản giao nhận, biên bản đối soát; hạn hiệu lực và nhắc gia hạn | Kế hoạch GĐ2 |
| 6 | **Biểu mẫu** | Mẫu khai sản phẩm (F02+F03 gộp), mẫu hợp đồng, quy định trưng bày, hướng dẫn tem phụ; mỗi mẫu có số phiên bản và ngày ban hành | Kế hoạch GĐ2 (mẫu sản phẩm có từ W093) |
| 7 | **Trung tâm hỗ trợ** | Câu hỏi thường gặp, đầu mối phụ trách của VIVE, gửi yêu cầu hỗ trợ theo loại (sản phẩm, giao nhận, đối soát, khuyến mãi, khác) và theo dõi trạng thái | Kế hoạch GĐ4 |

Menu phụ (chỉ quản trị VIVE): **Quản trị** (nhà phân phối, thành viên, nhập KiotViet, ánh xạ mã hàng, duyệt đề xuất khuyến mãi, xử lý yêu cầu hỗ trợ). Màn **Điểm bán** của GĐ0 ẩn khỏi menu NPP (mô hình mới: NPP cấp hàng cho cửa hàng VIVE, không quản lý điểm bán riêng); bảng `npp.diem_ban` giữ lại.

### 12.1 Lộ trình
| GĐ | Nội dung | Giao | Nghiệm thu |
|---|---|---|---|
| 1 (đang làm) | Menu 7 mục (mục chưa làm hiện trang "Đang phát triển"), Sản phẩm & Giao nhận (W093), Doanh thu: hiệu quả bán hàng (W094) | Antigravity | NPP khai sản phẩm bằng 1 file; VIVE nhận hàng trên Hub; NPP xem doanh thu từ KiotViet |
| 2 | Đối soát tháng (mục 4); Hồ sơ & Chứng từ (mục 5); Biểu mẫu (mục 6). Dùng chung kho tài liệu R2 + bảng `npp.tai_lieu` | WEB viết schema; Antigravity làm app | Cuối tháng Hub tự lập bảng đối soát, hai bên xác nhận, xuất PDF; NPP và VIVE trao đổi giấy tờ trên Hub, có nhắc hết hạn |
| 3 | Chương trình khuyến mãi (mục 3): đọc chương trình từ `public.deal` (nguồn `data/deals.yaml`), lọc theo sản phẩm của NPP; NPP gửi đề xuất → quản trị duyệt → WEB đưa vào `data/deals.yaml`; báo cáo doanh thu trong và ngoài thời gian chương trình | WEB (view + đồng bộ), Antigravity (app) | NPP thấy đúng chương trình có hàng mình; đề xuất đi tới VIVE và có kết quả |
| 4 | Trung tâm hỗ trợ (mục 7): FAQ, yêu cầu hỗ trợ có trạng thái, email báo cho VIVE và NPP; Tổng quan đầy đủ việc cần làm | Antigravity | Yêu cầu tạo, trả lời, đóng được; hai bên nhận email |
| 5 | Agent: email báo cáo tuần cho NPP, nhắc giấy tờ hết hạn, nhắc đối soát, đọc file KiotViet từ Drive thay tải tay | WEB + n8n | Mỗi luồng tự chạy, lỗi báo về Discord |

### 12.2 BOD chốt (18/12)
**Đối soát (mục 4, GĐ2)**
- Chốt sổ ngày cuối cùng mỗi tháng (giờ Việt Nam). Ngày 1 tháng sau Hub tự lập bảng kê doanh thu tháng trước cho từng NPP.
- Hoa hồng VIVE tính trên **giá chưa VAT**. Thanh toán NPP = doanh thu chưa VAT − hoa hồng.
- Bên VIVE xác nhận: **Đức và Thọ**, qua email. Luồng: Hub gửi email bảng kê (kèm PDF/Excel) → người xác nhận bấm link trong email → trạng thái `vive_da_xac_nhan` → NPP xác nhận trên Hub → `chot`. Có trạng thái `nha_phan_phoi_khieu_nai` kèm ghi chú. Email người xác nhận đặt trong cấu hình quản trị, không ghi cứng trong code.

**Khuyến mãi (mục 3, GĐ3)**
- NPP **được đề xuất** chương trình. Form có các ô chuẩn theo mẫu F09 (Phiếu phê duyệt giá khuyến mãi): sản phẩm, thời gian, cơ chế (giảm %, giá đồng giá, mua X tặng Y, combo), giá đề xuất, phần chi phí NPP chịu, ghi chú. NPP cũng có thể **viết tự do bằng lời**.
- Nút "Chuẩn hóa" dùng AI (Claude, gọi từ phía máy chủ) đổi lời viết tự do thành các ô chuẩn; NPP xem lại rồi mới gửi. AI không tự gửi.
- Giới hạn chống spam cho mỗi tài khoản: 5 lần chuẩn hóa đầu trong 5 phút chạy ngay; lần 6–10 phải chờ tăng dần (30 giây, 1, 2, 4, 8 phút); quá 10 lần thì khóa đến hết 5 phút. Đếm và kiểm ở máy chủ (bảng đếm trong Supabase), không tin phía trình duyệt.
- Quản trị VIVE duyệt hoặc trả lại kèm lý do. Đã duyệt thì WEB đưa vào `data/deals.yaml` (luồng giá hiện có). Làm tay trước, AI để bước sau trong GĐ3.

**Hồ sơ & Chứng từ (mục 5, GĐ2)** — theo bộ hồ sơ hướng dẫn nhãn hàng (Drive, F01 "Danh mục hồ sơ nhãn hàng"):
| Loại | Bắt buộc | Chiều |
|---|---|---|
| Hợp đồng, phụ lục hợp đồng | Có | Hai chiều (VIVE gửi, NPP gửi bản ký) |
| Giấy chứng nhận đăng ký doanh nghiệp | Có | NPP gửi |
| Thư ủy quyền / hợp đồng phân phối (nếu không phải nhà sản xuất) | Nếu có | NPP gửi |
| Phiếu công bố mỹ phẩm (từng sản phẩm) | Có | NPP gửi, gắn với sản phẩm |
| Chứng từ nhập khẩu theo lô (tờ khai, C/O, vận đơn) | Hàng nhập khẩu | NPP gửi, gắn với phiếu gửi |
| Bảng kê doanh thu (từ đối soát) | Có | Hub tự tạo |
| Hóa đơn GTGT (hóa đơn đỏ) | Có | Hai chiều theo kỳ đối soát |
| Thông tin tài khoản ngân hàng | Có | NPP gửi |
| Chính sách đổi trả, bảo hành | Nếu có | NPP gửi |
- Quản trị VIVE gửi được **bộ hồ sơ hướng dẫn** (F01–F09) cho từng NPP. Mỗi NPP có bảng kiểm "đã nộp / còn thiếu" theo danh sách trên.

**Hỗ trợ (mục 7, GĐ4)**
- NPP gửi tin nhắn trên Hub (có thể đính kèm file). Hệ thống gửi **email xác nhận đã nhận** cho NPP và email báo cho hộp thư VIVE.
- Quản trị VIVE phân công người phụ trách → người đó trả lời trên Hub → NPP nhận email báo có trả lời. Trạng thái: mới, đã phân công, đang xử lý, đã đóng.

**Ngôn ngữ**: song ngữ Việt/Anh, làm tiếng Việt trước. Từ GĐ1 để chữ giao diện trong một tệp từ điển (`vi`), GĐ4 thêm `en`.

**Để sau (BOD 19/12)**: hộp thư hỗ trợ riêng. Khi cần: tạo `support-npp@viveshop.com.vn` bằng Cloudflare Email Routing (chuyển về Gmail người phụ trách); gửi đi dùng Resend (tên miền đã xác minh). Trước đó, email báo yêu cầu hỗ trợ gửi về địa chỉ quản trị đặt trong cấu hình. Không đặt cam kết thời gian phản hồi (BOD 19/12).

### 12.3 Điều khoản hợp tác theo từng NPP (BOD 18/12)
Mỗi NPP có deal riêng theo hợp đồng (tỷ lệ hoa hồng, phí quản lý, chia chi phí khuyến mãi...). Nguyên tắc: **form chung cho mọi NPP, chỉ phần số liệu khác nhau**. Mọi phép tính (đối soát, hiệu quả, khuyến mãi) đọc số từ điều khoản, không ghi cứng.

**Form "Điều khoản hợp tác"** (quản trị VIVE nhập, mỗi NPP một bộ, có hiệu lực theo thời gian):
| Ô | Kiểu | Mặc định |
|---|---|---|
| Số hợp đồng / phụ lục, file hợp đồng | chữ, liên kết mục Hồ sơ | |
| Hiệu lực từ ngày – đến ngày | ngày | |
| Tỷ lệ hoa hồng VIVE | % trên giá chưa VAT | ghi đè được theo từng sản phẩm (`san_pham_npp.ty_le_hoa_hong`) |
| Phí quản lý | hai phần cộng lại: số tiền cố định/tháng **và** % doanh thu chưa VAT (phần nào không có thì để 0) | 0 và 0% |
| Chi phí khuyến mãi | cách chia: "theo tỷ lệ hợp đồng" **hoặc** tỷ lệ NPP chịu riêng (%) | theo tỷ lệ hợp đồng |
| Phí khác (danh sách) | tên phí, cố định/%, giá trị, chu kỳ (một lần, tháng) | trống |
| Hạn thanh toán | số ngày sau chốt sổ | |
| Ghi chú điều khoản đặc biệt | chữ | |

- Có hiệu lực theo thời gian: sửa hợp đồng thì thêm bộ điều khoản mới với ngày bắt đầu; tháng nào đối soát dùng bộ còn hiệu lực trong tháng đó. Không sửa đè bộ cũ đã dùng để chốt sổ.
- NPP xem được điều khoản của mình (chỉ đọc). Chỉ quản trị VIVE sửa.
- Cột `nha_phan_phoi.ty_le_hoa_hong_mac_dinh` (GĐ1) chuyển thành bộ điều khoản đầu tiên khi làm GĐ2.

**Công thức đối soát tháng** (mỗi NPP):
1. Doanh thu chưa VAT = Σ doanh thu từng sản phẩm (KiotViet, đã trừ trả hàng) ÷ (1 + thuế GTGT).
2. Hoa hồng VIVE = Σ doanh thu chưa VAT từng sản phẩm × tỷ lệ hoa hồng (theo sản phẩm nếu có, không thì theo điều khoản).
3. Chi phí khuyến mãi: mặc định "theo tỷ lệ hợp đồng". Hoa hồng tính trên giá bán thực tế nên phần giảm giá đã tự chia theo đúng tỷ lệ, không cộng trừ thêm. Nếu hợp đồng ghi tỷ lệ riêng: điều chỉnh = phần giảm giá × (tỷ lệ NPP chịu theo hợp đồng − (1 − tỷ lệ hoa hồng)).
4. Phí quản lý = phí cố định tháng + doanh thu chưa VAT × % phí quản lý. Phí khác theo điều khoản.
5. **Thanh toán cho NPP = doanh thu chưa VAT − hoa hồng − phí quản lý − phí khác ± điều chỉnh khuyến mãi.** Bảng kê ghi rõ từng dòng và bộ điều khoản đã dùng.

**AI hỗ trợ nhân viên** (GĐ2, sau khi form tay chạy ổn): nhân viên tải file hợp đồng lên → AI đọc và điền sẵn các ô số liệu, kèm trích đoạn hợp đồng làm căn cứ cho từng ô → nhân viên kiểm tra, sửa, bấm lưu. AI không tự lưu. Dùng chung giới hạn lượt như nút "Chuẩn hóa" ở mục khuyến mãi.

## 13. Giao diện quản trị VIVE (đề xuất WEB 19/12; BOD chốt 13.7)

BOD 19/12: tài khoản quản trị và tài khoản NPP đang dùng chung giao diện; hai bên làm việc khác nhau nên cần giao diện khác nhau. Mục 12 là phía NPP. Mục này là phía VIVE.

### 13.1 Nguyên tắc
- **NPP nhìn theo "công ty mình"; VIVE nhìn theo "việc phải xử lý" của mọi NPP.** Quản trị mở Hub là thấy ngay hàng đợi việc, không phải chọn NPP trước.
- **Mọi thứ NPP gửi lên dùng chung một vòng duyệt:**
  Đã gửi → Đang xem → **Cần bổ sung** (VIVE ghi phản hồi, NPP sửa và gửi lại) → **Đạt** hoặc **Từ chối** (bắt buộc ghi lý do).
  - Giữ lịch sử từng lần gửi.
  - Phản hồi gắn được vào từng ô, từng dòng (ví dụ "dòng 3: số công bố hết hạn").
- **Mỗi thao tác của VIVE:**
  - ghi vào Nhật ký;
  - báo cho NPP bằng chuông thông báo trong Hub và email (bản nháp cho tới khi bật gửi thật).
- **Phân biệt giao diện:**
  - Quản trị có thanh bên màu tối và nhãn "VIVE nội bộ".
  - Có nút "Xem như NPP" (chỉ đọc) để kiểm tra NPP đang thấy gì.

### 13.2 Menu quản trị (8 mục)

**1. Hộp việc (trang chủ quản trị)**
- Hàng đợi chung của mọi NPP, gom theo loại, mỗi loại có số lượng và số ngày tồn:
  - sản phẩm chờ duyệt
  - phiếu gửi chờ nhận
  - hồ sơ chờ kiểm
  - đề xuất khuyến mãi chờ duyệt
  - bảng kê chờ xác nhận hoặc NPP khiếu nại
  - yêu cầu hỗ trợ chưa phân công
- Lọc theo NPP, loại việc, người phụ trách, quá hạn.
- Ô cảnh báo:
  - KiotViet chưa tải hôm nay
  - hồ sơ hết hạn trong 30 ngày
  - NPP thiếu hồ sơ bắt buộc

**2. Nhà phân phối**
- Danh sách: trạng thái, hồ sơ đủ hay thiếu, doanh thu tháng, số việc tồn.
- Trang chi tiết từng NPP gồm các tab:
  - Thông tin & thành viên
  - Điều khoản hợp tác
  - Sản phẩm
  - Giao nhận
  - Hồ sơ
  - Khuyến mãi
  - Đối soát
  - Hỗ trợ
  - Nhật ký (dòng thời gian mọi sự kiện)
- Có nút "Xem như NPP".

**3. Duyệt sản phẩm**
- Sản phẩm mới hoặc thay đổi từ file F02+F03 vào hàng chờ.
- So sánh cũ với mới, nhất là giá.
- Kiểm: barcode, số công bố, nhãn phụ, giá theo chính sách (F09).
- Thao tác: Đạt / Cần bổ sung (phản hồi theo dòng) / Từ chối.
- Chỉ sản phẩm Đạt mới được đưa vào phiếu gửi hàng.

**4. Nhận hàng (kiểm nhận)**
- Danh sách phiếu gửi đang chờ nhận.
- Màn kiểm nhận từng dòng: số nhận, số đạt, số lỗi kèm lý do và ảnh, số tester.
- Khi xong:
  - tự tạo **Biên bản giao nhận** PDF và gửi NPP;
  - NPP Xác nhận hoặc Phản hồi;
  - có chênh lệch thì tự mở yêu cầu hỗ trợ.

**5. Hồ sơ & Hợp đồng**
- Kiểm hồ sơ NPP gửi: Đạt / Cần bổ sung / Từ chối.
- **Gửi hợp đồng, phụ lục đã ký**:
  - VIVE tải bản đã ký lên;
  - NPP bấm "Đã nhận" (hoặc ký và gửi lại bản của mình).
- Gửi bộ hồ sơ hướng dẫn cho từng NPP.
- Theo dõi giấy tờ sắp hết hạn, nhắc NPP.

**6. Khuyến mãi**
- Hàng đợi đề xuất.
- Màn xem xét đặt đề xuất cạnh luật giá: giá sàn F09, biên lợi nhuận, trùng chương trình đang chạy.
- Thao tác: Duyệt / Yêu cầu chỉnh (NPP sửa, gửi lại, giữ các phiên bản) / Từ chối.
- Khi Duyệt: tạo nháp chương trình (`public.deal`) để đội khuyến mãi đưa lên web và POS.
- VIVE cũng **mời NPP tham gia** một chương trình của VIVE; NPP đồng ý hoặc từ chối phần chia chi phí.

**7. Doanh thu & Đối soát**
- Nhập KiotViet, ánh xạ mã hàng (đã có).
- Doanh thu theo từng NPP.
- **Lập bảng kê hàng loạt cuối tháng** cho mọi NPP, hiện trạng thái từng NPP.
- Đức và Thọ xác nhận.
- Xử lý khiếu nại: sửa dòng, ghi chú, lập lại bảng kê.
- Theo dõi hóa đơn đỏ NPP gửi và thanh toán (ngày trả, ủy nhiệm chi).

**8. Hỗ trợ**
- Hộp thư mọi yêu cầu.
- Phân công người xử lý.
- **Ghi chú nội bộ** (NPP không thấy).
- Mẫu trả lời nhanh, trạng thái.

**Cài đặt**
- Nhân viên VIVE và vai trò.
- Biểu mẫu.
- Người xác nhận đối soát.
- Hộp thư nháp và cấu hình email.

### 13.3 Vai trò trong VIVE (đề xuất)

| Vai trò | Thấy và làm |
|---|---|
| Quản trị | Tất cả |
| Kho | Nhận hàng, xem sản phẩm |
| Mua hàng / QA | Duyệt sản phẩm, Hồ sơ & Hợp đồng, Hỗ trợ |
| Kế toán | Doanh thu & Đối soát, hóa đơn, thanh toán |
| Marketing | Khuyến mãi |

Giai đoạn đầu chỉ dùng vai trò Quản trị; thêm các vai trò còn lại khi có người dùng thật.

### 13.4 Dữ liệu cần thêm (WEB viết migration)
- Trạng thái duyệt và phản hồi cho `san_pham_npp` và `tai_lieu`.
- Bảng `npp.phan_hoi` (phản hồi gắn vào đối tượng và dòng).
- `npp.nhat_ky` (nhật ký thao tác).
- `npp.thong_bao` (chuông thông báo cho NPP).
- Bảng xác nhận đã nhận hợp đồng.
- Biên bản giao nhận.
- Thanh toán đối soát.
- `npp.nhan_vien_vive` (vai trò nội bộ).

### 13.5 Lộ trình

| Bước | Nội dung |
|---|---|
| A1 | Tách giao diện quản trị và NPP, Hộp việc, trang NPP chi tiết, "Xem như NPP" |
| A2 | Vòng duyệt chung (Cần bổ sung, phản hồi, gửi lại) cho sản phẩm, hồ sơ, khuyến mãi; kiểm nhận có biên bản; chuông thông báo NPP |
| A3 | Gửi hợp đồng đã ký, đối soát hàng loạt, hóa đơn, thanh toán |
| A4 | Vai trò nội bộ, nhật ký đầy đủ, ghi chú nội bộ, mẫu trả lời |

### 13.6 Cần BOD chốt
1. Sản phẩm có phải được VIVE duyệt thì mới được gửi hàng không?
2. Kho có tài khoản riêng, chỉ thấy mục Nhận hàng không?
3. Hợp đồng đã ký: dùng bản scan PDF hay ký số?
4. Bảng kê: cần cả Đức **và** Thọ xác nhận, hay một trong hai là đủ?
5. Khuyến mãi được duyệt có tự tạo nháp chương trình trên web/POS không, hay chỉ báo cho đội khuyến mãi?

### 13.7 BOD chốt (19/12) — thay chỗ nào ở trên mâu thuẫn

1. **Sản phẩm không cần VIVE duyệt**, nhưng NPP phải khai đủ thông tin mới lưu được:
   - barcode;
   - tên tiếng Việt;
   - thương hiệu;
   - giấy công bố (số và file);
   - các mức giá;
   - nhãn phụ;
   - hạn sử dụng (thời hạn trên sản phẩm; hạn theo lô vẫn ghi ở phiếu gửi).

   Mục "Duyệt sản phẩm" đổi thành "Sản phẩm": tra cứu, xem thay đổi giá, lọc sản phẩm thiếu thông tin. Không có nút Đạt / Từ chối.
2. **Kho có tài khoản riêng**:
   - chỉ thấy mục Nhận & kiểm hàng;
   - có link thẳng sang app nhân viên (`/nhan-vien`), nơi nhân viên cập nhật hàng trên kệ hằng ngày và tồn kho định kỳ;
   - đối chiếu với số liệu POS kế toán gửi: Claude Code làm khi có yêu cầu, sau này gắn API AI hỗ trợ nhân viên báo cáo.

   Vai trò mới: `vive_kho`.
3. **Hợp đồng, phụ lục đã ký: bản scan PDF.** VIVE tải lên, NPP bấm "Đã nhận".
4. **Bảng kê: chỉ Thọ xác nhận.** Đức nhận file cuối (bản đã chốt) để theo dõi. Cấu hình có 2 ô:
   - "Người xác nhận đối soát";
   - "Người nhận bản chốt".
5. **Khuyến mãi được duyệt:** báo cho đội khuyến mãi. Đội lên kế hoạch thực hiện và đưa lên web sau khi được duyệt. Hub không tự tạo `public.deal`.
6. **Mọi thông tin NPP gửi lên đều báo cho các phòng ban (agent) qua Team Hub VIVE.**
   - Cách đi:
     1. Hub ghi sự kiện vào hàng chờ `npp.su_kien_ra`;
     2. bộ chuyển (n8n hoặc Worker chạy theo lịch) ghi dòng vào Team Hub, tab Nhật ký, Loại "NPP Hub", kèm link về Hub;
     3. agent phòng ban đọc như việc thường.
   - Phân phòng (đề xuất, chỉnh khi làm):

| Sự kiện | Gửi phòng |
|---|---|
| Sản phẩm mới, đổi giá | INV, SALE |
| Phiếu gửi hàng mới | INV (kho) |
| Kiểm nhận có chênh lệch | INV, SALE |
| Hồ sơ NPP gửi | LEG |
| Đề xuất khuyến mãi | SALE (đội khuyến mãi) |
| Bảng kê: NPP xác nhận hoặc khiếu nại, hóa đơn đỏ | DIR (Thọ) |
| Yêu cầu hỗ trợ mới | DIR (phân công) |

### 13.8 Việc tiếp theo
Task W096 gồm:
- tách giao diện quản trị và NPP;
- Hộp việc, trang chi tiết NPP;
- vai trò `vive_kho`;
- kiểm đủ thông tin sản phẩm khi NPP tải lên;
- bảng kê một người xác nhận và người nhận bản chốt;
- sự kiện gửi Team Hub.

Phần A2–A4 làm sau.

### 13.9 Đã làm (W096, 19/12)
- Vai trò `vive_kho` (Cài đặt → mời thành viên, vai trò "Kho VIVE", bỏ trống NPP). Kho chỉ thấy `/phieu-gui`, xác nhận nhận hàng qua RPC `npp.nhan_phieu_gui(p_id, p_dong, p_ghi_chu)`; lệch số lượng sinh sự kiện `phieu_gui.chenh_lech`.
- Quản trị: Hộp việc (trang chủ), `/nha-phan-phoi`, `/nha-phan-phoi/[id]`, "Xem như NPP" (cookie `hub_xem_npp`, 8 giờ, giao diện chỉ đọc).
- `san_pham_npp` thêm `gia_san`, `han_su_dung_thang`; file Excel 17 cột.
- `cau_hinh.nguoi_nhan_ban_chot`; `doi_soat_chuyen` từ chối `khong_phai_nguoi_xac_nhan` khi người xác nhận không nằm trong danh sách (danh sách rỗng: mọi quản trị).
- Chuyển sự kiện: trigger → `npp.su_kien_ra` (trừ NPP DEMO) → n8n "VIVE Hub NPP → Team Hub Nhật ký" gọi `public.npp_su_kien_nhan` / `public.npp_su_kien_xong` bằng khóa chuyển (DB chỉ giữ SHA-256 ở `private.npp_khoa_chuyen`). Sự kiện kẹt `dang_gui` quá 15 phút được thử lại, quá 5 lần chuyển `loi`. Đổi khóa: cập nhật hash trong DB và body 2 nút HTTP của workflow.
- Cần BOD/quản trị điền ở Cài đặt → Thư: email người xác nhận bảng kê (Thọ), email người nhận bản chốt (Đức).
- BOD 19/12 (bổ sung): chưa có nhân viên kho. Nhân viên trực trong `public.nhan_vien` đăng nhập Hub (OTP email) được giao diện Kho; chỉ xác nhận nhận hàng khi đang trong ca (`private.npp_dang_trong_ca()`, cùng luật `nguoiDangTrongCa` của app nhân viên, tách thế giới thật / thử). Ngoài ca: chỉ xem, RPC báo `ngoai_ca`. `quyen_cua_toi` thêm `kho_theo_ca`, `dang_trong_ca`.
- Cài đặt thử (19/12): người xác nhận bảng kê = BOD; người nhận bản chốt = `test@vive.vn`. Khi chạy thật đổi sang Thọ / Đức ở Cài đặt → Thư.

### 13.10 Doanh thu, đối soát, thẻ sản phẩm (BOD 19/12)
- Doanh thu: "Doanh thu về NPP" + ô "Doanh thu về NPP sau VAT (ước tính)" = tiền về × (1 + thuế suất sản phẩm). Bảng theo sản phẩm: SP, SL, giá bán lẻ, doanh thu, về NPP, về NPP sau VAT.
- Bảng kê đối soát theo thứ tự: Doanh thu (chưa VAT) → Hoa hồng VIVE (chưa VAT) → Phí quản lý → Phí khác → (Điều chỉnh KM, chỉ hiện khi ≠ 0) → Lợi nhuận chuyển cho NPP → VAT → Thanh toán cho NPP (sau VAT). VAT = lợi nhuận × thuế suất bình quân gia quyền của hàng bán (BOD xác nhận 19/12). `doi_soat` thêm `vat`, `thanh_toan_sau_vat`; chi tiết tách dòng hàng tặng (doanh thu 0đ) để NPP xuất hóa đơn. Migration `20261219140000_npp_hub_bang_ke_vat.sql`. Bảng kê đã lập giữ chi tiết cũ đến khi lập lại.
- Bỏ các chú thích nội bộ trên trang Điều khoản, Doanh thu, Đối soát.
- Thẻ sản phẩm: thu gọn mặc định (bấm để mở, bấm khoảng trống để thu), nút Sửa cuối hàng, mục Hình ảnh: link thư mục ảnh (`san_pham_npp.link_anh`) hoặc tải ảnh từ máy (`tai_lieu` loại `anh_san_pham`, gắn sản phẩm, file ở R2). Migration `20261219150000_npp_hub_anh_san_pham.sql`.
- Hồ sơ nhà cung cấp (19/12): `nha_phan_phoi` thêm `dia_chi`, `tai_khoan_ngan_hang` (migration `20261219160000_npp_hub_ho_so_ncc.sql`). WEB nhập 3 NCC thật theo HĐ trên Drive: HSE = Hansung VN (0318646268, HĐ nháp VKIS-HEV-121226), CELEB = Celeb Beauty (0318569729, HĐ nháp VKIS-BOP-121226, thông tin bên B lấy từ hóa đơn GTGT), SUNSNOW = DH-Sunsnow Trading (0110388811, theo HĐ JUNGSAEMMOOL đã ký 15/10–12/11, thông tin từ hóa đơn GTGT). Cả 3 hoa hồng 25% doanh thu thuần, thanh toán bù trừ 7 ngày làm việc sau khi nhận đủ hóa đơn.

- Nhập tay sản phẩm (19/12): tab "Nhập tay" (`/san-pham/them`) thêm từng sản phẩm không cần Excel; NPP tự thêm, quản trị VIVE chọn NPP để thêm hộ. Cùng luật kiểm như file (barcode GS1, đủ trường bắt buộc, giá sàn ≤ giá lẻ, barcode trùng NPP khác bị chặn).

### 13.11 Phiếu gửi & nhận (BOD 19/12)
- NCC tạo phiếu ngay trên Hub (`/phieu-gui/tao`): tìm, tích sản phẩm đủ thông tin bắt buộc, nhập SL (số lô, HSD tùy chọn), ngày gửi, số thùng, xác nhận 1 lần. Hub lưu phiếu, báo phòng INV (sự kiện `phieu_gui.moi` → Team Hub) và tự tải file Excel F03 đúng mẫu "Biên bản giao nhận hàng hóa (nhập kho)" để NCC in, ký, gửi kèm hàng. Vẫn tạo được phiếu bằng file Excel như cũ.
- Trạng thái: `cho_nhan` (chờ VIVE xác nhận) → `da_xac_nhan` (VIVE xác nhận đơn, RPC `npp.xac_nhan_phieu_gui`) → `da_nhan` (kiểm nhận, RPC `npp.nhan_phieu_gui`) hoặc `huy`. NCC sửa/hủy được khi VIVE chưa xác nhận. Quyền xác nhận và kiểm nhận: quản trị, `vive_kho`, nhân viên trực đang trong ca.
- Kiểm nhận: SL thực nhận, đạt, không đạt, lý do, tester; ảnh kiểm hàng không bắt buộc (bảng `npp.anh_kiem_hang`, file R2 `kiem-hang/<phiếu>/`, xem qua `/anh-kiem-hang/<id>` theo RLS). Xong kiểm nhận, Hub ghi thư kết quả cho chủ NCC (`thu_gui` loại `phieu_gui_ket_qua`, đang ở dạng nháp như các thư khác); NCC thấy kết quả + ảnh trên Hub, tải lại F03 có số thực nhận. Có chênh lệch thì báo INV, SALE như cũ.
- Phiếu có số tăng dần (`phieu_gui.so`, in "PG-000012"), thêm `so_thung`, `xac_nhan_boi`, `xac_nhan_luc`. Migration `20261219170000_npp_hub_phieu_gui_ncc.sql`.

### 13.12 Giá theo đợt gửi, lịch sử giá, danh mục gọn (BOD 19/12)
- Chỉ số đổi theo đợt (SL, giá bán, lô, HSD) nằm trên phiếu gửi. Mỗi dòng phiếu có `gia_ban_le_vat` của đợt, Hub tự điền theo đợt trước (SL đợt trước làm gợi ý), NCC sửa được. VIVE nhận hàng (`da_nhan`) thì giá đợt thành giá hiện tại của sản phẩm (trigger `phieu_gui_ap_gia`).
- Mọi lần đổi giá ghi vào `npp.gia_san_pham_lich_su` (nguồn: giá ban đầu, sửa tay/tải file, phiếu gửi; mốc ban đầu `-infinity` áp cho cả số bán cũ). Thẻ sản phẩm hiện "giá hiện tại theo phiếu PG-…" kèm lịch sử giá.
- Đối soát: phân bổ combo và giảm giá KM tính theo giá niêm yết **tại thời điểm bán** (`private.npp_gia_tai`), giá đổi trong tháng thì tách dòng chi tiết. Giá còn có thể đổi do KM theo thời điểm; doanh thu thật vẫn lấy từ KiotViet.
- Sản phẩm có thêm `han_cong_bo` (tùy chọn). Danh mục 1 dòng/sản phẩm; viền đỏ nhạt = thiếu thông tin hoặc công bố đã hết hạn, be = công bố hết hạn trong 90 ngày; lọc nhanh theo trạng thái. Không cần file giấy công bố, chỉ cần số công bố.
- Migration `20261219200000_npp_hub_gia_theo_dot.sql`.
