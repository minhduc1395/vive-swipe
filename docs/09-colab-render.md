# 09 · Colab render: ảnh và video mạng xã hội theo lô

Cập nhật 13/12/2026. Nguồn: BOD 13/12 (QD-BOD-123, Team Hub WEB-025). Người giữ đặc tả: WEB.

## 1. Mục tiêu
Dùng Google Colab (có kèm gói Google One AI Pro của BOD) làm máy chạy theo lô, không chạy 24/7:
1. **Video hàng loạt:** ảnh sản phẩm thật + giọng đọc tiếng Việt + chữ trên hình + hiệu ứng zoom/trượt (Ken Burns).
2. **Cắt clip dọc có phụ đề:** video dài → Whisper bóc băng → nhiều clip 9:16 có phụ đề đốt cứng theo font, màu VIVE.
3. **Hậu kỳ ảnh hàng loạt:** tách nền, đóng khung, chèn logo, upscale nền.
4. **Bối cảnh AI (ComfyUI):** AI dựng nền và bối cảnh theo concept, rồi dán ảnh sản phẩm thật lên trên.

Nguyên tắc: Colab không phải máy chủ. Người bấm **Run all** khi đủ lô (20–50 dòng). Mọi trạng thái nằm trên Sheet, nên rớt máy thì chạy lại, dòng đã xong được bỏ qua.

## 2. Quyết định BOD 13/12 (QD-BOD-123)
| Mục | Chốt | Hệ quả |
|---|---|---|
| Nơi để thành phẩm | **Chỉ Google Drive** | Không ghi bucket `media` hay bảng `public.media` của Supabase. Chỉ **đọc** ảnh tách nền thật từ URL công khai của bucket |
| Giọng đọc | **Edge-TTS** (`vi-VN-HoaiMyNeural` nữ, `vi-VN-NamMinhNeural` nam) | Không cần khóa. Đây là dịch vụ không chính thức: có thể lỗi hoặc bị giới hạn, nên notebook phải thử lại và báo lỗi rõ |
| Duyệt | **BOD duyệt trên dashboard VIVE Điều hành, mục Duyệt bài** | Colab không tự đặt "Đã duyệt". Thành phẩm vào tab Lịch đăng ở trạng thái `Chờ BOD` |
| Nhạc nền | **Thư viện nhạc thương mại của TikTok (CML)** | Nhạc CML chỉ thêm được trong app TikTok (và nhạc trong app Instagram/Facebook) lúc đăng. Colab **không** ghép nhạc vào file: xuất bản chỉ có giọng đọc, người đăng thêm nhạc trong app. Vì vậy video vẫn đăng tay (n8n FB/IG hiện chỉ tự đăng bài `Loại = Ảnh`) |

Luật cũ vẫn giữ (docs/06 mục 3, W087): ảnh sản phẩm luôn là ảnh thật. AI chỉ làm nền, bối cảnh, đạo cụ. **Không** dùng ControlNet, IP-Adapter, IC-Light hay img2img để vẽ lại chai, hộp, nhãn, chữ, màu sản phẩm. Upscale AI chỉ áp cho nền; ảnh sản phẩm chỉ được thu phóng thường.

