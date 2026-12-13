import pytest

from conftest import GIO_CO_DINH, TIEU_DE_LICH, TIEU_DE_RENDER, FakeDrive
from vive_colab import hang_doi, khoi_dong
from vive_colab.cau_hinh import ID_SHEET_RENDER, ID_TEAM_HUB
from vive_colab.khung import dem_cho_render, duoc_chay, thu_drive, thu_ghi_sheet


def _dong(sheets, tab, **kw):
    hang = [str(kw.get(c, "")) for c in TIEU_DE_RENDER]
    sheets.files[ID_SHEET_RENDER][tab].append(hang)
    return len(sheets.files[ID_SHEET_RENDER][tab])  # số hàng trên Sheet


def _o(sheets, tab, hang, cot, fid=ID_SHEET_RENDER, tieu_de=TIEU_DE_RENDER):
    r = sheets.files[fid][tab][hang - 1]
    j = tieu_de.index(cot)
    return r[j] if j < len(r) else ""


def _tep(tmp_path, ten, noi_dung=b"x"):
    p = tmp_path / ten
    p.write_bytes(noi_dung)
    return p


# ----- chọn dòng hàng đợi -----

@pytest.mark.parametrize("dong, ky_vong", [
    ({"trang_thai": "Chờ render"}, True),
    ({"trang_thai": "Chờ render", "so_lan_chay": "2"}, True),
    ({"trang_thai": "Chờ render", "so_lan_chay": "3"}, False),
    ({"trang_thai": "Chờ render", "so_lan_chay": "4"}, False),
    ({"trang_thai": "Đang render", "cap_nhat": "2026-12-13 07:59"}, True),   # quá 2 giờ
    ({"trang_thai": "Đang render", "cap_nhat": "2026-12-13 08:30"}, False),  # chưa quá 2 giờ
    ({"trang_thai": "Đang render", "cap_nhat": ""}, True),
    ({"trang_thai": "Đang render", "cap_nhat": "2026-12-13 07:00", "so_lan_chay": "3"}, False),
    ({"trang_thai": "Xong"}, False),
    ({"trang_thai": "Lỗi"}, False),
    ({"trang_thai": "Hủy"}, False),
])
def test_duoc_chay(dong, ky_vong):
    assert duoc_chay(dong, GIO_CO_DINH) is ky_vong


def test_hang_doi_ghi_dang_render_truoc_khi_dung(ctx, sheets):
    h1 = _dong(sheets, "video", id="V1", trang_thai="Chờ render", so_lan_chay="1")
    _dong(sheets, "video", id="V2", trang_thai="Xong")
    h3 = _dong(sheets, "video", id="V3", trang_thai="Đang render", cap_nhat="2026-12-13 06:00")
    _dong(sheets, "video", id="V4", trang_thai="Chờ render", so_lan_chay="3")
    gap = []
    for viec in hang_doi(ctx, "video"):
        gap.append(viec.id)
        assert _o(sheets, "video", viec.hang, "trang_thai") == "Đang render"
        assert _o(sheets, "video", viec.hang, "cap_nhat") == "2026-12-13 10:00"
        viec.da_xong = True  # bỏ qua dựng
    assert gap == ["V1", "V3"]
    assert _o(sheets, "video", h1, "so_lan_chay") == 2
    assert _o(sheets, "video", h3, "so_lan_chay") == 1


def test_hang_doi_thieu_cot(ctx, sheets):
    sheets.files[ID_SHEET_RENDER]["anh"] = [["id", "trang_thai"]]
    with pytest.raises(KeyError, match="thiếu cột"):
        list(hang_doi(ctx, "anh"))


def test_doc_theo_ten_cot_khong_theo_vi_tri(ctx, sheets):
    tieu_de = list(reversed(TIEU_DE_RENDER))
    sheets.files[ID_SHEET_RENDER]["anh"] = [tieu_de, ["" if c != "trang_thai" else "Chờ render" for c in tieu_de]]
    sheets.files[ID_SHEET_RENDER]["anh"][1][tieu_de.index("id")] = "A1"
    viec = next(hang_doi(ctx, "anh"))
    assert viec.id == "A1"
    assert sheets.files[ID_SHEET_RENDER]["anh"][1][tieu_de.index("trang_thai")] == "Đang render"


# ----- viec.chay() -----

