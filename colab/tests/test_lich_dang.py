import pytest

from conftest import TIEU_DE_LICH
from vive_colab import lich_dang
from vive_colab.cau_hinh import ID_TEAM_HUB
from vive_colab.sheet import Bang


def _bang(sheets, *dong, tieu_de=TIEU_DE_LICH):
    sheets.files[ID_TEAM_HUB]["Lịch đăng"] = [tieu_de] + [[str(d.get(c, "")) for c in tieu_de] for d in dong]
    return Bang(sheets, ID_TEAM_HUB, ngu=lambda s: None)


def _o(sheets, hang, cot, tieu_de=TIEU_DE_LICH):
    r = sheets.files[ID_TEAM_HUB]["Lịch đăng"][hang - 1]
    j = tieu_de.index(cot)
    return r[j] if j < len(r) else ""


def _goi(bang, ma="TT-01"):
    return lich_dang.cap_nhat(bang, ma, "https://drive.google.com/file/d/ABCDEFGHIJ/view", "C9", "2026-12-13 10:00")


@pytest.mark.parametrize("trang_thai", ["Chờ render", "Cần sửa"])
def test_ghi_khi_cho_render_hoac_can_sua(sheets, trang_thai):
    bang = _bang(sheets, {"ID": "TT-01", "Kênh": "TT", "Loại": "Video 9:16", "Trạng thái": trang_thai,
                          "Nội dung": "giữ nguyên", "Ghi chú / Lỗi": "MKT ghi"})
    kq = _goi(bang)
    assert kq.da_ghi and kq.ly_do == ""
    assert _o(sheets, 2, "Link file Drive") == "https://drive.google.com/file/d/ABCDEFGHIJ/view"
    assert _o(sheets, 2, "Trạng thái") == "Chờ BOD"
    assert _o(sheets, 2, "Ghi chú / Lỗi") == "MKT ghi\nColab 2026-12-13 10:00: C9"
    assert _o(sheets, 2, "Nội dung") == "giữ nguyên"
    # đúng 3 ô, 1 lần batchUpdate
    assert sheets.so_lan_batch == 1 and len(sheets.lan_ghi[0]) == 3


def test_ghi_chu_trong_thi_khong_xuong_dong(sheets):
    bang = _bang(sheets, {"ID": "TT-01", "Kênh": "TT", "Loại": "Video", "Trạng thái": "Chờ render"})
    _goi(bang)
    assert _o(sheets, 2, "Ghi chú / Lỗi") == "Colab 2026-12-13 10:00: C9"


@pytest.mark.parametrize("trang_thai", ["Đã duyệt", "Đã đăng", "Hủy", "Lỗi", "Chờ BOD", ""])
def test_khong_cham_trang_thai_khac(sheets, trang_thai):
    bang = _bang(sheets, {"ID": "TT-01", "Kênh": "TT", "Loại": "Video", "Trạng thái": trang_thai})
    kq = _goi(bang)
    assert not kq.da_ghi and "không ghi" in kq.ly_do
    assert sheets.so_lan_batch == 0


@pytest.mark.parametrize("kenh, loai, chan", [
    ("FB", "Video 9:16", True),
    ("FB, IG", "Video", True),
    ("Facebook", "video 4:5", True),
    ("FB", "Ảnh", False),
    ("IG", "Video 9:16", False),
    ("TT", "Video 9:16", False),
])
def test_fb_video(sheets, kenh, loai, chan):
    bang = _bang(sheets, {"ID": "TT-01", "Kênh": kenh, "Loại": loai, "Trạng thái": "Chờ render"})
    kq = _goi(bang)
    if chan:
        assert not kq.da_ghi and "chờ sửa n8n FB" in kq.ly_do
        assert sheets.so_lan_batch == 0
    else:
        assert kq.da_ghi


def test_khong_co_id(sheets):
    bang = _bang(sheets, {"ID": "TT-02", "Kênh": "TT", "Loại": "Video", "Trạng thái": "Chờ render"})
    kq = _goi(bang)
    assert not kq.da_ghi and "không có ID TT-01" in kq.ly_do


def test_trung_id(sheets):
    d = {"ID": "TT-01", "Kênh": "TT", "Loại": "Video", "Trạng thái": "Chờ render"}
    bang = _bang(sheets, d, d)
    kq = _goi(bang)
    assert not kq.da_ghi and "trùng" in kq.ly_do


def test_lich_dang_id_trong(sheets):
    bang = _bang(sheets)
    assert lich_dang.cap_nhat(bang, "", "x", "C9", "g").da_ghi is False


def test_thieu_cot(sheets):
    tieu_de = [c for c in TIEU_DE_LICH if c != "Ghi chú / Lỗi"]
    bang = _bang(sheets, {"ID": "TT-01", "Trạng thái": "Chờ render"}, tieu_de=tieu_de)
    kq = _goi(bang)
    assert not kq.da_ghi and "thiếu cột" in kq.ly_do


def test_tim_cot_theo_ten_khong_theo_vi_tri(sheets):
    tieu_de = ["Ghi chú / Lỗi", "Trạng thái", "Người tạo", " ID ", "Link file Drive", "Loại", "Kênh"]
    bang = _bang(sheets, {" ID ": "TT-01", "Kênh": "TT", "Loại": "Video", "Trạng thái": "Cần sửa"}, tieu_de=tieu_de)
    kq = _goi(bang)
    assert kq.da_ghi
    assert _o(sheets, 2, "Trạng thái", tieu_de) == "Chờ BOD"
    assert _o(sheets, 2, "Link file Drive", tieu_de).endswith("/view")