## 3. Hạ tầng (WEB tạo 13/12)
| Thứ | Ở đâu |
|---|---|
| Thư mục gốc | Drive `Her Bazaar Pop up/WEB · Colab render` (id `1arpErLnzJRTIwQIQFn3hD62IC6QnkNbe`) |
| Đầu vào | `01 Đầu vào (ảnh, video dài, nhạc tạm)` (id `1CSOoLW0CgjwcHBqxYgwjPjamHgmKwa_x`) |
| Thành phẩm | `02 Thành phẩm` (id `1ErY3CfgXjx3teJRT4HkAGLWr_BJwsfIl`), con: `<YYYY-MM-DD>/<tab>/<id>_<ti-le>_v<n>.<ext>` |
| Cache mô hình, font | `03 Mô hình và font (cache, không xóa)` (id `1SNctVvFRJPN32u_EdARDMFnuICosZ5vF`) |
| Hàng đợi | Sheet **VIVE Render (hàng đợi Colab)** `19uMa9UC2dcr4Htdmo8mR3I9QF_GuFbmb4SYwyg2xY-M`, tab `video`, `clip`, `anh`, `boi_canh`, `cau_hinh`, `huong_dan` |
| Lịch đăng | Team Hub `1Bmrf_QSGPGAQSSUZLB62jgJdFnQPTmlanMYyPrNN1X8`, tab `Lịch đăng` |
| Code | repo `colab/` (module `colab`, docs/modules/colab.md). Notebook mở từ GitHub bằng Colab |

Tài khoản: Colab chạy bằng tài khoản Google của BOD (chủ Drive Her Bazaar, có gói AI Pro). Xác thực bằng `google.colab.auth.authenticate_user()`, rồi gọi Sheets và Drive API bằng chính quyền đó. **Không cần khóa bí mật nào.** Nếu sau này cần khóa thì cất trong Colab Secrets, không ghi vào notebook hay Sheet.

## 4. Luồng chạy
```
MKT/DES ghi dòng vào VIVE Render (trang_thai = Chờ render, lich_dang_id = FB-/IG-/TT-xxx)
        │  (đủ lô: BOD hoặc người được giao mở notebook, Run all)
        ▼
Colab: đọc dòng Chờ render → Đang render → dựng → tải lên Drive 02 Thành phẩm
        → ghi link_thanh_pham, Xong (hoặc Lỗi + ghi_chu_loi)
        → nếu có lich_dang_id: Lịch đăng cột "Link file Drive" = link, "Trạng thái" = Chờ BOD,
          thêm "Colab <giờ>: <id>" vào "Ghi chú / Lỗi"
        ▼
BOD duyệt trên dashboard (Đã duyệt / Cần sửa)
        ▼
Ảnh: n8n "VIVE dang bai Facebook/Instagram theo Lich dang" tự đăng như hiện nay.
Video: đăng tay trong app (thêm nhạc CML / nhạc trong app), rồi ghi "Đã đăng" + link bài.
```
Lưu ý (WEB đọc workflow n8n 13/12): n8n Instagram chỉ tự đăng `Loại = Ảnh`. n8n Facebook tự đăng `Loại = Video` (đúng chữ này, không có nhạc) và coi mọi loại khác không phải "Ảnh" là **bài chữ**. Vì vậy một dòng kênh FB có `Loại = Video 9:16` mà ở trạng thái Đã duyệt sẽ bị đăng thành bài chữ, không kèm video. Hiện chưa có dòng FB nào như vậy (9 dòng video đều kênh TT). Luật cho tới khi DIR sửa workflow FB (bỏ qua loại bắt đầu bằng "Video "): khung Colab **không ghi** vào dòng Lịch đăng có `Kênh` chứa FB mà `Loại` bắt đầu bằng "Video"; link chỉ nằm trong VIVE Render và báo lỗi "chờ sửa n8n FB" ở `ghi_chu_loi`.
Luật ghi Lịch đăng (tab của MKT, MKT đồng ý trước khi bật):
- Chỉ ghi khi dòng Lịch đăng đang `Chờ render` hoặc `Cần sửa`. **Không bao giờ** chạm dòng `Đã duyệt`, `Đã đăng`, `Hủy`, `Lỗi`.
- Chỉ ghi 3 cột: `Link file Drive`, `Trạng thái`, `Ghi chú / Lỗi` (thêm vào cuối, không xóa chữ cũ).
- Một dòng VIVE Render ra nhiều file (ví dụ 9:16 và 4:5) thì chỉ file đúng kênh của `lich_dang_id` vào Lịch đăng; các file khác nằm trong `link_thanh_pham` (cách nhau ` ; `).

