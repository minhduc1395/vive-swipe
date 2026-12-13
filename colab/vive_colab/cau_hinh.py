"""Hằng số hạ tầng (docs/09 mục 3) và đọc tab `cau_hinh`."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

GIO_VN = timezone(timedelta(hours=7))

ID_SHEET_RENDER = "19uMa9UC2dcr4Htdmo8mR3I9QF_GuFbmb4SYwyg2xY-M"
ID_TEAM_HUB = "1Bmrf_QSGPGAQSSUZLB62jgJdFnQPTmlanMYyPrNN1X8"
TAB_CAU_HINH = "cau_hinh"
TAB_HUONG_DAN = "huong_dan"
TAB_HANG_DOI = ("video", "clip", "anh", "boi_canh")

REPO_RAW = "https://raw.githubusercontent.com/minhduc1395/vive-swipe/main"
LOGO_REPO = "public/brand/vive-logo-chu.png"

# Font tải một lần từ Google Fonts (repo google/fonts), cất ở Drive `03/fonts`.
FONT = {
    "BeVietnamPro-Bold.ttf": "https://raw.githubusercontent.com/google/fonts/main/ofl/bevietnampro/BeVietnamPro-Bold.ttf",
    "BeVietnamPro-Medium.ttf": "https://raw.githubusercontent.com/google/fonts/main/ofl/bevietnampro/BeVietnamPro-Medium.ttf",
    # Playfair chỉ có bản biến thiên; trục wght đặt 500 khi dùng.
    "PlayfairDisplay-Italic[wght].ttf": "https://raw.githubusercontent.com/google/fonts/main/ofl/playfairdisplay/PlayfairDisplay-Italic%5Bwght%5D.ttf",
}
THU_MUC_FONT_DRIVE = "fonts"

MAC_DINH = {
    "thu_muc_goc": "1arpErLnzJRTIwQIQFn3hD62IC6QnkNbe",
    "thu_muc_dau_vao": "1CSOoLW0CgjwcHBqxYgwjPjamHgmKwa_x",
    "thu_muc_thanh_pham": "1ErY3CfgXjx3teJRT4HkAGLWr_BJwsfIl",
    "thu_muc_cache": "1SNctVvFRJPN32u_EdARDMFnuICosZ5vF",
    "id_team_hub": ID_TEAM_HUB,
    "tab_lich_dang": "Lịch đăng",
    "mau_chu": "#2B2B2A",
    "mau_nhan": "#E8D2CC",
    "vung_an_toan_tren": "170",
    "vung_an_toan_duoi": "1500",
}

_TIEU_DE = {"khoa", "khóa", "key", "ten", "tên", "muc", "mục", "tham_so", "tham số"}


def doc_cau_hinh(hang: list[list[str]]) -> dict:
    """Tab `cau_hinh`: cột A là khóa, cột B là giá trị. Hàng tiêu đề (khoa/gia_tri) bỏ qua.

    Giá trị trên tab ghi đè mặc định trong MAC_DINH.
    """
    ra = dict(MAC_DINH)
    for i, h in enumerate(hang):
        if not h or not str(h[0]).strip():
            continue
        khoa = str(h[0]).strip()
        if i == 0 and khoa.lower() in _TIEU_DE:
            continue
        gia_tri = str(h[1]).strip() if len(h) > 1 else ""
        if gia_tri:
            ra[khoa] = gia_tri
    return ra


def bay_gio() -> datetime:
    return datetime.now(GIO_VN)


def dinh_dang_gio(t: datetime) -> str:
    return t.astimezone(GIO_VN).strftime("%Y-%m-%d %H:%M")


def doc_gio(s: str) -> datetime | None:
    """Đọc `cap_nhat` (giờ VN). Nhận YYYY-MM-DD HH:MM[:SS], DD/MM/YYYY HH:MM[:SS]."""
    s = (s or "").strip()
    for mau in ("%Y-%m-%d %H:%M", "%Y-%m-%d %H:%M:%S", "%d/%m/%Y %H:%M", "%d/%m/%Y %H:%M:%S", "%Y-%m-%dT%H:%M:%S"):
        try:
            return datetime.strptime(s, mau).replace(tzinfo=GIO_VN)
        except ValueError:
            continue
    return None
