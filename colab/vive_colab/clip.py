"""Cắt clip dọc có phụ đề (notebook 02, docs/09 mục 6.02).

- `chon_doan`, `doc_doan_chon`, `lenh_ffmpeg`: logic thuần, có test.
- `boc_bang`, `chuan_bi_mo_hinh`, `cat_clip_dong`: chạy trên Colab (GPU), nhận đối tượng giả khi test.
"""
from __future__ import annotations

import re
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

from .phu_de import Tu, la_cuoi_cau, tao_ass, tao_srt, tu_tu_srt

KHOANG_LANG = 1.5  # giây
MO_HINH_HF = "Systran/faster-whisper-large-v3"
THU_MUC_MO_HINH_DRIVE = "whisper-large-v3"


@dataclass(frozen=True)
class Doan:
    bat_dau: float
    ket_thuc: float

    @property
    def do_dai(self) -> float:
        return self.ket_thuc - self.bat_dau


_MOC = re.compile(r"^\s*(?:(\d+):)?(\d{1,3}):(\d{1,2}(?:[.,]\d+)?)\s*$")


def _doc_moc(s: str) -> float:
    m = _MOC.match(s)
    if not m:
        raise ValueError(f"mốc thời gian sai: {s!r} (đúng dạng mm:ss)")
    h, mm, ss = m.groups()
    return int(h or 0) * 3600 + int(mm) * 60 + float(ss.replace(",", "."))


def doc_doan_chon(doan_chon: str) -> list[Doan]:
    """'00:12-00:48;1:05-1:40' -> [Doan(12,48), Doan(65,100)]."""
    ra = []
    for phan in re.split(r"[;\n]", doan_chon or ""):
        phan = phan.strip()
        if not phan:
            continue
        if "-" not in phan:
            raise ValueError(f"đoạn sai: {phan!r} (đúng dạng mm:ss-mm:ss)")
        a, b = phan.split("-", 1)
        d = Doan(_doc_moc(a), _doc_moc(b))
        if d.ket_thuc <= d.bat_dau:
            raise ValueError(f"đoạn sai: {phan!r} (kết thúc phải sau bắt đầu)")
        ra.append(d)
    return ra


def _chia_cau(tu: list[Tu]) -> list[list[Tu]]:
    """Câu kết thúc ở dấu . ! ? … hoặc khi ngừng nói > KHOANG_LANG."""
    cau: list[list[Tu]] = []
    hien: list[Tu] = []
    for i, t in enumerate(tu):
        hien.append(t)
        sau = tu[i + 1] if i + 1 < len(tu) else None
        if la_cuoi_cau(t.chu) or sau is None or sau.bat_dau - t.ket_thuc > KHOANG_LANG:
            cau.append(hien)
            hien = []
    return cau


def _diem(tu: list[Tu], toi_da_giay: float) -> float:
    dai = tu[-1].ket_thuc - tu[0].bat_dau
    if dai <= 0:
        return -1e9
    mat_do = len(tu) / dai
    lang = sum(
        1 for a, b in zip(tu, tu[1:]) if b.bat_dau - a.ket_thuc > KHOANG_LANG
    )
    # Ưu tiên nhiều từ/giây, đủ dài (≥ 60% tối đa), ít khoảng lặng.
    du_dai = min(1.0, dai / (0.6 * toi_da_giay))
    return mat_do * du_dai - 1.0 * lang


def _ung_vien(tu: list[Tu], toi_da_giay: float) -> list[list[Tu]]:
    cau = _chia_cau(tu)
    ra = []
    for i in range(len(cau)):
        gom: list[Tu] = []
        for j in range(i, len(cau)):
            thu = gom + cau[j]
            if thu[-1].ket_thuc - thu[0].bat_dau > toi_da_giay:
                break
            gom = thu
            ra.append(gom)
    if not ra:
        # Không câu nào vừa: cắt theo từ, mỗi cửa sổ ≤ toi_da_giay.
        i = 0
        while i < len(tu):
            j = i
            while j + 1 < len(tu) and tu[j + 1].ket_thuc - tu[i].bat_dau <= toi_da_giay:
                j += 1
            ra.append(tu[i : j + 1])
            i = j + 1
    return ra