def test_chay_loi_ghi_loi_va_tiep_tuc(ctx, sheets, tmp_path):
    h1 = _dong(sheets, "video", id="V1", trang_thai="Chờ render")
    h2 = _dong(sheets, "video", id="V2", trang_thai="Chờ render")
    for viec in hang_doi(ctx, "video"):
        with viec.chay():
            if viec.id == "V1":
                raise RuntimeError("x" * 500)
            viec.xong([_tep(tmp_path, "V2_9x16.mp4")])
    assert _o(sheets, "video", h1, "trang_thai") == "Lỗi"
    ghi_chu = _o(sheets, "video", h1, "ghi_chu_loi")
    assert ghi_chu.startswith("RuntimeError: xxx") and len(ghi_chu) == 300
    assert _o(sheets, "video", h2, "trang_thai") == "Xong"


def test_chay_khong_goi_xong_la_loi(ctx, sheets):
    h = _dong(sheets, "video", id="V1", trang_thai="Chờ render")
    for viec in hang_doi(ctx, "video"):
        with viec.chay():
            pass
    assert _o(sheets, "video", h, "trang_thai") == "Lỗi"
    assert "viec.xong" in _o(sheets, "video", h, "ghi_chu_loi")


# ----- viec.xong(): tải lên, đặt tên, Lịch đăng -----

def _them_lich(sheets, **kw):
    hang = [str(kw.get(c, "")) for c in TIEU_DE_LICH]
    sheets.files[ID_TEAM_HUB]["Lịch đăng"].append(hang)
    return len(sheets.files[ID_TEAM_HUB]["Lịch đăng"])


def test_xong_tai_len_dung_thu_muc_va_ten(ctx, sheets, drive, tmp_path):
    h = _dong(sheets, "video", id="V7", trang_thai="Chờ render", lich_dang_id="TT-01")
    hl = _them_lich(sheets, ID="TT-01", Kênh="TT", Loại="Video 9:16", **{"Trạng thái": "Chờ render", "Ghi chú / Lỗi": "cũ"})
    tep = [_tep(tmp_path, "V7_4x5.mp4"), _tep(tmp_path, "V7_9x16.mp4"), _tep(tmp_path, "V7_9x16.srt")]
    for viec in hang_doi(ctx, "video"):
        with viec.chay():
            viec.xong(tep, kenh_lich_dang="9x16")
    ngay = drive.tim_thu_muc("2026-12-13", "TP")
    thu_muc = drive.tim_thu_muc("video", ngay)
    assert sorted(f["name"] for f in drive.liet_ke(thu_muc)) == ["V7_4x5_v1.mp4", "V7_9x16_v1.mp4", "V7_9x16_v1.srt"]
    links = _o(sheets, "video", h, "link_thanh_pham").split(" ; ")
    assert len(links) == 3 and all(lk.startswith("https://drive.google.com/file/d/") for lk in links)
    assert _o(sheets, "video", h, "trang_thai") == "Xong"
    lich = lambda c: _o(sheets, "Lịch đăng", hl, c, ID_TEAM_HUB, TIEU_DE_LICH)  # noqa: E731
    assert lich("Link file Drive") == links[1]  # file 9x16 mp4, không phải 4x5, không phải srt
    assert lich("Trạng thái") == "Chờ BOD"
    assert lich("Ghi chú / Lỗi") == "cũ\nColab 2026-12-13 10:00: V7"


def test_xong_fb_video_ghi_ly_do_vao_render(ctx, sheets, tmp_path):
    h = _dong(sheets, "video", id="V8", trang_thai="Chờ render", lich_dang_id="FB-02")
    hl = _them_lich(sheets, ID="FB-02", Kênh="FB", Loại="Video 9:16", **{"Trạng thái": "Chờ render"})
    for viec in hang_doi(ctx, "video"):
        with viec.chay():
            viec.xong([_tep(tmp_path, "V8_9x16.mp4")])
    assert _o(sheets, "video", h, "trang_thai") == "Xong"
    assert "chờ sửa n8n FB" in _o(sheets, "video", h, "ghi_chu_loi")
    assert _o(sheets, "Lịch đăng", hl, "Trạng thái", ID_TEAM_HUB, TIEU_DE_LICH) == "Chờ render"


