import re

from vive_colab.phu_de import Tu, doc_srt, mau_ass, ngat_dong, tao_ass, tao_srt, tu_tu_srt


def cau(chu: str, bat_dau=0.0, moi_tu=0.3, whisper=True):
    """Tạo từ đều nhau. whisper=True: kiểu faster-whisper (khoảng trắng đầu)."""
    ra, t = [], bat_dau
    for w in chu.split(" "):
        ra.append(Tu((" " + w) if whisper else w, round(t, 3), round(t + moi_tu - 0.05, 3)))
        t += moi_tu
    return ra


def chu_dong(khung):
    return [[" ".join(x.chu.strip() for x in d) for d in k] for k in khung]


def test_ngat_dong_toi_da_28_ky_tu_2_dong():
    tu = cau("hôm nay mình review kem chống nắng thương hiệu Hàn Quốc dịu nhẹ cho da nhạy cảm và da dầu mụn nhé")
    khung = ngat_dong(tu)
    for k in khung:
        assert 1 <= len(k) <= 2
        for d in k:
            assert len("".join(x.chu for x in d).strip()) <= 28
    # không mất từ, giữ thứ tự
    assert [x for k in khung for d in k for x in d] == tu


def test_ngat_dong_khong_tach_so_tien_kieu_whisper():
    # faster-whisper: " 249" ".000" "đ" (không khoảng trắng đầu = dính từ trước)
    tu = cau("giá chỉ còn có hai trăm bốn mươi chín nghìn là")
    tien = [Tu(" 249", 3.3, 3.5), Tu(".000", 3.5, 3.7), Tu("đ", 3.7, 3.8)]
    khung = ngat_dong(tu[:11] + tien + cau("thôi nhé", 4.0))
    dong = ["".join(x.chu for x in d).strip() for k in khung for d in k]
    assert any(d.endswith("249.000đ") or "249.000đ" in d for d in dong)
    assert all(not d.startswith(".000") and d != "đ" for d in dong)


def test_ngat_dong_khong_tach_so_va_don_vi():
    tu = cau("combo này giá ưu đãi chỉ 249.000 đồng cho hai món", whisper=False)
    for n in range(12, 30):
        for k in ngat_dong(tu, toi_da_ky_tu=n):
            for d in k:
                chu = [x.chu for x in d]
                if "249.000" in chu:
                    assert chu[-1] != "249.000" or "đồng" in chu, (n, chu)
                if "đồng" in chu:
                    assert chu.index("đồng") > 0, (n, chu)


def test_ngat_dong_khong_tach_cum_dau_noi():
    tu = cau("bộ đôi cleanser - toner giúp da sạch sâu hơn mỗi ngày", whisper=False)
    for n in range(10, 30):
        for k in ngat_dong(tu, toi_da_ky_tu=n):
            for d in k:
                chu = [x.chu for x in d]
                if "-" in chu:
                    i = chu.index("-")
                    assert 0 < i < len(chu) - 1, (n, chu)


def test_ngat_khung_o_cuoi_cau_va_khi_ngung():
    tu = cau("Chào cả nhà.") + cau("Hôm nay", 5.0)
    khung = chu_dong(ngat_dong(tu))
    assert khung == [["Chào cả nhà."], ["Hôm nay"]]


def test_tao_ass_dung_kieu_vive():
    ass = tao_ass(cau("Kem chống nắng này dịu lắm luôn cả nhà ơi, thử ngay nhé."))
    assert "PlayResX: 1080" in ass and "PlayResY: 1920" in ass
    style = next(l for l in ass.splitlines() if l.startswith("Style: VIVE"))
    f = style.split(",")
    assert f[1] == "Be Vietnam Pro" and f[2] == "68"
    assert f[3] == mau_ass("#E8D2CC") == "&H00CCD2E8"  # từ đang/đã đọc
    assert f[4] == "&H00FFFFFF"  # chữ trắng
    assert f[5] == "&H002A2B2B"  # viền #2B2B2A
    assert f[7] == "-1"  # đậm (700)
    assert f[16] == "4"  # viền 4 px
    assert f[18] == "2"  # canh giữa dưới
    assert int(f[21]) == 1920 - 1500  # đáy ở y = 1500
    dialog = [l for l in ass.splitlines() if l.startswith("Dialogue:")]
    assert dialog and all("\\k" in l for l in dialog)
    for l in dialog:
        text = l.split(",", 9)[9]
        dong = text.split("\\N")
        assert len(dong) <= 2
        for d in dong:
            assert len(re.sub(r"\{[^}]*\}", "", d)) <= 28


def test_tao_ass_vung_an_toan():
    # 2 dòng cỡ 68px (~1,3 lần) phải nằm trên y=170
    ass = tao_ass(cau("một hai ba bốn năm sáu bảy tám chín mười mười một mười hai"))
    le_duoi = int(next(l for l in ass.splitlines() if l.startswith("Style:")).split(",")[21])
    tren = 1920 - le_duoi - 2 * 68 * 1.3
    assert tren >= 170 and 1920 - le_duoi <= 1500


def test_tao_ass_thoi_gian_k_khop_tu():
    tu = [Tu(" Xin", 1.0, 1.4), Tu(" chào.", 1.5, 2.0)]
    ass = tao_ass(tu)
    d = [l for l in ass.splitlines() if l.startswith("Dialogue:")][0]
    assert "0:00:01.00,0:00:02.00" in d
    assert "{\\k40}Xin {\\k60}chào." in d


def test_tao_srt_va_doc_lai():
    tu = cau("Chào cả nhà.") + cau("Giá 249.000đ thôi.", 3.0)
    srt = tao_srt(tu)
    assert srt.startswith("1\n00:00:00,000 --> ")
    khoi = doc_srt(srt)
    assert [k[2] for k in khoi] == ["Chào cả nhà.", "Giá 249.000đ thôi."]
    tu2 = tu_tu_srt(srt)
    assert [t.chu for t in tu2] == ["Chào", "cả", "nhà.", "Giá", "249.000đ", "thôi."]
    assert tu2[0].bat_dau == 0.0 and abs(tu2[2].ket_thuc - khoi[0][1]) < 0.01


def test_doc_srt_nguoi_sua_tay_crlf_bom():
    srt = "﻿1\r\n00:00:01,000 --> 00:00:02,500\r\nDòng một\r\nDòng hai\r\n\r\n2\r\n00:00:03.000 --> 00:00:04.000\r\nHết\r\n"
    assert doc_srt(srt.lstrip("﻿")) == [(1.0, 2.5, "Dòng một Dòng hai"), (3.0, 4.0, "Hết")]
