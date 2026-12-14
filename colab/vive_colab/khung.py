"""Khung chung cho mọi notebook (docs/09 mục 5).

    from vive_colab import khoi_dong, hang_doi
    ctx = khoi_dong()
    for viec in hang_doi(ctx, "video"):
        with viec.chay():
            tep = dung_video(ctx, viec.dong)        # list[Path]
            viec.xong(tep, kenh_lich_dang="9x16")
"""
from __future__ import annotations

import shutil
import traceback
import urllib.request
from contextlib import contextmanager
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from pathlib import Path
from typing import Callable, Iterator

from . import lich_dang
from .cau_hinh import (
    FONT,
    ID_SHEET_RENDER,
    LOGO_REPO,
    REPO_RAW,
    TAB_CAU_HINH,
    TAB_HANG_DOI,
    TAB_HUONG_DAN,
    THU_MUC_FONT_DRIVE,
    bay_gio,
    dinh_dang_gio,
    doc_cau_hinh,
    doc_gio,
)
from .drive import Drive, dat_ten, link, tach_ti_le
from .sheet import O, Bang

CHO = "Chờ render"
DANG = "Đang render"
XONG = "Xong"
LOI = "Lỗi"
QUA_HAN = timedelta(hours=2)
TOI_DA_LAN = 3
COT_CAN = ("id", "trang_thai", "so_lan_chay", "cap_nhat", "link_thanh_pham", "ghi_chu_loi")
DUOI_PHU = {".srt", ".ass", ".vtt", ".txt", ".json"}
SCOPES = ["https://www.googleapis.com/auth/spreadsheets", "https://www.googleapis.com/auth/drive"]


@dataclass
class Ctx:
    render: Bang  # Sheet VIVE Render
    team_hub: Bang  # Team Hub (tab Lịch đăng)
    drive: Drive
    cau_hinh: dict
    thu_muc_cache: Path
    thu_muc_font: Path | None = None
    logo: Path | None = None
    gio: Callable[[], datetime] = bay_gio
    nhat_ky: list[str] = field(default_factory=list)

    def ghi_nhat_ky(self, chu: str) -> None:
        self.nhat_ky.append(chu)
        print(chu)


def _http_get(url: str) -> bytes:
    with urllib.request.urlopen(url, timeout=60) as r:
        return r.read()


def chuan_bi_font(drive, thu_muc_cache: str, dich: Path, http_get: Callable[[str], bytes] = _http_get) -> Path:
    """Chép font từ Drive `03/fonts`; thiếu file nào thì tải Google Fonts rồi cất vào Drive."""
    dich.mkdir(parents=True, exist_ok=True)
    thu_muc = drive.tim_hoac_tao(THU_MUC_FONT_DRIVE, thu_muc_cache)
    co_san = {f["name"]: f["id"] for f in drive.liet_ke(thu_muc)}
    for ten, url in FONT.items():
        p = dich / ten
        if p.exists():
            continue
        if ten in co_san:
            drive.tai_ve(co_san[ten], p)
        else:
            p.write_bytes(http_get(url))
            drive.tai_len(p, thu_muc, ten)
    return dich


def chuan_bi_logo(dich: Path, http_get: Callable[[str], bytes] = _http_get, repo: Path | None = None) -> Path:
    """Logo chữ "vive": lấy từ bản clone repo nếu có, không thì tải raw GitHub."""
    dich.parent.mkdir(parents=True, exist_ok=True)
    if repo and (repo / LOGO_REPO).exists():
        shutil.copyfile(repo / LOGO_REPO, dich)
    elif not dich.exists():
        dich.write_bytes(http_get(f"{REPO_RAW}/{LOGO_REPO}"))
    return dich


def _dich_vu_colab():
    from google.colab import auth  # type: ignore

    auth.authenticate_user()
    import google.auth
    from googleapiclient.discovery import build

    creds, _ = google.auth.default(scopes=SCOPES)
    return (
        build("sheets", "v4", credentials=creds, cache_discovery=False),
        build("drive", "v3", credentials=creds, cache_discovery=False),
    )


