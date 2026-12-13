"""Phụ đề: ngắt dòng, tạo ASS (karaoke) và SRT. Logic thuần, không cần GPU.

Mốc thời gian tính bằng giây (float), tương đối với đầu clip.
"""
from __future__ import annotations

import re
from dataclasses import dataclass

# Màu VIVE (docs/03 mục 1)
MAU_TRANG = "#FFFFFF"
MAU_DEN = "#2B2B2A"
MAU_HONG = "#E8D2CC"

# Khung 1080x1920, vùng an toàn y 170-1500 (docs/09 mục 6.02)
RONG = 1080
CAO = 1920
VUNG_AN_TOAN = (170, 1500)

_KET_CAU = re.compile(r"[.!?…]+[\"'”’)\]]*$")
# Số tiền: 249.000 / 249,000 / 1.250.000đ / 99k ...
_SO = re.compile(r"^\d[\d.,]*$")
_DON_VI_TIEN = {"đ", "đồng", "d", "k", "nghìn", "ngàn", "triệu", "tr", "vnd", "vnđ", "%"}


@dataclass(frozen=True)
class Tu:
    """Một từ do Whisper trả về (hoặc tách từ .srt)."""

    chu: str
    bat_dau: float
    ket_thuc: float


def la_cuoi_cau(chu: str) -> bool:
    return bool(_KET_CAU.search(chu.strip()))


def _gop_cum(tu: list[Tu], kieu: bool | None = None) -> list[list[Tu]]:
    """Gộp từ thành cụm không được ngắt.

    - faster-whisper để khoảng trắng đầu cho từ mới; token không có khoảng trắng
      đầu là phần tiếp của từ trước (ví dụ " 249", ".000", "đ").
    - Số đi liền đơn vị tiền ("249.000 đ", "99 k") là một cụm.
    - Cụm có dấu nối ("chống-nắng", "A - B") không tách.
    """
    if not tu:
        return []
    kieu_khoang_trang = _kieu(tu) if kieu is None else kieu
    cum: list[list[Tu]] = []
    for i, t in enumerate(tu):
        sach = t.chu.strip()
        if not sach:
            continue
        if not cum:
            cum.append([t])
            continue
        truoc = cum[-1][-1].chu.strip()
        dinh = False
        if kieu_khoang_trang and not t.chu[:1].isspace():
            dinh = True
        elif truoc.endswith("-") or sach.startswith("-"):
            dinh = True
        elif sach.lower() in _DON_VI_TIEN and _SO.match(_bo_dau_cau(truoc)):
            dinh = True
        if dinh:
            cum[-1].append(t)
        else:
            cum.append([t])
    return cum


def _kieu(tu: list[Tu]) -> bool:
    """True nếu từ theo kiểu faster-whisper (từ mới có khoảng trắng đầu)."""
    return any(t.chu[:1].isspace() for t in tu[1:])


def _bo_dau_cau(chu: str) -> str:
    return chu.rstrip(",;:")


def _chu_cum(c: list[Tu], kieu_khoang_trang: bool) -> str:
    if kieu_khoang_trang:
        return "".join(t.chu for t in c).strip()
    return " ".join(t.chu.strip() for t in c)


def ngat_dong(
    tu: list[Tu],
    toi_da_ky_tu: int = 28,
    toi_da_dong: int = 2,
    khoang_ngung: float = 1.0,
) -> list[list[list[Tu]]]:
    """Chia từ thành các khung phụ đề.

    Trả về list khung; mỗi khung là list dòng (≤ toi_da_dong); mỗi dòng là list Tu.
    Mỗi dòng ≤ toi_da_ky_tu ký tự (trừ khi một cụm không ngắt được đã dài hơn).
    Sang khung mới khi hết chỗ, khi hết câu, hoặc khi người nói ngừng > khoang_ngung giây.
    Không ngắt giữa số tiền hay cụm có dấu nối.
    """
    kieu = _kieu(tu)
    cac_cum = _gop_cum(tu, kieu)
    khung: list[list[list[Tu]]] = []
    dong_hien: list[Tu] = []
    dong_chu = ""
    cac_dong: list[list[Tu]] = []

    def chot_dong():
        nonlocal dong_hien, dong_chu
        if dong_hien:
            cac_dong.append(dong_hien)
        dong_hien, dong_chu = [], ""

    def chot_khung():
        nonlocal cac_dong
        chot_dong()
        if cac_dong:
            khung.append(cac_dong)
        cac_dong = []

    truoc: Tu | None = None
    for c in cac_cum:
        chu = _chu_cum(c, kieu)
        if truoc is not None and c[0].bat_dau - truoc.ket_thuc > khoang_ngung:
            chot_khung()
        moi = f"{dong_chu} {chu}" if dong_chu else chu
        if dong_hien and len(moi) > toi_da_ky_tu:
            chot_dong()
            if len(cac_dong) >= toi_da_dong:
                chot_khung()
            moi = chu
        dong_hien = dong_hien + c
        dong_chu = moi
        truoc = c[-1]
        if la_cuoi_cau(chu):
            chot_khung()
    chot_khung()
    return khung


def _chu_dong(dong: list[Tu], kieu: bool) -> str:
    return " ".join(_chu_cum(c, kieu) for c in _gop_cum(dong, kieu))