Trạng thái trong VIVE Render: `Chờ render · Đang render · Xong · Lỗi · Hủy`. Dòng `Đang render` quá 2 giờ được coi như rớt máy và chạy lại. Lỗi 3 lần (`so_lan_chay ≥ 3`) thì bỏ qua cho tới khi người sửa dòng và đặt lại `Chờ render`.

## 5. Khung chung `colab/vive_colab/` (giao đội coder, job J1)
Mọi notebook dùng chung khung này. Giao diện cố định để Media viết song song:
```python
from vive_colab import khoi_dong, hang_doi
ctx = khoi_dong()                    # xác thực, đọc tab cau_hinh, chép font + mô hình từ Drive cache vào /content/cache
for viec in hang_doi(ctx, "video"):  # chỉ dòng Chờ render (và Đang render quá 2 giờ); tự ghi Đang render, so_lan_chay += 1
    with viec.chay():                # lỗi trong khối: ghi Lỗi + ghi_chu_loi (300 ký tự), sang dòng sau, không dừng cả lô
        tep = dung_video(ctx, viec.dong)        # trả list Path trong /content/out
        viec.xong(tep, kenh_lich_dang="9x16")   # tải lên Drive, ghi link, Xong, cập nhật Lịch đăng theo mục 4
```
- `viec.dong`: dict theo tên cột hàng 1 (đọc theo tên, không theo vị trí cột).
- Ghi Sheet theo lô, có thử lại khi gặp lỗi 429 (hạn mức Sheets API).
- Tải lên Drive bằng Drive API (`parents=[thu_muc_thanh_pham/<ngày>/<tab>]`), link dạng `https://drive.google.com/file/d/<id>/view` (n8n đọc được id từ dạng này).
- `cau_hinh` đọc từ tab `cau_hinh` (màu, font, logo, giọng, vùng an toàn). Logo lấy `public/brand/vive-logo-chu.png` từ repo (logo chữ "vive", không có "UNIVERSE").
- Font Be Vietnam Pro (700, 500) và Playfair Display Italic 500: tải một lần vào Drive `03`, sau đó chép từ đó.
- `00_kiem_tra.ipynb`: in GPU (`nvidia-smi`), RAM, dung lượng đĩa, quyền ghi Sheet/Drive, số dòng chờ mỗi tab. Không dựng gì.

## 6. Notebook
### 01 · Video hàng loạt (`01_video_hang_loat.ipynb`, Media)
- Đầu vào: tab `video`. `ma_san_pham` (mã vạch, cách nhau `;`) → tải `tach-nen.png` thật từ bucket công khai; hoặc `anh_link` (Drive) nếu có.
- Giọng: Edge-TTS theo `giong` (mặc định HoaiMy). Lấy mốc thời gian từng từ (WordBoundary) để canh chữ và cắt cảnh theo câu.
- Hình: mỗi cảnh 2–4 giây, `hieu_ung` = `ken_burns` (zoom 100→108%, trượt nhẹ), `truot`, `xoay_nhe` (≤ 3°). Nền theo màu `cau_hinh`, sản phẩm có bóng mềm. Chỉ dùng ffmpeg (zoompan/overlay) hoặc MoviePy, ưu tiên ffmpeg cho nhanh.
- Chữ: `chu_tren_hinh` (mỗi cảnh một dòng, `;`) + phụ đề lời đọc. Be Vietnam Pro 700, chữ `#2B2B2A` trên vệt `#E8D2CC`, hoặc chữ trắng trên nền tối. Nằm trong vùng an toàn 9:16.
- Xuất: 1080×1920 (9:16), tùy `ti_le` thêm 1080×1350 (4:5) hoặc 1080×1080 (1:1), dựng riêng từng khung, không cắt từ bản 9:16. H.264 30fps CRF 23, AAC 128k, dưới 30 MB. **Không có nhạc.** Kèm `.srt`.
- `thoi_luong_giay` trống thì lấy theo độ dài giọng đọc + 0,8 giây cuối (logo).

