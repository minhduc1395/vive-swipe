"""Client Sheets/Drive giả: chạy không mạng, không GPU."""
from __future__ import annotations

import re
import sys
from datetime import datetime
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from vive_colab.cau_hinh import GIO_VN, ID_SHEET_RENDER, ID_TEAM_HUB  # noqa: E402


class LoiHttp(Exception):
    def __init__(self, status):
        super().__init__(f"HTTP {status}")

        class R:
            pass

        self.resp = R()
        self.resp.status = status


class _YeuCau:
    def __init__(self, fn):
        self.fn = fn

    def execute(self):
        return self.fn()


def _cot_so(chu: str) -> int:
    n = 0
    for c in chu:
        n = n * 26 + (ord(c) - 64)
    return n - 1


def _tach_pham_vi(pham_vi: str):
    m = re.match(r"^'((?:[^']|'')*)'(?:!([A-Z]+)(\d+))?$", pham_vi)
    assert m, pham_vi
    tab = m.group(1).replace("''", "'")
    if m.group(2):
        return tab, int(m.group(3)) - 1, _cot_so(m.group(2))
    return tab, None, None


class FakeSheets:
    """Giả lập service.spreadsheets().values() với get / batchUpdate / update."""

    def __init__(self, files: dict[str, dict[str, list[list]]]):
        self.files = files
        self.loi_cho = []  # list mã lỗi trả lần lượt trước khi thành công
        self.so_lan_batch = 0
        self.lan_ghi: list[list[dict]] = []

    def spreadsheets(self):
        return self

    def values(self):
        return self

    def _loi(self):
        if self.loi_cho:
            raise LoiHttp(self.loi_cho.pop(0))

    def _o(self, fid, pham_vi):
        tab, h, c = _tach_pham_vi(pham_vi)
        return self.files[fid].setdefault(tab, []), h, c

    def get(self, spreadsheetId, range, **kw):
        def chay():
            self._loi()
            bang, h, c = self._o(spreadsheetId, range)
            if h is None:
                return {"values": [list(r) for r in bang]}
            if h < len(bang) and c < len(bang[h]):
                return {"values": [[bang[h][c]]]}
            return {}
        return _YeuCau(chay)

    def _dat(self, fid, pham_vi, gt):
        bang, h, c = self._o(fid, pham_vi)
        while len(bang) <= h:
            bang.append([])
        while len(bang[h]) <= c:
            bang[h].append("")
        bang[h][c] = gt

    def batchUpdate(self, spreadsheetId, body):
        def chay():
            self._loi()
            self.so_lan_batch += 1
            self.lan_ghi.append(body["data"])
            for d in body["data"]:
                self._dat(spreadsheetId, d["range"], d["values"][0][0])
            return {}
        return _YeuCau(chay)

    def update(self, spreadsheetId, range, valueInputOption, body):
        def chay():
            self._dat(spreadsheetId, range, body["values"][0][0])
            return {}
        return _YeuCau(chay)


class FakeDrive:
    """Cùng phương thức với vive_colab.drive.Drive, lưu trong bộ nhớ."""

    def __init__(self):
        self.files: dict[str, dict] = {}
        self._n = 0
        self.tai_len_log: list[tuple[str, str]] = []

    def _id(self):
        self._n += 1
        return f"FAKEID{self._n:06d}xx"

    def them(self, ten, cha="ROOT", noi_dung=b"", thu_muc=False):
        fid = self._id()
        self.files[fid] = {"id": fid, "name": ten, "parent": cha, "data": noi_dung,
                           "mimeType": "application/vnd.google-apps.folder" if thu_muc else "x"}
        return fid

    def liet_ke(self, thu_muc):
        return [f for f in self.files.values() if f["parent"] == thu_muc]

    def tim_thu_muc(self, ten, cha):
        for f in self.liet_ke(cha):
            if f["name"] == ten and f["mimeType"].endswith("folder"):
                return f["id"]
        return None

    def tao_thu_muc(self, ten, cha):
        return self.them(ten, cha, thu_muc=True)

    def tim_hoac_tao(self, ten, cha):
        return self.tim_thu_muc(ten, cha) or self.tao_thu_muc(ten, cha)

    def tim_theo_ten(self, ten):
        return [f for f in self.files.values() if f["name"] == ten and not f["mimeType"].endswith("folder")]

    def lay_ten(self, fid):
        return self.files[fid]["name"]

    def tai_len(self, duong_dan, thu_muc, ten):
        self.tai_len_log.append((thu_muc, ten))
        return self.them(ten, thu_muc, Path(duong_dan).read_bytes())

    def tai_ve(self, fid, dich):
        dich = Path(dich)
        dich.parent.mkdir(parents=True, exist_ok=True)
        dich.write_bytes(self.files[fid]["data"])
        return dich

    def xoa(self, fid):
        del self.files[fid]


TIEU_DE_RENDER = ["id", "trang_thai", "lich_dang_id", "video_nguon_link", "so_clip", "doan_chon",
                  "so_lan_chay", "cap_nhat", "link_thanh_pham", "ghi_chu_loi"]
TIEU_DE_LICH = ["ID", "Giờ đăng", "Kênh", "Loại", "Nội dung", "Link file Drive", "Trạng thái",
                "Người tạo", "Link bài", "Ghi chú / Lỗi", "Đã đăng lúc"]
GIO_CO_DINH = datetime(2026, 12, 13, 10, 0, tzinfo=GIO_VN)


@pytest.fixture
def sheets():
    return FakeSheets({
        ID_SHEET_RENDER: {
            "cau_hinh": [["khoa", "gia_tri"], ["thu_muc_thanh_pham", "TP"], ["thu_muc_cache", "CACHE"]],
            "huong_dan": [["Hướng dẫn"]],
            "video": [TIEU_DE_RENDER],
            "clip": [TIEU_DE_RENDER],
        },
        ID_TEAM_HUB: {"Lịch đăng": [TIEU_DE_LICH]},
    })


@pytest.fixture
def drive():
    return FakeDrive()


@pytest.fixture
def ctx(sheets, drive, tmp_path):
    from vive_colab.khung import khoi_dong

    return khoi_dong(sheets_service=sheets, drive=drive, thu_muc_lam_viec=tmp_path,
                     tai_font=False, tai_logo=False, gio=lambda: GIO_CO_DINH, ngu=lambda s: None)