def _gio_ass(giay: float) -> str:
    cs = max(0, int(round(giay * 100)))
    h, cs = divmod(cs, 360000)
    m, cs = divmod(cs, 6000)
    s, cs = divmod(cs, 100)
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def _gio_srt(giay: float) -> str:
    ms = max(0, int(round(giay * 1000)))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def mau_ass(hex_mau: str, alpha: int = 0) -> str:
    """'#E8D2CC' -> '&H00CCD2E8' (ASS: &HAABBGGRR)."""
    h = hex_mau.lstrip("#")
    r, g, b = h[0:2], h[2:4], h[4:6]
    return f"&H{alpha:02X}{b}{g}{r}".upper()


def _thoat_ass(chu: str) -> str:
    return chu.replace("\\", "\\\\").replace("{", "(").replace("}", ")")


def tao_ass(
    tu: list[Tu],
    rong: int = RONG,
    cao: int = CAO,
    font: str = "Be Vietnam Pro",
    co_chu: int = 68,
    vien: int = 4,
    vung_an_toan: tuple[int, int] = VUNG_AN_TOAN,
    toi_da_ky_tu: int = 28,
    toi_da_dong: int = 2,
) -> str:
    """Tạo file ASS: Be Vietnam Pro 700, chữ trắng viền #2B2B2A, từ đã/đang đọc tô #E8D2CC (\\k).

    Phụ đề canh giữa dưới, đáy khối chữ ở y = vung_an_toan[1].
    """
    kieu = _kieu(tu)
    le_duoi = cao - vung_an_toan[1]
    dau = [
        "[Script Info]",
        "ScriptType: v4.00+",
        f"PlayResX: {rong}",
        f"PlayResY: {cao}",
        "WrapStyle: 2",
        "ScaledBorderAndShadow: yes",
        "",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, "
        "Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, "
        "Alignment, MarginL, MarginR, MarginV, Encoding",
        # \k: chữ hiện màu Secondary (trắng) tới lượt thì đổi sang Primary (hồng).
        f"Style: VIVE,{font},{co_chu},{mau_ass(MAU_HONG)},{mau_ass(MAU_TRANG)},{mau_ass(MAU_DEN)},"
        f"&H00000000,-1,0,0,0,100,100,0,0,1,{vien},0,2,60,60,{le_duoi},1",
        "",
        "[Events]",
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ]
    dong_ra = []
    for k in ngat_dong(tu, toi_da_ky_tu, toi_da_dong):
        bat_dau = k[0][0].bat_dau
        ket_thuc = k[-1][-1].ket_thuc
        moc = bat_dau
        phan_dong = []
        for dong in k:
            phan = []
            for c in _gop_cum(dong, kieu):
                cs = max(1, int(round((c[-1].ket_thuc - moc) * 100)))
                moc = c[-1].ket_thuc
                phan.append(f"{{\\k{cs}}}{_thoat_ass(_chu_cum(c, kieu))}")
            phan_dong.append(" ".join(phan))
        noi = "\\N".join(phan_dong)
        dong_ra.append(f"Dialogue: 0,{_gio_ass(bat_dau)},{_gio_ass(ket_thuc)},VIVE,,0,0,0,,{noi}")
    return "\n".join(dau + dong_ra) + "\n"


def tao_srt(tu: list[Tu], toi_da_ky_tu: int = 28, toi_da_dong: int = 2) -> str:
    """SRT cùng cách ngắt khung với ASS (để người sửa tay)."""
    kieu = _kieu(tu)
    khoi = []
    for i, k in enumerate(ngat_dong(tu, toi_da_ky_tu, toi_da_dong), start=1):
        chu = "\n".join(_chu_dong(d, kieu) for d in k)
        khoi.append(f"{i}\n{_gio_srt(k[0][0].bat_dau)} --> {_gio_srt(k[-1][-1].ket_thuc)}\n{chu}\n")
    return "\n".join(khoi)


_MOC_SRT = re.compile(
    r"(\d+):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d+):(\d{2}):(\d{2})[,.](\d{1,3})"
)


def _giay(h, m, s, ms) -> float:
    return int(h) * 3600 + int(m) * 60 + int(s) + int(ms.ljust(3, "0")) / 1000


def doc_srt(noi_dung: str) -> list[tuple[float, float, str]]:
    """Đọc SRT -> list (bắt đầu, kết thúc, chữ). Chữ nhiều dòng nối bằng dấu cách."""
    ra = []
    for khoi in re.split(r"\n\s*\n", noi_dung.replace("\r\n", "\n").strip()):
        dong = [d for d in khoi.split("\n") if d.strip()]
        for i, d in enumerate(dong):
            m = _MOC_SRT.search(d)
            if m:
                chu = " ".join(x.strip() for x in dong[i + 1 :])
                ra.append((_giay(*m.groups()[:4]), _giay(*m.groups()[4:]), chu))
                break
    return ra


def tu_tu_srt(noi_dung: str) -> list[Tu]:
    """Tách SRT (người đã sửa tay) thành từ; chia thời gian mỗi khung theo độ dài chữ."""
    ra: list[Tu] = []
    for bat_dau, ket_thuc, chu in doc_srt(noi_dung):
        cac_tu = chu.split()
        if not cac_tu:
            continue
        tong = sum(len(t) for t in cac_tu)
        moc = bat_dau
        for t in cac_tu:
            dai = (ket_thuc - bat_dau) * len(t) / tong
            ra.append(Tu(t, round(moc, 3), round(moc + dai, 3)))
            moc += dai
    return ra
