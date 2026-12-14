# colab: render ảnh và video theo lô trên Google Colab

Đặc tả: `docs/09-colab-render.md`. Gói module: `docs/modules/colab.md`.

## Mở notebook
Mở từ GitHub bằng Colab (đăng nhập tài khoản Google của BOD), rồi **Runtime > Run all**:

| Notebook | Máy | Link |
|---|---|---|
| 00 kiểm tra | CPU | https://colab.research.google.com/github/minhduc1395/vive-swipe/blob/main/colab/notebooks/00_kiem_tra.ipynb |
| 02 cắt clip | T4 | https://colab.research.google.com/github/minhduc1395/vive-swipe/blob/main/colab/notebooks/02_cat_clip.ipynb |

Notebook tự `git clone` repo vào `/content/vive-swipe` và cài `requirements-*.txt`. Không cần khóa: xác thực bằng `google.colab.auth.authenticate_user()`. Chạy xong lô: Runtime > Disconnect and delete runtime.

## Khung `vive_colab` (dùng cho mọi notebook)
```python
from vive_colab import khoi_dong, hang_doi
ctx = khoi_dong()                       # xác thực, đọc tab cau_hinh, font + logo vào /content/cache
for viec in hang_doi(ctx, "video"):     # Chờ render, hoặc Đang render quá 2 giờ; bỏ so_lan_chay ≥ 3
    with viec.chay():                   # lỗi: Lỗi + ghi_chu_loi (300 ký tự), sang dòng sau
        tep = dung_video(ctx, viec.dong)        # list[Path]; viec.dong là dict theo tên cột hàng 1
        viec.xong(tep, kenh_lich_dang="9x16")   # Drive 02/<ngày>/<tab>/, link, Xong, Lịch đăng
```
- `ctx.render`, `ctx.team_hub`: `sheet.Bang` (đọc theo tên cột, ghi theo lô `batchUpdate`, thử lại khi 429/5xx).
- `ctx.drive`: `drive.Drive` (tìm/tạo thư mục, `tai_len`, `tai_ve`, `tim_theo_ten`).
- `ctx.cau_hinh`: tab `cau_hinh` (cột A khóa, cột B giá trị) đè lên mặc định trong `cau_hinh.MAC_DINH`. Khóa khung dùng: `thu_muc_thanh_pham`, `thu_muc_cache`, `thu_muc_dau_vao`, `id_team_hub`, `tab_lich_dang`.
- `ctx.thu_muc_font`: `BeVietnamPro-Bold.ttf`, `BeVietnamPro-Medium.ttf`, `PlayfairDisplay-Italic[wght].ttf` (lần đầu tải Google Fonts rồi cất ở Drive `03/fonts`). `ctx.logo`: `vive-logo-chu.png`.
- Khung không tự xóa thư mục `/content/out`; mỗi notebook tự dọn thư mục ra của mình.

### Tên file thành phẩm
`<id>_<ti-le>_v<n>.<ext>`, `n` tăng nếu đã có tên đó trong thư mục. Khung đọc tỉ lệ từ tên file trên máy: đặt tên file ra có `9x16`, `4x5`, `1x1` (ví dụ `/content/out/V12_9x16.mp4`). Phần trước tỉ lệ bắt đầu bằng `id` thì giữ làm gốc (clip: `C3_c2_9x16.mp4` → `C3_c2_9x16_v1.mp4`). Không có tỉ lệ thì dùng `kenh_lich_dang`.

Lịch đăng nhận file đầu tiên có tỉ lệ đúng `kenh_lich_dang` và không phải phụ đề (`.srt`, `.ass`…). Luật ghi: `vive_colab/lich_dang.py` (docs/09 mục 4). Lý do không ghi (sai trạng thái, FB + Video, không thấy ID) nằm ở `ghi_chu_loi` của dòng VIVE Render, dòng vẫn `Xong`.

### Chạy lại
Dòng `Xong` bị bỏ qua. Muốn dựng lại: đặt `trang_thai = Chờ render`. Dòng lỗi 3 lần: sửa dòng, đặt `so_lan_chay = 0` và `Chờ render`.

## Notebook 02: cột tab `clip`
`id`, `video_nguon_link`, `so_clip` (mặc định 3), `do_dai_toi_da_giay` (45), `doan_chon` (`mm:ss-mm:ss;...`), `ngon_ngu_phu_de` (`vi`), `khung_mo` (`x` = video gốc ở giữa trên nền mờ), `lich_dang_id`, cùng các cột trạng thái chung `trang_thai`, `so_lan_chay`, `cap_nhat`, `link_thanh_pham`, `ghi_chu_loi`.

Mô hình `large-v3` (bản CTranslate2 `Systran/faster-whisper-large-v3`) lần đầu tải từ Hugging Face rồi cất ở Drive `03/whisper-large-v3`, các lần sau chép từ đó.

Phụ đề: Be Vietnam Pro 700, 68 px, chữ trắng viền `#2B2B2A` 4 px, karaoke `\k` (từ đã đọc chuyển `#E8D2CC`), tối đa 2 dòng × 28 ký tự, đáy ở y = 1500.

## Test
```bash
python -m pytest colab/tests -q     # Python 3.11, không GPU, không mạng (client Sheets/Drive giả)
python -m pyflakes colab
```