def khoi_dong(
    sheets_service=None,
    drive=None,
    thu_muc_lam_viec: str | Path = "/content",
    tai_font: bool = True,
    tai_logo: bool = True,
    http_get: Callable[[str], bytes] = _http_get,
    repo: str | Path | None = "/content/vive-swipe",
    gio: Callable[[], datetime] = bay_gio,
    ngu=None,
) -> Ctx:
    """Xác thực, đọc `cau_hinh`, chép font và logo vào `/content/cache`.

    Trên Colab gọi không tham số. Khi test truyền `sheets_service` giả và `drive` giả (cùng phương thức với Drive).
    """
    if sheets_service is None or drive is None:
        sv_sheets, sv_drive = _dich_vu_colab()
        sheets_service = sheets_service or sv_sheets
        drive = drive or Drive(sv_drive)
    kw = {"ngu": ngu} if ngu else {}
    render = Bang(sheets_service, ID_SHEET_RENDER, **kw)
    cau_hinh = doc_cau_hinh(render.doc_tho(TAB_CAU_HINH))
    team_hub = Bang(sheets_service, cau_hinh["id_team_hub"], **kw)
    cache = Path(thu_muc_lam_viec) / "cache"
    cache.mkdir(parents=True, exist_ok=True)
    ctx = Ctx(render=render, team_hub=team_hub, drive=drive, cau_hinh=cau_hinh, thu_muc_cache=cache, gio=gio)
    if tai_font:
        ctx.thu_muc_font = chuan_bi_font(drive, cau_hinh["thu_muc_cache"], cache / "fonts", http_get)
    if tai_logo:
        ctx.logo = chuan_bi_logo(cache / "vive-logo-chu.png", http_get, Path(repo) if repo else None)
    return ctx


def _so(s) -> int:
    try:
        return int(float(str(s).strip() or 0))
    except ValueError:
        return 0


def duoc_chay(dong: dict, bay_gio_: datetime) -> bool:
    """Chọn dòng: `Chờ render`, hoặc `Đang render` mà `cap_nhat` cũ hơn 2 giờ; bỏ dòng `so_lan_chay ≥ 3`."""
    if _so(dong.get("so_lan_chay")) >= TOI_DA_LAN:
        return False
    tt = str(dong.get("trang_thai") or "").strip()
    if tt == CHO:
        return True
    if tt == DANG:
        luc = doc_gio(str(dong.get("cap_nhat") or ""))
        return luc is None or bay_gio_ - luc > QUA_HAN
    return False


class Viec:
    """Một dòng hàng đợi đang dựng."""

    def __init__(self, ctx: Ctx, tab: str, dong: dict):
        self.ctx = ctx
        self.tab = tab
        self.dong = dong
        self.hang = dong["_hang"]
        self.id = str(dong.get("id") or "").strip() or f"dong{self.hang}"
        self.da_xong = False
        self.link: list[str] = []

    def _ghi(self, **cot) -> None:
        self.ctx.render.ghi([O(self.tab, self.hang, k, v) for k, v in cot.items()])
        self.dong.update(cot)

    def bat_dau(self) -> None:
        so_lan = _so(self.dong.get("so_lan_chay")) + 1
        self._ghi(trang_thai=DANG, so_lan_chay=so_lan, cap_nhat=dinh_dang_gio(self.ctx.gio()))

    @contextmanager
    def chay(self) -> Iterator["Viec"]:
        """Lỗi trong khối: ghi `Lỗi` + `ghi_chu_loi` (300 ký tự đầu), không dừng vòng lặp."""
        try:
            yield self
        except Exception as e:  # noqa: BLE001
            traceback.print_exc()
            self._bao_loi(f"{type(e).__name__}: {e}")
        except KeyboardInterrupt:
            self._bao_loi("Dừng tay giữa chừng")
            raise
        else:
            if not self.da_xong:
                self._bao_loi("Khối dựng kết thúc mà không gọi viec.xong()")

    def _bao_loi(self, chu: str) -> None:
        self.ctx.ghi_nhat_ky(f"[{self.tab}] {self.id}: Lỗi: {chu[:300]}")
        try:
            self._ghi(trang_thai=LOI, ghi_chu_loi=chu[:300], cap_nhat=dinh_dang_gio(self.ctx.gio()))
        except Exception:  # noqa: BLE001
            traceback.print_exc()

    def xong(self, tep: list[str | Path], kenh_lich_dang: str | None = "9x16") -> list[str]:
        """Tải file lên Drive `thu_muc_thanh_pham/<ngày>/<tab>/`, ghi link + Xong, cập nhật Lịch đăng."""
        tep = [Path(p) for p in tep]
        if not tep:
            raise ValueError("không có file thành phẩm")
        drive = self.ctx.drive
        ngay = self.ctx.gio().strftime("%Y-%m-%d")
        thu_muc_ngay = drive.tim_hoac_tao(ngay, self.ctx.cau_hinh["thu_muc_thanh_pham"])
        thu_muc = drive.tim_hoac_tao(self.tab, thu_muc_ngay)
        ten_da_co = {f["name"] for f in drive.liet_ke(thu_muc)}
        cho_lich: str | None = None
        cac_link = []
        for p in tep:
            con, ti_le = tach_ti_le(p.stem)
            goc = con if con.startswith(self.id) else self.id
            ti_le = ti_le or kenh_lich_dang or "goc"
            ten = dat_ten(goc, ti_le, p.suffix, ten_da_co)
            ten_da_co.add(ten)
            lk = link(drive.tai_len(p, thu_muc, ten))
            cac_link.append(lk)
            if cho_lich is None and p.suffix.lower() not in DUOI_PHU and (kenh_lich_dang in (None, ti_le)):
                cho_lich = lk
        gio = dinh_dang_gio(self.ctx.gio())
        self.link = cac_link
        self._ghi(trang_thai=XONG, link_thanh_pham=" ; ".join(cac_link), ghi_chu_loi="", cap_nhat=gio)
        self.da_xong = True

        lich_id = str(self.dong.get("lich_dang_id") or "").strip()
        if lich_id:
            ly_do = ""
            if cho_lich is None:
                ly_do = f"không có file {kenh_lich_dang} cho Lịch đăng"
            else:
                try:
                    kq = lich_dang.cap_nhat(
                        self.ctx.team_hub, lich_id, cho_lich, self.id, gio,
                        tab=self.ctx.cau_hinh.get("tab_lich_dang", lich_dang.TAB),
                    )
                    ly_do = kq.ly_do
                except Exception as e:  # noqa: BLE001
                    traceback.print_exc()
                    ly_do = f"lỗi ghi Lịch đăng: {type(e).__name__}: {e}"
            if ly_do:
                self.ctx.ghi_nhat_ky(f"[{self.tab}] {self.id}: {ly_do}")
                self._ghi(ghi_chu_loi=ly_do[:300])
        self.ctx.ghi_nhat_ky(f"[{self.tab}] {self.id}: Xong, {len(cac_link)} file")
        return cac_link


