# Module colab (Colab render ảnh/video mạng xã hội)

Đặc tả đầy đủ: `docs/09-colab-render.md` (đọc trước khi làm). Đây là code Python chạy trên Google Colab, không phải web Next.js: không cần `npm`, không đụng `app/`, `components/`, `lib/`.

## Thư mục và ai sửa
| File | Ai sửa |
|---|---|
| `colab/vive_colab/__init__.py`, `khung.py`, `sheet.py`, `drive.py`, `cau_hinh.py`, `lich_dang.py`, `phu_de.py`, `clip.py` | Đội coder (job J1 và job sau) |
| `colab/notebooks/00_kiem_tra.ipynb`, `02_cat_clip.ipynb` | Đội coder |
| `colab/requirements-khung.txt`, `colab/requirements-clip.txt` | Đội coder |
| `colab/tests/` (pytest, chạy được không cần GPU, không cần mạng) | Đội coder; Media thêm `test_video.py`, `test_anh.py` |
| `colab/vive_colab/video.py`, `anh.py`, `boi_canh.py`, `colab/notebooks/01_*.ipynb`, `03_*.ipynb`, `04_*.ipynb`, `colab/comfyui/*.json`, `colab/requirements-video.txt`, `-anh.txt`, `-boi-canh.txt` | Antigravity Media (W089) |
| `colab/README.md` | Đội coder tạo (J1), Media thêm mục của mình |

## Luật
- Không khóa bí mật trong code, notebook, Sheet. Xác thực bằng `google.colab.auth.authenticate_user()`.
- Notebook lưu **không có output** (xóa output trước khi commit, để diff gọn và không lộ dữ liệu).
- Logic thuần (chọn đoạn, ngắt dòng phụ đề, đọc/ghi trạng thái, luật ghi Lịch đăng) tách ra `.py` và có test pytest; notebook chỉ gọi hàm.
- Không ghi Supabase. Chỉ đọc ảnh `tach-nen.png` qua URL công khai của bucket `media`.
- Lệnh kiểm: `python -m pytest colab/tests -q` (Python 3.11), `python -m pyflakes colab` nếu có.
- Không tự thêm dịch vụ trả phí. Thư viện mới ngoài danh sách trong docs/09 thì comment BLOCKED.

## Lịch sử ngắn
- #288 (13/12) J1: khung `vive_colab` (khoi_dong, hang_doi, viec.chay/xong, lich_dang), notebook 00 và 02 (cắt clip, faster-whisper). Tên file đọc tỉ lệ từ tên file trên máy (`..._9x16.mp4`), xem `colab/README.md`. Test: `colab/tests` (client giả trong `conftest.py`).