def chon_doan(
    tu: list[Tu], so_clip: int, toi_da_giay: float = 45, doan_chon: str = ""
) -> list[Doan]:
    """Chọn đoạn để cắt clip.

    `doan_chon` có giá trị thì dùng đúng các đoạn đó. Trống thì chọn tối đa `so_clip`
    đoạn liên tục, bắt đầu/kết thúc ở ranh giới câu, ≤ `toi_da_giay`, không chồng nhau,
    ưu tiên ít khoảng lặng > 1,5 s và nhiều từ/giây. Kết quả xếp theo thời gian.
    """
    if doan_chon and doan_chon.strip():
        return doc_doan_chon(doan_chon)
    if not tu or so_clip <= 0:
        return []
    ung_vien = _ung_vien(tu, toi_da_giay)
    ung_vien.sort(key=lambda u: (-_diem(u, toi_da_giay), u[0].bat_dau))
    chon: list[Doan] = []
    for u in ung_vien:
        d = Doan(u[0].bat_dau, u[-1].ket_thuc)
        if any(d.bat_dau < c.ket_thuc and c.bat_dau < d.ket_thuc for c in chon):
            continue
        chon.append(d)
        if len(chon) >= so_clip:
            break
    return sorted(chon, key=lambda d: d.bat_dau)


def tu_trong_doan(tu: list[Tu], doan: Doan) -> list[Tu]:
    """Từ nằm trong đoạn, đổi mốc về đầu clip (0)."""
    return [
        Tu(t.chu, round(t.bat_dau - doan.bat_dau, 3), round(t.ket_thuc - doan.bat_dau, 3))
        for t in tu
        if t.bat_dau >= doan.bat_dau - 0.05 and t.ket_thuc <= doan.ket_thuc + 0.05
    ]


def _thoat_bo_loc(p: str) -> str:
    """Thoát đường dẫn cho tham số bộ lọc ffmpeg."""
    return p.replace("\\", "\\\\").replace(":", "\\:").replace("'", "\\'").replace(",", "\\,")


def lenh_ffmpeg(
    nguon: str | Path,
    doan: Doan,
    ass: str | Path,
    dich: str | Path,
    khung_mo: bool = False,
    thu_muc_font: str | Path | None = None,
    dem_cuoi: float = 0.3,
) -> list[str]:
    """Lệnh ffmpeg: cắt đoạn, khung 1080x1920, đốt ASS, H.264 CRF 23 30fps, AAC giữ tiếng gốc."""
    ass_loc = f"ass={_thoat_bo_loc(str(ass))}"
    if thu_muc_font:
        ass_loc += f":fontsdir={_thoat_bo_loc(str(thu_muc_font))}"
    if khung_mo:
        loc = (
            "[0:v]split=2[a][b];"
            "[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=24:2[nen];"
            "[b]scale=1080:1920:force_original_aspect_ratio=decrease[tren];"
            f"[nen][tren]overlay=(W-w)/2:(H-h)/2,setsar=1,fps=30,{ass_loc}[v]"
        )
    else:
        loc = (
            "[0:v]crop='min(iw,ih*9/16)':'min(ih,iw*16/9)',"
            f"scale=1080:1920,setsar=1,fps=30,{ass_loc}[v]"
        )
    return [
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-ss", f"{doan.bat_dau:.3f}", "-t", f"{doan.do_dai + dem_cuoi:.3f}",
        "-i", str(nguon),
        "-filter_complex", loc,
        "-map", "[v]", "-map", "0:a?",
        "-c:v", "libx264", "-preset", "medium", "-crf", "23", "-pix_fmt", "yuv420p", "-r", "30",
        "-c:a", "aac", "-b:a", "128k",
        "-movflags", "+faststart",
        str(dich),
    ]


def la_co(gia_tri) -> bool:
    return str(gia_tri or "").strip().lower() in {"x", "1", "true", "có", "co", "yes", "y", "bật", "bat"}


# ---------- Phần chạy trên Colab (GPU) ----------

def chuan_bi_mo_hinh(ctx, thu_muc_may: str | Path = "/content/cache/models/whisper-large-v3") -> Path:
    """Chép mô hình từ Drive `03` về máy. Lần đầu: tải từ Hugging Face rồi cất vào Drive `03`."""
    dich = Path(thu_muc_may)
    if (dich / "model.bin").exists():
        return dich
    drive = ctx.drive
    cache = ctx.cau_hinh["thu_muc_cache"]
    thu_muc = drive.tim_thu_muc(THU_MUC_MO_HINH_DRIVE, cache)
    if thu_muc and any(f["name"] == "model.bin" for f in drive.liet_ke(thu_muc)):
        drive.tai_thu_muc_ve(thu_muc, dich)
        return dich
    from huggingface_hub import snapshot_download  # đi kèm faster-whisper

    snapshot_download(MO_HINH_HF, local_dir=str(dich))
    drive.tai_thu_muc_len(dich, cache, THU_MUC_MO_HINH_DRIVE)
    return dich