def hang_doi(ctx: Ctx, tab: str) -> Iterator[Viec]:
    """Duyệt các dòng cần dựng của tab. Trước khi trả mỗi dòng: ghi `Đang render`, `so_lan_chay += 1`, `cap_nhat`."""
    cac_dong = ctx.render.doc(tab)
    tieu_de = set(ctx.render.tieu_de(tab))
    thieu = [c for c in COT_CAN if c not in tieu_de]
    if thieu:
        raise KeyError(f"tab {tab!r} thiếu cột: {', '.join(thieu)}")
    bay_gio_ = ctx.gio()
    chon = [d for d in cac_dong if duoc_chay(d, bay_gio_)]
    ctx.ghi_nhat_ky(f"[{tab}] {len(chon)} dòng cần dựng / {len(cac_dong)} dòng")
    for d in chon:
        viec = Viec(ctx, tab, d)
        viec.bat_dau()
        yield viec


def dem_cho_render(ctx: Ctx, cac_tab=TAB_HANG_DOI) -> dict[str, int]:
    """Số dòng sẽ được dựng ở mỗi tab (không ghi gì)."""
    ra = {}
    bg = ctx.gio()
    for tab in cac_tab:
        try:
            ra[tab] = sum(1 for d in ctx.render.doc(tab) if duoc_chay(d, bg))
        except Exception as e:  # noqa: BLE001
            ra[tab] = -1
            ctx.ghi_nhat_ky(f"[{tab}] không đọc được: {e}")
    return ra


def thu_ghi_sheet(ctx: Ctx, tab: str = TAB_HUONG_DAN, o: str = "Z1") -> bool:
    """Ghi thử 1 ô ở tab `huong_dan` rồi trả lại giá trị cũ."""
    sv = ctx.render.service.spreadsheets().values()
    pham_vi = f"'{tab}'!{o}"
    cu = sv.get(spreadsheetId=ctx.render.id_file, range=pham_vi).execute().get("values", [[""]])
    cu_gt = cu[0][0] if cu and cu[0] else ""
    thu = f"kiem_tra {dinh_dang_gio(ctx.gio())}"
    sv.update(spreadsheetId=ctx.render.id_file, range=pham_vi, valueInputOption="RAW", body={"values": [[thu]]}).execute()
    doc_lai = sv.get(spreadsheetId=ctx.render.id_file, range=pham_vi).execute().get("values", [[""]])
    sv.update(spreadsheetId=ctx.render.id_file, range=pham_vi, valueInputOption="RAW", body={"values": [[cu_gt]]}).execute()
    return bool(doc_lai and doc_lai[0] and doc_lai[0][0] == thu)


def thu_drive(ctx: Ctx, thu_muc_lam_viec: str | Path = "/content") -> bool:
    """Tạo rồi xóa 1 file thử trong Drive `02 Thành phẩm`."""
    p = Path(thu_muc_lam_viec) / "kiem_tra_drive.txt"
    p.write_text("vive_colab kiem tra\n", encoding="utf-8")
    fid = ctx.drive.tai_len(p, ctx.cau_hinh["thu_muc_thanh_pham"], "_kiem_tra_xoa_duoc.txt")
    ctx.drive.xoa(fid)
    p.unlink(missing_ok=True)
    return True
