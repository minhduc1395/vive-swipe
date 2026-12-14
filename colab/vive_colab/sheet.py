"""Đọc/ghi Google Sheet bằng Sheets API v4: đọc theo tên cột, ghi theo lô, thử lại khi 429/5xx."""
from __future__ import annotations

import random
import time
from dataclasses import dataclass
from typing import Any, Callable

MA_THU_LAI = {429, 500, 502, 503, 504}


def ma_loi(e: BaseException) -> int | None:
    """Lấy mã HTTP từ googleapiclient.errors.HttpError (hoặc lỗi giả có .resp.status / .status_code)."""
    resp = getattr(e, "resp", None)
    for gia_tri in (getattr(resp, "status", None), getattr(e, "status_code", None)):
        try:
            if gia_tri is not None:
                return int(gia_tri)
        except (TypeError, ValueError):
            pass
    return None


def thu_lai(
    fn: Callable[[], Any],
    so_lan: int = 6,
    ngu: Callable[[float], None] = time.sleep,
    gian_cach: float = 2.0,
) -> Any:
    """Gọi fn; gặp 429/5xx thì chờ gian_cach * 2^lần (+ ngẫu nhiên) rồi thử lại."""
    for lan in range(so_lan):
        try:
            return fn()
        except Exception as e:  # noqa: BLE001
            if ma_loi(e) not in MA_THU_LAI or lan == so_lan - 1:
                raise
            ngu(gian_cach * (2**lan) + random.uniform(0, 1))
    raise RuntimeError("không tới được")  # pragma: no cover


def cot_chu(so: int) -> str:
    """0 -> A, 25 -> Z, 26 -> AA (cột tính từ 0)."""
    chu = ""
    so += 1
    while so:
        so, du = divmod(so - 1, 26)
        chu = chr(65 + du) + chu
    return chu


def ten_tab(tab: str) -> str:
    return "'" + tab.replace("'", "''") + "'"


def chuan_ten_cot(ten: str) -> str:
    return " ".join(str(ten).split()).lower()


@dataclass
class O:
    """Một ô cần ghi: hang tính từ 1 (như trên Sheet), cot là tên cột (hàng 1)."""

    tab: str
    hang: int
    cot: str
    gia_tri: Any


class Bang:
    """Một bảng tính (spreadsheet) và các tab của nó."""

    def __init__(self, service, id_file: str, ngu: Callable[[float], None] = time.sleep):
        self.service = service
        self.id_file = id_file
        self.ngu = ngu
        self._tieu_de: dict[str, list[str]] = {}

    def doc_tho(self, tab: str) -> list[list[str]]:
        kq = thu_lai(
            lambda: self.service.spreadsheets()
            .values()
            .get(spreadsheetId=self.id_file, range=ten_tab(tab), valueRenderOption="FORMATTED_VALUE")
            .execute(),
            ngu=self.ngu,
        )
        return [[("" if o is None else str(o)) for o in hang] for hang in kq.get("values", [])]

    def doc(self, tab: str) -> list[dict]:
        """Đọc tab thành list dict theo tên cột hàng 1. Mỗi dict có thêm khóa `_hang` (số hàng trên Sheet)."""
        tho = self.doc_tho(tab)
        if not tho:
            self._tieu_de[tab] = []
            return []
        tieu_de = [str(t).strip() for t in tho[0]]
        self._tieu_de[tab] = tieu_de
        ra = []
        for i, hang in enumerate(tho[1:], start=2):
            if not any(str(o).strip() for o in hang):
                continue
            d = {ten: (hang[j] if j < len(hang) else "") for j, ten in enumerate(tieu_de) if ten}
            d["_hang"] = i
            ra.append(d)
        return ra

    def tieu_de(self, tab: str) -> list[str]:
        if tab not in self._tieu_de:
            self.doc(tab)
        return self._tieu_de[tab]

    def vi_tri_cot(self, tab: str, cot: str) -> int:
        """Vị trí cột theo tên (không phân biệt hoa thường, khoảng trắng thừa)."""
        muc = chuan_ten_cot(cot)
        for j, ten in enumerate(self.tieu_de(tab)):
            if chuan_ten_cot(ten) == muc:
                return j
        raise KeyError(f"tab {tab!r} không có cột {cot!r}")

    def ghi(self, cac_o: list[O]) -> None:
        """Ghi nhiều ô trong một lần gọi values.batchUpdate (RAW)."""
        if not cac_o:
            return
        du_lieu = [
            {
                "range": f"{ten_tab(o.tab)}!{cot_chu(self.vi_tri_cot(o.tab, o.cot))}{o.hang}",
                "values": [[o.gia_tri]],
            }
            for o in cac_o
        ]
        than = {"valueInputOption": "RAW", "data": du_lieu}
        thu_lai(
            lambda: self.service.spreadsheets()
            .values()
            .batchUpdate(spreadsheetId=self.id_file, body=than)
            .execute(),
            ngu=self.ngu,
        )