def tai_mo_hinh(thu_muc: str | Path):
    from faster_whisper import WhisperModel

    return WhisperModel(str(thu_muc), device="cuda", compute_type="float16")


def boc_bang(mo_hinh, duong_dan: str | Path, ngon_ngu: str = "vi") -> list[Tu]:
    """faster-whisper, mốc thời gian từng từ. Giữ khoảng trắng đầu của từ (để gộp cụm đúng)."""
    doan, _ = mo_hinh.transcribe(
        str(duong_dan), language=ngon_ngu or "vi", word_timestamps=True, vad_filter=True
    )
    ra = []
    for d in doan:
        for w in d.words or []:
            ra.append(Tu(w.word, float(w.start), float(w.end)))
    return ra


def cat_clip_dong(
    ctx,
    dong: dict,
    mo_hinh_fn: Callable[[], object],
    chay_lenh: Callable[[list[str]], None] | None = None,
    thu_muc_vao: str | Path = "/content/in",
    thu_muc_ra: str | Path = "/content/out",
) -> list[Path]:
    """Dựng clip cho một dòng tab `clip`. Trả list file (mp4 + srt) để `viec.xong`.

    `mo_hinh_fn` chỉ được gọi khi cần bóc băng (đã có .srt sửa tay và `doan_chon` thì bỏ qua Whisper).
    """
    chay_lenh = chay_lenh or (lambda lenh: subprocess.run(lenh, check=True))
    drive = ctx.drive
    ma = str(dong.get("id") or "").strip()
    if not ma:
        raise ValueError("dòng thiếu id")
    link = str(dong.get("video_nguon_link") or "").strip()
    if not link:
        raise ValueError("thiếu video_nguon_link")
    from .drive import lay_id

    file_id = lay_id(link)
    vao = Path(thu_muc_vao)
    vao.mkdir(parents=True, exist_ok=True)
    ten_goc = drive.lay_ten(file_id) or f"{ma}.mp4"
    nguon = vao / f"{ma}{Path(ten_goc).suffix or '.mp4'}"
    if not nguon.exists():
        drive.tai_ve(file_id, nguon)

    so_clip = int(float(str(dong.get("so_clip") or 3)))
    toi_da = float(str(dong.get("do_dai_toi_da_giay") or 45))
    doan_chon = str(dong.get("doan_chon") or "")
    ngon_ngu = str(dong.get("ngon_ngu_phu_de") or "vi").strip() or "vi"

    # .srt người sửa tay (<id>_<n>.srt) chỉ dùng được khi đã biết đoạn (doan_chon).
    srt_tay: dict[int, str] = {}
    if doan_chon.strip():
        for k in range(1, len(doc_doan_chon(doan_chon)) + 1):
            co = drive.tim_theo_ten(f"{ma}_{k}.srt")
            if co:
                tam = vao / f"{ma}_{k}.srt"
                drive.tai_ve(co[0]["id"], tam)
                srt_tay[k] = tam.read_text(encoding="utf-8-sig")

    tu: list[Tu] = []
    cac_doan = doc_doan_chon(doan_chon) if doan_chon.strip() else None
    if cac_doan is None or len(srt_tay) < len(cac_doan):
        tu = boc_bang(mo_hinh_fn(), nguon, ngon_ngu)
        cac_doan = chon_doan(tu, so_clip, toi_da, doan_chon)
    if not cac_doan:
        raise ValueError("không chọn được đoạn nào (video không có lời?)")

    ra_dir = Path(thu_muc_ra) / ma
    if ra_dir.exists():
        shutil.rmtree(ra_dir)
    ra_dir.mkdir(parents=True)
    font_dir = getattr(ctx, "thu_muc_font", None)
    tep: list[Path] = []
    for k, d in enumerate(cac_doan, start=1):
        if k in srt_tay:
            tu_clip = tu_tu_srt(srt_tay[k])
            srt = srt_tay[k]
        else:
            tu_clip = tu_trong_doan(tu, d)
            srt = tao_srt(tu_clip)
        goc = ra_dir / f"{ma}_c{k}_9x16"
        ass = goc.with_suffix(".ass")
        ass.write_text(tao_ass(tu_clip), encoding="utf-8")
        mp4 = goc.with_suffix(".mp4")
        chay_lenh(lenh_ffmpeg(nguon, d, ass, mp4, la_co(dong.get("khung_mo")), font_dir))
        srt_file = goc.with_suffix(".srt")
        srt_file.write_text(srt, encoding="utf-8")
        tep += [mp4, srt_file]
    return tep
