from types import SimpleNamespace

import pytest

from conftest import FakeDrive
from vive_colab.clip import Doan, cat_clip_dong, chon_doan, doc_doan_chon, lenh_ffmpeg, tu_trong_doan
from vive_colab.phu_de import Tu


def noi(cac_cau, bat_dau=0.0, moi_tu=0.4, nghi=0.3):
    """cac_cau: list (chuỗi, khoảng nghỉ sau câu)."""
    ra, t = [], bat_dau
    for chu, nghi_sau in cac_cau:
        ws = chu.split()
        for i, w in enumerate(ws):
            ra.append(Tu(" " + w + ("." if i == len(ws) - 1 else ""), round(t, 2), round(t + moi_tu - 0.05, 2)))
            t += moi_tu
        t += nghi_sau
    return ra


def test_doan_chon_dung_dung():
    assert chon_doan([], 3, 45, "00:12-00:48; 1:05-1:40") == [Doan(12, 48), Doan(65, 100)]
    assert doc_doan_chon("0:01:00-0:01:30.5") == [Doan(60, 90.5)]


@pytest.mark.parametrize("sai", ["12-48", "00:50-00:10", "abc", "00:10"])
def test_doan_chon_sai(sai):
    with pytest.raises(ValueError):
        doc_doan_chon(sai)


def _kiem(doan, tu, toi_da):
    bat_dau = {t.bat_dau for t in tu}
    cuoi_cau = {t.ket_thuc for t in tu if t.chu.endswith(".")}
    for d in doan:
        assert d.do_dai <= toi_da + 1e-9
        assert d.bat_dau in bat_dau
        assert d.ket_thuc in cuoi_cau
    for a, b in zip(doan, doan[1:]):
        assert a.ket_thuc <= b.bat_dau


def test_chon_doan_tu_dong_cuoi_cau_khong_chong():
    cac_cau = [("một hai ba bốn năm sáu bảy tám", 0.3)] * 20
    tu = noi(cac_cau)
    doan = chon_doan(tu, 3, 20)
    assert len(doan) == 3
    _kiem(doan, tu, 20)


def test_chon_doan_tranh_khoang_lang():
    # Phần đầu: nói thưa, nghỉ dài (>1,5 s) giữa các câu; phần sau: nói liền, nhanh.
    thua = noi([("a b c", 2.5)] * 8, moi_tu=0.6)
    t0 = thua[-1].ket_thuc + 3
    day = noi([("x y z w v u", 0.2)] * 8, bat_dau=t0, moi_tu=0.3)
    tu = thua + day
    doan = chon_doan(tu, 1, 15)
    assert len(doan) == 1 and doan[0].bat_dau >= t0
    _kiem(doan, tu, 15)


def test_chon_doan_cau_qua_dai_van_cat_duoc():
    tu = noi([(" ".join(["từ"] * 200), 0)], moi_tu=0.3)  # 1 câu 60 giây
    doan = chon_doan(tu, 2, 20)
    assert len(doan) == 2 and all(d.do_dai <= 20 for d in doan)


def test_chon_doan_it_hon_so_clip_khi_video_ngan():
    tu = noi([("ngắn thôi", 0)])
    assert len(chon_doan(tu, 3, 45)) == 1
    assert chon_doan([], 3, 45) == []


def test_tu_trong_doan_doi_moc():
    tu = [Tu(" a", 9.0, 9.5), Tu(" b", 10.0, 10.4), Tu(" c", 12.0, 12.5)]
    assert tu_trong_doan(tu, Doan(10.0, 11.0)) == [Tu(" b", 0.0, 0.4)]


def test_lenh_ffmpeg_cat_giua():
    lenh = lenh_ffmpeg("/in/a.mp4", Doan(10, 40), "/out/a.ass", "/out/a.mp4", thu_muc_font="/content/cache/fonts")
    s = " ".join(lenh)
    assert lenh[lenh.index("-ss") + 1] == "10.000"
    assert "crop='min(iw,ih*9/16)'" in s and "scale=1080:1920" in s and "fps=30" in s
    assert "ass=/out/a.ass:fontsdir=/content/cache/fonts" in s
    assert lenh[lenh.index("-crf") + 1] == "23" and "libx264" in lenh and "aac" in lenh
    assert "0:a?" in lenh


def test_lenh_ffmpeg_khung_mo():
    s = " ".join(lenh_ffmpeg("a.mp4", Doan(0, 5), "a.ass", "o.mp4", khung_mo=True))
    assert "boxblur" in s and "overlay" in s


class MoHinhGia:
    def __init__(self, tu):
        self.tu = tu
        self.goi = 0

    def transcribe(self, path, language, word_timestamps, vad_filter):
        self.goi += 1
        assert word_timestamps and language == "vi"
        w = [SimpleNamespace(word=t.chu, start=t.bat_dau, end=t.ket_thuc) for t in self.tu]
        return [SimpleNamespace(words=w)], None


def _ctx(drive, tmp_path):
    return SimpleNamespace(drive=drive, thu_muc_font=tmp_path / "fonts")


def test_cat_clip_dong_boc_bang_va_dung(tmp_path):
    drive = FakeDrive()
    vid = drive.them("dai.mov", "IN", b"video")
    tu = noi([("một hai ba bốn năm sáu", 0.3)] * 30)
    mh = MoHinhGia(tu)
    lenh = []
    tep = cat_clip_dong(
        _ctx(drive, tmp_path),
        {"id": "C1", "video_nguon_link": f"https://drive.google.com/file/d/{vid}/view", "so_clip": "3",
         "do_dai_toi_da_giay": "20", "khung_mo": "x"},
        lambda: mh, chay_lenh=lenh.append, thu_muc_vao=tmp_path / "in", thu_muc_ra=tmp_path / "out",
    )
    assert mh.goi == 1 and len(lenh) == 3
    assert [p.name for p in tep] == ["C1_c1_9x16.mp4", "C1_c1_9x16.srt", "C1_c2_9x16.mp4",
                                     "C1_c2_9x16.srt", "C1_c3_9x16.mp4", "C1_c3_9x16.srt"]
    assert (tmp_path / "in" / "C1.mov").read_bytes() == b"video"
    assert "boxblur" in " ".join(lenh[0])
    assert (tmp_path / "out" / "C1" / "C1_c1_9x16.ass").read_text().count("Dialogue:") > 0
    assert tep[1].read_text().startswith("1\n00:00:00,")


def test_cat_clip_dong_dung_lai_srt_sua_tay(tmp_path):
    drive = FakeDrive()
    vid = drive.them("dai.mp4", "IN", b"v")
    srt = "1\n00:00:00,000 --> 00:00:02,000\nLời đã sửa tay\n"
    drive.them("C2_1.srt", "TP", srt.encode())
    mh = MoHinhGia([])
    lenh = []
    tep = cat_clip_dong(
        _ctx(drive, tmp_path),
        {"id": "C2", "video_nguon_link": vid, "doan_chon": "00:10-00:20"},
        lambda: mh, chay_lenh=lenh.append, thu_muc_vao=tmp_path / "in", thu_muc_ra=tmp_path / "out",
    )
    assert mh.goi == 0  # không bóc băng lại
    assert tep[1].read_text() == srt
    assert "Lời" in (tmp_path / "out" / "C2" / "C2_c1_9x16.ass").read_text()
    assert lenh[0][lenh[0].index("-ss") + 1] == "10.000"


def test_cat_clip_dong_thieu_link(tmp_path):
    with pytest.raises(ValueError, match="video_nguon_link"):
        cat_clip_dong(_ctx(FakeDrive(), tmp_path), {"id": "C3"}, lambda: None)