### 02 · Cắt clip dọc có phụ đề (`02_cat_clip.ipynb`, đội coder J1)
- Đầu vào: tab `clip`, `video_nguon_link` (Drive) là video dài.
- Bóc băng: `faster-whisper` `large-v3`, `compute_type="float16"` trên GPU (T4 trở lên), `language="vi"` (hoặc `en` theo `ngon_ngu_phu_de`), mốc thời gian từng từ.
- Chọn đoạn: `doan_chon` có `mm:ss-mm:ss` thì cắt đúng đoạn đó. Trống thì tự chọn `so_clip` đoạn, mỗi đoạn ≤ `do_dai_toi_da_giay` (mặc định 45), bắt đầu và kết thúc ở ranh giới câu, ưu tiên đoạn ít khoảng lặng (> 1,5 giây) và nhiều lời. Các đoạn không chồng nhau.
- Khung dọc: video ngang thì mặc định cắt giữa 9:16. Tùy chọn `khung_mo`: giữ nguyên khung ngang ở giữa, nền là chính video phóng to làm mờ.
- Phụ đề đốt cứng: tạo file ASS. Be Vietnam Pro 700 cỡ 64–72 px trên khung 1080×1920, chữ trắng viền `#2B2B2A` 4 px; từ đang đọc tô `#E8D2CC` (karaoke `\k`). Tối đa 2 dòng, mỗi dòng ≤ 28 ký tự, nằm trong vùng an toàn. Ngắt dòng không tách giữa từ ghép hay số tiền.
- Xuất: mỗi clip 1 file mp4 (H.264, AAC giữ tiếng gốc) + 1 file `.srt`.
- Không sửa lời người nói. Từ Whisper nghe sai thì người sửa `.srt` rồi chạy lại dòng với `doan_chon` cũ (notebook dùng lại `.srt` đã có nếu cùng tên).

### 03 · Hậu kỳ ảnh hàng loạt (`03_hau_ky_anh.ipynb`, Media)
- `viec = tach_nen`: dùng lại `scripts/media/xu_ly.py` (rembg `birefnet-general` trên GPU, làm mượt viền, khử màu mép). Hộp giấy cạnh thẳng: theo L3 của W087 (đa giác, không dùng mặt nạ AI).
- `viec = khung_logo`: đặt ảnh vào khung `khung` (1:1, 4:5, 9:16), chèn logo góc trên trái theo docs/03 (chừa khoảng trống ≥ chiều cao chữ "i").
- `viec = upscale_nen`: Real-ESRGAN x4 **chỉ cho ảnh nền hoặc bối cảnh không có sản phẩm**. Gặp dòng có `ma_san_pham` thì báo Lỗi "không upscale ảnh sản phẩm".
- Xuất PNG (trong suốt) hoặc JPG chất lượng 92.

### 04 · Bối cảnh AI (`04_boi_canh_comfyui.ipynb`, Media, làm sau cùng)
- ComfyUI chạy **không giao diện** trong notebook (gọi API nội bộ `127.0.0.1:8188` bằng workflow JSON trong repo). **Không mở tunnel** (ngrok, cloudflared, localtunnel) ra ngoài.
- Mô hình: SDXL base 1.0 + ControlNet depth/canny SDXL, cất ở Drive `03`. GPU T4 trở lên.
- Cách dựng giữ nguyên sản phẩm:
  1. Đặt ảnh tách nền thật vào khung theo bố cục, tạo mặt nạ bóng sản phẩm.
  2. Cho AI vẽ **vùng ngoài mặt nạ** (inpaint nền) theo `concept`, có depth/canny của bố cục để ánh sáng và mặt đặt khớp.
  3. Dán lại **nguyên điểm ảnh** sản phẩm lên trên, thêm bóng tiếp xúc và bóng đổ bằng code.