def test_xong_tang_v_khi_da_co(ctx, sheets, drive, tmp_path):
    ngay = drive.tim_hoac_tao("2026-12-13", "TP")
    tm = drive.tim_hoac_tao("clip", ngay)
    drive.them("C1_c1_9x16_v1.mp4", tm)
    drive.them("C1_c1_9x16_v2.mp4", tm)
    _dong(sheets, "clip", id="C1", trang_thai="Chờ render")
    for viec in hang_doi(ctx, "clip"):
        with viec.chay():
            viec.xong([_tep(tmp_path, "C1_c1_9x16.mp4"), _tep(tmp_path, "C1_c2_9x16.mp4"), _tep(tmp_path, "khac.png")])
    ten = {f["name"] for f in drive.liet_ke(tm)}
    assert {"C1_c1_9x16_v3.mp4", "C1_c2_9x16_v1.mp4", "C1_9x16_v1.png"} <= ten


def test_chay_lai_cung_lo_khong_tao_file_trung(ctx, sheets, drive, tmp_path):
    _dong(sheets, "video", id="V1", trang_thai="Chờ render")
    for _ in range(2):  # chạy 2 lần cùng lô
        for viec in hang_doi(ctx, "video"):
            with viec.chay():
                viec.xong([_tep(tmp_path, "V1_9x16.mp4")])
    assert [t for _, t in drive.tai_len_log] == ["V1_9x16_v1.mp4"]


def test_ghi_sheet_theo_lo_va_thu_lai_429(ctx, sheets, tmp_path):
    _dong(sheets, "video", id="V1", trang_thai="Chờ render")
    sheets.loi_cho = [429, 503]
    viec = next(hang_doi(ctx, "video"))
    # 3 ô (trang_thai, so_lan_chay, cap_nhat) trong một batchUpdate, sau 2 lần lỗi
    assert sheets.so_lan_batch == 1 and len(sheets.lan_ghi[0]) == 3
    assert viec.dong["trang_thai"] == "Đang render"


# ----- khoi_dong, kiểm tra -----

def test_khoi_dong_doc_cau_hinh_font_logo(sheets, tmp_path):
    drive = FakeDrive()
    cache = drive.them("03", thu_muc=True)
    sheets.files[ID_SHEET_RENDER]["cau_hinh"] = [["khoa", "gia_tri"], ["thu_muc_cache", cache], ["giong", "HoaiMy"]]
    goi = []

    def http_get(url):
        goi.append(url)
        return b"font-or-logo"

    ctx = khoi_dong(sheets_service=sheets, drive=drive, thu_muc_lam_viec=tmp_path, http_get=http_get, repo=None)
    assert ctx.cau_hinh["giong"] == "HoaiMy"
    assert ctx.cau_hinh["thu_muc_thanh_pham"] == "1ErY3CfgXjx3teJRT4HkAGLWr_BJwsfIl"  # mặc định docs/09
    assert (ctx.thu_muc_font / "BeVietnamPro-Bold.ttf").exists()
    assert ctx.logo.read_bytes() == b"font-or-logo"
    fonts = drive.tim_thu_muc("fonts", cache)
    assert len(drive.liet_ke(fonts)) == 3  # đã cất vào Drive 03
    # Lần 2 (máy mới): chép từ Drive, không tải mạng
    goi.clear()
    khoi_dong(sheets_service=sheets, drive=drive, thu_muc_lam_viec=tmp_path / "may2", http_get=http_get, repo=None)
    assert all("google/fonts" not in u for u in goi)


def test_dem_cho_render(ctx, sheets):
    _dong(sheets, "video", id="V1", trang_thai="Chờ render")
    _dong(sheets, "video", id="V2", trang_thai="Xong")
    _dong(sheets, "clip", id="C1", trang_thai="Chờ render")
    kq = dem_cho_render(ctx, ("video", "clip", "anh"))
    assert kq["video"] == 1 and kq["clip"] == 1 and kq["anh"] == 0


def test_thu_ghi_sheet_tra_lai_gia_tri_cu(ctx, sheets):
    sheets.files[ID_SHEET_RENDER]["huong_dan"] = [["a"]]
    assert thu_ghi_sheet(ctx, o="A1") is True
    assert sheets.files[ID_SHEET_RENDER]["huong_dan"][0][0] == "a"


def test_thu_drive_tao_xoa(ctx, drive, tmp_path):
    assert thu_drive(ctx, tmp_path) is True
    assert drive.liet_ke("TP") == []
