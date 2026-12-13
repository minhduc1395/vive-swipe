"""Google Drive API v3: tìm/tạo thư mục, tải lên, tải về, đặt tên `<id>_<ti-le>_v<n>.<ext>`."""
from __future__ import annotations

import re
from pathlib import Path

from .sheet import thu_lai

MIME_THU_MUC = "application/vnd.google-apps.folder"
_TI_LE = re.compile(r"(?:^|_)(\d{1,2}x\d{1,2})(?=_|$)")


def link(file_id: str) -> str:
    """Dạng link n8n đọc được id."""
    return f"https://drive.google.com/file/d/{file_id}/view"


def lay_id(chuoi: str) -> str:
    """Lấy id file từ link Drive (…/d/<id>/…, ?id=<id>) hoặc id trần."""
    s = (chuoi or "").strip()
    for mau in (r"/d/([A-Za-z0-9_-]{10,})", r"[?&]id=([A-Za-z0-9_-]{10,})", r"/folders/([A-Za-z0-9_-]{10,})"):
        m = re.search(mau, s)
        if m:
            return m.group(1)
    if re.fullmatch(r"[A-Za-z0-9_-]{10,}", s):
        return s
    raise ValueError(f"không đọc được id Drive từ {chuoi!r}")


def tach_ti_le(ten_goc: str) -> tuple[str, str | None]:
    """'R12_c1_9x16' -> ('R12_c1', '9x16'); 'R12' -> ('R12', None)."""
    m = None
    for m in _TI_LE.finditer(ten_goc):
        pass
    if not m:
        return ten_goc, None
    con = (ten_goc[: m.start()] + ten_goc[m.end():]).strip("_")
    con = re.sub(r"_+", "_", con)
    return con, m.group(1)


def dat_ten(goc: str, ti_le: str, ext: str, ten_da_co: list[str] | set[str]) -> str:
    """`<goc>_<ti_le>_v<n>.<ext>`, n = lớn nhất đã có + 1 (bắt đầu 1)."""
    ext = ext.lstrip(".").lower()
    mau = re.compile(rf"^{re.escape(goc)}_{re.escape(ti_le)}_v(\d+)\.{re.escape(ext)}$", re.IGNORECASE)
    cac_n = [int(m.group(1)) for t in ten_da_co if (m := mau.match(t))]
    return f"{goc}_{ti_le}_v{max(cac_n, default=0) + 1}.{ext}"


def _thoat_q(s: str) -> str:
    return s.replace("\\", "\\\\").replace("'", "\\'")


class Drive:
    def __init__(self, service, ngu=None):
        self.service = service
        self._ngu = ngu

    def _goi(self, yeu_cau):
        if self._ngu is None:
            return thu_lai(yeu_cau.execute)
        return thu_lai(yeu_cau.execute, ngu=self._ngu)

    def _tim(self, q: str) -> list[dict]:
        ra, trang = [], None
        while True:
            kq = self._goi(
                self.service.files().list(
                    q=q,
                    fields="nextPageToken, files(id, name, mimeType, modifiedTime)",
                    orderBy="modifiedTime desc",
                    pageSize=1000,
                    pageToken=trang,
                    supportsAllDrives=True,
                    includeItemsFromAllDrives=True,
                )
            )
            ra += kq.get("files", [])
            trang = kq.get("nextPageToken")
            if not trang:
                return ra

    def liet_ke(self, thu_muc: str) -> list[dict]:
        return self._tim(f"'{_thoat_q(thu_muc)}' in parents and trashed = false")

    def tim_thu_muc(self, ten: str, cha: str) -> str | None:
        kq = self._tim(
            f"name = '{_thoat_q(ten)}' and '{_thoat_q(cha)}' in parents "
            f"and mimeType = '{MIME_THU_MUC}' and trashed = false"
        )
        return kq[0]["id"] if kq else None

    def tao_thu_muc(self, ten: str, cha: str) -> str:
        kq = self._goi(
            self.service.files().create(
                body={"name": ten, "mimeType": MIME_THU_MUC, "parents": [cha]},
                fields="id",
                supportsAllDrives=True,
            )
        )
        return kq["id"]

    def tim_hoac_tao(self, ten: str, cha: str) -> str:
        return self.tim_thu_muc(ten, cha) or self.tao_thu_muc(ten, cha)

    def tim_theo_ten(self, ten: str) -> list[dict]:
        """Mọi file (không phải thư mục) đúng tên, mới sửa trước."""
        return self._tim(f"name = '{_thoat_q(ten)}' and mimeType != '{MIME_THU_MUC}' and trashed = false")

    def lay_ten(self, file_id: str) -> str:
        kq = self._goi(self.service.files().get(fileId=file_id, fields="name", supportsAllDrives=True))
        return kq.get("name", "")

    def tai_len(self, duong_dan: str | Path, thu_muc: str, ten: str) -> str:
        from googleapiclient.http import MediaFileUpload

        media = MediaFileUpload(str(duong_dan), resumable=True, chunksize=32 * 1024 * 1024)
        yeu_cau = self.service.files().create(
            body={"name": ten, "parents": [thu_muc]}, media_body=media, fields="id", supportsAllDrives=True
        )
        kq = None
        while kq is None:
            _, kq = thu_lai(yeu_cau.next_chunk)
        return kq["id"]

    def tai_ve(self, file_id: str, dich: str | Path) -> Path:
        from googleapiclient.http import MediaIoBaseDownload

        dich = Path(dich)
        dich.parent.mkdir(parents=True, exist_ok=True)
        yeu_cau = self.service.files().get_media(fileId=file_id, supportsAllDrives=True)
        with open(dich, "wb") as f:
            tai = MediaIoBaseDownload(f, yeu_cau, chunksize=64 * 1024 * 1024)
            xong = False
            while not xong:
                _, xong = thu_lai(tai.next_chunk)
        return dich

    def xoa(self, file_id: str) -> None:
        self._goi(self.service.files().delete(fileId=file_id, supportsAllDrives=True))

    def tai_thu_muc_ve(self, thu_muc: str, dich: str | Path) -> Path:
        dich = Path(dich)
        dich.mkdir(parents=True, exist_ok=True)
        for f in self.liet_ke(thu_muc):
            if f.get("mimeType") == MIME_THU_MUC:
                self.tai_thu_muc_ve(f["id"], dich / f["name"])
            else:
                self.tai_ve(f["id"], dich / f["name"])
        return dich

    def tai_thu_muc_len(self, nguon: str | Path, cha: str, ten: str) -> str:
        thu_muc = self.tim_hoac_tao(ten, cha)
        co_san = {f["name"] for f in self.liet_ke(thu_muc)}
        for p in sorted(Path(nguon).iterdir()):
            if p.name.startswith("."):
                continue
            if p.is_dir():
                self.tai_thu_muc_len(p, thu_muc, p.name)
            elif p.name not in co_san:
                self.tai_len(p, thu_muc, p.name)
        return thu_muc