- Mỗi dòng xuất `so_ban` biến thể, ghi `seed` để làm lại đúng bản BOD chọn. Đạt các điểm 1–9 trong mục "Tiêu chí xong" của W087.

## 7. Tiền và giới hạn
- Bước 0 xong (BOD, 14/12 02:25): tài khoản Colab Pro, còn 600 đơn vị tính, chọn được T4 và L4. Mức tốn ước chừng: CPU dưới 0,1 đơn vị/giờ, T4 khoảng 2 đơn vị/giờ, L4 khoảng 5 đơn vị/giờ (Colab có thể đổi giá, xem trang gói). Notebook in số phút và số đơn vị đã dùng ở cuối lô.
- Chọn máy theo notebook (mặc định T4, chỉ dùng L4 khi cần):

  | Notebook | Máy | Lý do |
  |---|---|---|
  | 00 kiểm tra | CPU | Không dựng gì |
  | 01 video | CPU (bật RAM cao nếu có) | ffmpeg và Edge-TTS chạy trên CPU; ảnh đã tách nền sẵn |
  | 02 cắt clip | T4 | Whisper large-v3 float16 chạy tốt trên T4 |
  | 03 ảnh | T4 | rembg birefnet; upscale nền |
  | 04 bối cảnh ComfyUI | L4 | SDXL + ControlNet cần nhiều VRAM (L4 24 GB, T4 16 GB dễ hết bộ nhớ) và nhanh hơn khoảng 2 lần |
- Notebook 00 cảnh báo nếu máy đang mở không khớp bảng trên. Chạy xong lô thì ngắt máy (Runtime > Disconnect and delete runtime) để không tốn đơn vị khi để không.
- Mỗi phiên cài lại thư viện mất khoảng 3–8 phút. Mô hình chép từ Drive `03` sang ổ của máy Colab, không tải lại từ mạng.
- Bước 0, BOD làm một lần: mở colab.research.google.com bằng tài khoản có gói AI Pro, Runtime > Change runtime type, xác nhận chọn được GPU T4 hoặc L4, và xem trang gói còn đơn vị tính. Chưa có thì WEB không bật lô thật.
- Không thêm dịch vụ trả phí khi chưa hỏi BOD.

## 8. Phân việc
| Việc | Ai | Phụ thuộc |
|---|---|---|
| Hạ tầng Drive, Sheet, đặc tả | WEB | Xong 13/12 |
| J1 · Khung `vive_colab` + notebook 00 + notebook 02 (cắt clip) | Đội coder (module `colab`) | không |
| W089 · Notebook 01 (video) + 03 (ảnh), sau đó 04 (ComfyUI) | Antigravity Media | J1 gộp xong (khung). Làm sau W087, W086 (khẩn) |
| MKT đồng ý trạng thái `Chờ render` trong Lịch đăng; DIR xác nhận dashboard hiện dòng video `Chờ BOD` | MKT, DIR | Trước lô thật đầu tiên |
| Bước 0 (xác nhận GPU và đơn vị tính) | BOD | Xong 14/12 (Pro, 600 đơn vị, có T4 và L4) |
| QA kỹ thuật lô thử 5 dòng mỗi notebook | WEB | J1, W089 |

## 9. QA kỹ thuật (WEB chấm trước khi BOD duyệt nội dung)
- Đúng kích thước, codec, fps, dung lượng (mục 6). Chữ và phụ đề nằm trong vùng an toàn. Không có nhạc.
- Ảnh sản phẩm giống hệt ảnh gốc (so điểm ảnh trong vùng mặt nạ: lệch ≤ 2/255, chỉ khác do thu phóng).
- Phụ đề khớp tiếng ±0,2 giây; không có dòng quá 2 hàng.
- Chạy lại cùng lô không tạo file trùng, không ghi đè dòng Lịch đăng đã duyệt.
