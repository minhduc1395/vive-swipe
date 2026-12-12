# Hướng dẫn cho agent: đăng thông báo cho nhân viên VIVE

Dùng khi anh Đức (BOD) bảo "đăng thông báo cho nhân viên". Thông báo hiện ở app nhân viên VIVE (viveshop.com.vn/nhan-vien, tab Thông báo), có chấm đỏ báo bài chưa đọc và hiện ở màn Hôm nay. Web tự đọc bảng, không cần deploy.

## Nơi lưu
- Supabase, project **VIVE_APPS** (project id `dsrejhghgbvnwgxpdhee`), bảng `public.ca_thong_bao`.
- Ghi bằng công cụ Supabase (execute_sql). Không cần chạy migration.

## Cột
| Cột | Bắt buộc | Ý nghĩa |
|---|---|---|
| `tieu_de` | có | Tiêu đề ngắn, hiện ở danh sách |
| `noi_dung` | nên có | Nội dung viết Markdown (xem dưới) |
| `dang_luc` | không | Thời gian đăng. Trống = đăng ngay. Đặt giờ tương lai = hẹn đăng, tới giờ mới hiện |
| `loai` | không | `chung` (mặc định), `su_kien`, `khuyen_mai` |
| `ghim` | không | `true` = luôn nằm đầu bảng |
| `nhan` | không | Nhãn: `moi` (Mới, tự thôi hiện sau 3 ngày kể từ giờ đăng), `quan_trong` (Quan trọng, viền đỏ), `null` = không nhãn. Bài mới nên đặt `moi` |
| `hien_den` | không | Ngày cuối còn hiện (kiểu date, giờ VN). Trống = hiện mãi |
| `dang_dung` | không | `false` = ẩn bài |
| `tao_boi` | không | Tự điền quản trị chính (Minh Đức). Không cần ghi |
Không đụng: `id`, `tao_luc`, `cap_nhat_luc`, `hien_tu` (cột cũ, để trống).

## Giờ
Luôn ghi giờ Việt Nam kèm múi `+07:00`, ví dụ `'2026-12-14 08:00+07:00'`. Không ghi giờ trần không múi.

## Markdown được hỗ trợ
`# Tiêu đề`, `## Tiêu đề nhỏ`, `**đậm**`, `*nghiêng*`, `~~gạch ngang~~`, `++gạch chân++`, màu chữ `[chữ]{do}`, `` `mã` ``, `- danh sách`, `1. đánh số`, `> lưu ý`, `---` kẻ ngang, bảng `| a | b |` (dòng 2 là `|---|---|`), link `[chữ](https://...)` hoặc dán url trần. Xuống dòng giữ nguyên. HTML không chạy (hiện như chữ). Không có ảnh.
- Màu chữ chỉ nhận: `do` (đỏ), `cam`, `xanh` (xanh lá), `xanh-duong`, `tim`, `hong`, `xam`. Màu khác bị bỏ, chỉ giữ chữ. Lồng được: `[**Gấp**]{do}`.
- Lùi vào: thêm 2 dấu cách đầu dòng cho mỗi mức (tối đa 4 mức), dùng cho đoạn văn và mục danh sách. Vì vậy dòng thường không được thụt đầu dòng vô tình.
- Quản trị cũng sửa được ngay trên trang Thông báo (nút Sửa, thanh công cụ định dạng, xem trước); bản sửa ghi lại vào cùng cột `noi_dung` theo đúng cú pháp này.

Trong SQL dùng chuỗi `$md$ ... $md$` để khỏi phải thoát dấu nháy. Viết nội dung sát lề trái (không thụt cả khối), nếu không cả bài sẽ bị lùi vào.

## Đăng mới
```sql
insert into public.ca_thong_bao (tieu_de, noi_dung, loai, ghim, nhan, dang_luc, hien_den)
values (
  'Chính sách bonus giờ công mới',
  $md$
## Áp dụng từ 14/12
- Doanh thu 1 ca đạt **4.500.000đ**: thưởng [**2 giờ công**]{do}.
  - Tính ++cho từng người++, không gộp ca.

> Hỏi thêm quản lý nếu chưa rõ.
$md$,
  'chung',      -- chung | su_kien | khuyen_mai
  true,         -- ghim
  'moi',        -- nhãn: 'moi' | 'quan_trong' | null
  now(),        -- hoặc '2026-12-14 08:00+07:00' để hẹn giờ
  null          -- hoặc '2026-12-31' để tự ẩn sau ngày này
)
returning id, tieu_de, dang_luc;
```

## Sửa, ẩn, hiện lại
```sql
update public.ca_thong_bao set noi_dung = $md$...$md$, cap_nhat_luc = now() where id = 12;
update public.ca_thong_bao set dang_dung = false, cap_nhat_luc = now() where id = 12;  -- ẩn
update public.ca_thong_bao set dang_dung = true,  cap_nhat_luc = now() where id = 12;  -- hiện lại
update public.ca_thong_bao set ghim = false, cap_nhat_luc = now() where id = 12;       -- bỏ ghim
update public.ca_thong_bao set nhan = 'quan_trong', cap_nhat_luc = now() where id = 12; -- nhãn Quan trọng (null = bỏ nhãn)
```
Không xoá dòng (DELETE): muốn gỡ thì ẩn. Xoá chỉ khi anh Đức đồng ý rõ.

## Xem lại
```sql
select id, tieu_de, loai, nhan, ghim, dang_dung, dang_luc at time zone 'Asia/Ho_Chi_Minh' as dang_luc_vn, hien_den
from public.ca_thong_bao order by dang_luc desc limit 20;
```

## Quy tắc
- Chỉ đăng khi anh Đức (BOD) yêu cầu. Nội dung theo đúng lời anh; chỗ nào chưa rõ (số tiền, ngày áp dụng) thì hỏi lại trước.
- Sau khi đăng: đọc lại dòng vừa ghi, báo anh id, tiêu đề, giờ đăng (giờ VN). Ghi 1 dòng tab Nhật ký của Team Hub (Loại "Thông báo", Đến "Tất cả", nội dung: tiêu đề + id).
- Nhân viên đọc được mọi thông báo đang hiện: không đưa số điện thoại cá nhân, lương riêng từng người, mật khẩu.
