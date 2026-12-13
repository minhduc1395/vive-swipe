import pytest

from conftest import LoiHttp
from vive_colab.drive import dat_ten, lay_id, link, tach_ti_le
from vive_colab.cau_hinh import doc_cau_hinh, doc_gio
from vive_colab.sheet import cot_chu, thu_lai


def test_dat_ten_v1_khi_chua_co():
    assert dat_ten("V1", "9x16", ".mp4", []) == "V1_9x16_v1.mp4"


def test_dat_ten_tang_v():
    co = ["V1_9x16_v1.mp4", "V1_9x16_v3.mp4", "V1_9x16_v2.srt", "V1_4x5_v7.mp4", "V10_9x16_v9.mp4"]
    assert dat_ten("V1", "9x16", "mp4", co) == "V1_9x16_v4.mp4"
    assert dat_ten("V1", "9x16", "srt", co) == "V1_9x16_v3.srt"
    assert dat_ten("V1", "4x5", "mp4", co) == "V1_4x5_v8.mp4"
    assert dat_ten("V1", "1x1", "mp4", co) == "V1_1x1_v1.mp4"


def test_tach_ti_le():
    assert tach_ti_le("C1_c2_9x16") == ("C1_c2", "9x16")
    assert tach_ti_le("V1_4x5") == ("V1", "4x5")
    assert tach_ti_le("V1") == ("V1", None)


def test_link_va_lay_id():
    fid = "1ErY3CfgXjx3teJRT4HkAGLWr_BJwsfIl"
    assert lay_id(link(fid)) == fid
    assert lay_id(f"https://drive.google.com/open?id={fid}") == fid
    assert lay_id(fid) == fid
    with pytest.raises(ValueError):
        lay_id("không phải link")


def test_thu_lai_429_5xx_roi_thanh_cong():
    loi = [LoiHttp(429), LoiHttp(500)]
    ngu = []

    def fn():
        if loi:
            raise loi.pop(0)
        return "ok"

    assert thu_lai(fn, ngu=ngu.append) == "ok"
    assert len(ngu) == 2 and ngu[1] > ngu[0]


def test_thu_lai_khong_thu_loi_403():
    def fn():
        raise LoiHttp(403)

    with pytest.raises(LoiHttp):
        thu_lai(fn, ngu=lambda s: pytest.fail("không được chờ"))


def test_thu_lai_het_lan():
    def fn():
        raise LoiHttp(429)

    with pytest.raises(LoiHttp):
        thu_lai(fn, so_lan=3, ngu=lambda s: None)


def test_cot_chu():
    assert [cot_chu(i) for i in (0, 25, 26, 27, 51, 52)] == ["A", "Z", "AA", "AB", "AZ", "BA"]


def test_doc_cau_hinh():
    ch = doc_cau_hinh([["khoa", "gia_tri"], ["thu_muc_cache", "X"], ["", "bỏ"], ["giong"], ["mau_nhan", "#E8D2CC"]])
    assert ch["thu_muc_cache"] == "X"
    assert "giong" not in ch
    assert ch["thu_muc_thanh_pham"] == "1ErY3CfgXjx3teJRT4HkAGLWr_BJwsfIl"


def test_doc_gio():
    assert doc_gio("2026-12-13 10:05").hour == 10
    assert doc_gio("13/12/2026 10:05:00").minute == 5
    assert doc_gio("") is None and doc_gio("hôm qua") is None
