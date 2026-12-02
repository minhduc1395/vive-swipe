"""Xử lý chuỗi khung LOPOE vừa chụp.

python3 -I xuly.py diff <thư mục> <p.json>        -> in các cặp khung nhảy lớn, ghi them.json (p cần chụp thêm)
python3 -I xuly.py xuat <đích> <dir:p.json>...    -> gộp, sắp theo p, ghi NNN.webp + nhan.json vào <đích>
"""
import json, math, sys
from pathlib import Path
import numpy as np
from PIL import Image

NGUONG = 1.6  # độ lệch trung bình (thang xám 0-255, ảnh thu 1/4) giữa 2 khung liền nhau coi là "nhảy"
DY = {"srm": 40, "amp": 46}  # độ lệch nhãn trên điện thoại, giống CuonLopoe3D (datNhan ở chế độ 3D)


def nho(path):
    return np.asarray(Image.open(path).convert("L").resize((195, 422)), dtype=np.float32)


def doc_bo(d, fp):
    ps = json.load(open(fp))
    vt = json.load(open(Path(d) / "vt.json"))
    return [(p, Path(d) / f"{i:04d}.png", vt[i]) for i, p in enumerate(ps)]


def lech_lien_tiep(bo):
    out, truoc = [], nho(bo[0][1])
    for k in range(1, len(bo)):
        cur = nho(bo[k][1])
        out.append(float(np.abs(cur - truoc).mean()))
        truoc = cur
    return out


def gop(cac_bo):
    tat = {}
    for d, fp in cac_bo:
        for p, path, vt in doc_bo(d, fp):
            tat[round(p, 7)] = (path, vt)
    return [(p, *tat[p]) for p in sorted(tat)]


def main():
    lenh = sys.argv[1]
    if lenh == "diff":
        bo = gop([a.split(":") for a in sys.argv[2:]])
        l = lech_lien_tiep(bo)
        print(f"{len(bo)} khung, lệch tb {np.mean(l):.2f}, trung vị {np.median(l):.2f}, max {max(l):.2f}")
        them = []
        for k, x in enumerate(l):
            if x > NGUONG:
                n = math.ceil(x / NGUONG) - 1
                a, b = bo[k][0], bo[k + 1][0]
                print(f"  {k}->{k+1} p {a:.5f}-{b:.5f} lệch {x:.2f} thêm {n}")
                them += [a + (b - a) * (i + 1) / (n + 1) for i in range(n)]
        json.dump(them, open("them.json", "w"))
        print("cần chụp thêm", len(them))
    elif lenh == "xuat":
        dich = Path(sys.argv[2])
        bo = gop([a.split(":") for a in sys.argv[3:]])
        for f in dich.glob("*.webp"):
            f.unlink()
        nhan, ps, tong = [], [], 0
        for i, (p, path, vt) in enumerate(bo):
            out = dich / f"{i:03d}.webp"
            Image.open(path).convert("RGB").save(out, "WEBP", quality=72, method=6)
            tong += out.stat().st_size
            ps.append(round(p, 7))
            e = {}
            for nhom in ("srm", "amp"):
                e[nhom] = [
                    [round(v["x"], 1), round(v["y"] + DY[nhom], 1), round(v["o"], 2)] if v and v["o"] >= 0.01 else 0
                    for v in vt[nhom]
                ]
            nhan.append(e)
        json.dump({"p": ps, "nhan": nhan}, open(dich / "nhan.json", "w"), separators=(",", ":"))
        print(f"{len(bo)} khung, {tong/1e6:.1f} MB, tb {tong/len(bo)/1e3:.1f} KB")


main()
