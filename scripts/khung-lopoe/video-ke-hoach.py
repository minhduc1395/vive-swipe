"""Lập kế hoạch chụp cho các đoạn video điện thoại (BOD 06/12).

python3 -I scripts/khung-lopoe/video-ke-hoach.py <thư mục tạm>
  -> ghi <tạm>/p.json (danh sách tiến trình cảnh cần chụp, không trùng) và <tạm>/ke-hoach.json (đoạn nào dùng khung nào).

Mỗi đoạn đi từ điểm nghỉ c tới c + 1 (khung_dien_thoai.doan.moc trong data/thu-nghiem/lopoe-3d.yaml), 60 hình/giây,
thời lượng = số khung của chuỗi cũ giữa 2 điểm nghỉ / toc_do, kẹp t_min..t_max (video_dien_thoai trong yaml). Nhịp vào ra êm, đối xứng (đoạn ngược = đảo khung).
"""
import json, math, sys
from pathlib import Path
import yaml

FPS = 60
goc = Path(__file__).resolve().parents[2]
cfg = yaml.safe_load(open(goc / "data/thu-nghiem/lopoe-3d.yaml", encoding="utf-8"))
kd = cfg["khung_dien_thoai"]
dc = kd["doan"]
vd = cfg.get("video_dien_thoai") or {}
pk = json.load(open(goc / "public" / kd["nhan"].lstrip("/")))["p"]


def khung_tu_p(p):
    """Chỉ số khung (số thực) của chuỗi cũ ứng với tiến trình cảnh p."""
    if p <= pk[0]:
        return 0.0
    if p >= pk[-1]:
        return float(len(pk) - 1)
    lo, hi = 0, len(pk) - 1
    while hi - lo > 1:
        m = (lo + hi) // 2
        if pk[m] <= p:
            lo = m
        else:
            hi = m
    return lo + (p - pk[lo]) / max(1e-12, pk[hi] - pk[lo])


def p_tu_khung(f):
    f = max(0.0, min(len(pk) - 1.0, f))
    i = min(len(pk) - 2, int(f))
    return pk[i] + (pk[i + 1] - pk[i]) * (f - i)


def nhip(u):
    """Vào ra êm, đối xứng quanh 0,5; tốc độ đầu/cuối 20% tốc độ trung bình."""
    return 0.2 * u + 0.8 * (0.5 - 0.5 * math.cos(math.pi * u))


moc = dc["moc"]
F = [0.0 if i == 0 else len(pk) - 1.0 if i == len(moc) - 1 else float(round(khung_tu_p(m["p"]))) for i, m in enumerate(moc)]
ps, doan = [], []
for c in range(len(moc) - 1):
    so = F[c + 1] - F[c]
    T = max(vd.get("t_min", 0.9), min(vd.get("t_max", 1.6), so / vd.get("toc_do", 75)))
    N = round(T * FPS)
    chi_so = []
    for j in range(N + 1):
        if j == 0 and ps:
            chi_so.append(len(ps) - 1)  # khung đầu = khung cuối đoạn trước
            continue
        ps.append(round(p_tu_khung(F[c] + so * nhip(j / N)), 7))
        chi_so.append(len(ps) - 1)
    doan.append({"khung": chi_so, "T": N / FPS})
tam = Path(sys.argv[1])
tam.mkdir(parents=True, exist_ok=True)
json.dump(ps, open(tam / "p.json", "w"))
json.dump({"fps": FPS, "moc_khung": [d["khung"][0] for d in doan] + [doan[-1]["khung"][-1]], "doan": doan}, open(tam / "ke-hoach.json", "w"))
print(len(ps), "khung;", "thời lượng", [d["T"] for d in doan], "tổng", round(sum(d["T"] for d in doan), 2), "giây")
