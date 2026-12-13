"""Luật ghi tab Lịch đăng (Team Hub), docs/09 mục 4.

- Chỉ ghi dòng có `ID == lich_dang_id` và `Trạng thái` ∈ {Chờ render, Cần sửa}.
- Chỉ ghi 3 cột: `Link file Drive`, `Trạng thái = Chờ BOD`, `Ghi chú / Lỗi` (nối thêm, không xóa chữ cũ).
- Không ghi dòng `Kênh` có FB mà `Loại` bắt đầu bằng "Video" (n8n FB sẽ đăng thành bài chữ).
- Tìm cột theo tên, không theo vị trí.
"""
from __future__ import annotations

from dataclasses import dataclass

from .sheet import O, chuan_ten_cot

TAB = "Lịch đăng"
COT_ID = "ID"
COT_KENH = "Kênh"
COT_LOAI = "Loại"
COT_LINK = "Link file Drive"
COT_TRANG_THAI = "Trạng thái"
COT_GHI_CHU = "Ghi chú / Lỗi"

DUOC_GHI = {"chờ render", "cần sửa"}
TRANG_THAI_MOI = "Chờ BOD"


@dataclass
class KetQua:
    da_ghi: bool
    ly_do: str = ""


def _lay(dong: dict, cot: str) -> str:
    muc = chuan_ten_cot(cot)
    for k, v in dong.items():
        if isinstance(k, str) and chuan_ten_cot(k) == muc:
            return str(v or "").strip()
    return ""


def la_fb_video(kenh: str, loai: str) -> bool:
    k = kenh.upper()
    return ("FB" in k or "FACEBOOK" in k) and loai.strip().lower().startswith("video")


def xet(
    cac_dong: list[dict], tieu_de: list[str], lich_dang_id: str, link: str, id_render: str, gio: str, tab: str = TAB
) -> tuple[list[O], str]:
    """Logic thuần: trả (các ô cần ghi, lý do không ghi). Có ô thì lý do rỗng."""
    co = {chuan_ten_cot(t) for t in tieu_de}
    thieu = [c for c in (COT_ID, COT_KENH, COT_LOAI, COT_LINK, COT_TRANG_THAI, COT_GHI_CHU) if chuan_ten_cot(c) not in co]
    if thieu:
        return [], f"Lịch đăng thiếu cột: {', '.join(thieu)}"
    ma = (lich_dang_id or "").strip()
    if not ma:
        return [], ""
    trung = [d for d in cac_dong if _lay(d, COT_ID) == ma]
    if not trung:
        return [], f"Lịch đăng không có ID {ma}"
    if len(trung) > 1:
        return [], f"Lịch đăng có {len(trung)} dòng trùng ID {ma}, không ghi"
    dong = trung[0]
    trang_thai = _lay(dong, COT_TRANG_THAI)
    if trang_thai.lower() not in DUOC_GHI:
        return [], f"Lịch đăng {ma} đang '{trang_thai or 'trống'}', không ghi"
    if la_fb_video(_lay(dong, COT_KENH), _lay(dong, COT_LOAI)):
        return [], f"Lịch đăng {ma}: kênh FB + Loại Video, chờ sửa n8n FB; link chỉ ở VIVE Render"
    cu = _lay(dong, COT_GHI_CHU)
    them = f"Colab {gio}: {id_render}"
    hang = dong["_hang"]
    return [
        O(tab, hang, COT_LINK, link),
        O(tab, hang, COT_TRANG_THAI, TRANG_THAI_MOI),
        O(tab, hang, COT_GHI_CHU, f"{cu}\n{them}" if cu else them),
    ], ""


def cap_nhat(bang, lich_dang_id: str, link: str, id_render: str, gio: str, tab: str = TAB) -> KetQua:
    """Ghi link thành phẩm vào Lịch đăng theo luật trên. `bang` là sheet.Bang của Team Hub."""
    if not (lich_dang_id or "").strip():
        return KetQua(False, "")
    cac_dong = bang.doc(tab)
    cac_o, ly_do = xet(cac_dong, bang.tieu_de(tab), lich_dang_id, link, id_render, gio, tab)
    if not cac_o:
        return KetQua(False, ly_do)
    bang.ghi(cac_o)
    return KetQua(True)
