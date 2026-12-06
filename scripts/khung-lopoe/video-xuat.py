"""Dựng các đoạn video điện thoại từ khung vừa chụp (BOD 06/12).

python3 -I scripts/khung-lopoe/video-xuat.py <thư mục tạm> <đích, vd public/thu-nghiem/lopoe-video>
  <tạm> có p.json, ke-hoach.json (video-ke-hoach.py) và png/ (chup.mjs: NNNN.png + vt.json).
  Ghi vào <đích>: toi-N.mp4|webm (điểm nghỉ N → N + 1), lui-N.mp4|webm (N + 1 → N), moc-N.jpg (ảnh tĩnh điểm nghỉ), doan.json (bảng kê).

mp4 = H.264 High 4.2, 60 hình/giây, không tiếng: iPhone và Android giải mã bằng phần cứng. webm (VP9) chỉ để trình duyệt
không có H.264 (Chromium của Playwright trên CI) vẫn chạy đúng đường phát video.
"""
import json, os, shutil, subprocess, sys, tempfile
from pathlib import Path
import yaml
from PIL import Image

DY = {"srm": 40, "amp": 46}  # độ lệch nhãn trên điện thoại (giống xuly.py)
goc = Path(__file__).resolve().parents[2]
tam, dich = Path(sys.argv[1]), Path(sys.argv[2])
kh = json.load(open(tam / "ke-hoach.json"))
ps = json.load(open(tam / "p.json"))
vt = json.load(open(tam / "png" / "vt.json"))
cfg = yaml.safe_load(open(goc / "data/thu-nghiem/lopoe-3d.yaml", encoding="utf-8"))
moc = cfg["khung_dien_thoai"]["doan"]["moc"]
fps = kh["fps"]
dich.mkdir(parents=True, exist_ok=True)
for f in list(dich.glob("*.mp4")) + list(dich.glob("*.webm")) + list(dich.glob("*.jpg")):
    f.unlink()
# accurate_rnd: đổi màu RGB → YUV chính xác, không thì video tối hơn ảnh tĩnh ~1 mức và lộ chỗ nối video ↔ ảnh
MAU = ["-vf", "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int+bitexact,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "iec61966-2-1", "-color_range", "tv"]


def dung(ds, ten):
    with tempfile.TemporaryDirectory() as d:
        for j, i in enumerate(ds):
            os.symlink((tam / "png" / f"{i:04d}.png").resolve(), Path(d) / f"{j:04d}.png")
        vao = ["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps), "-i", f"{d}/%04d.png", "-an", *MAU]
        subprocess.run([*vao, "-c:v", "libx264", "-profile:v", "high", "-level", "4.2", "-preset", "slow", "-crf", "19", "-x264-params", "aq-mode=3:aq-strength=1.3:deblock=1,1:psy-rd=0.6,0", "-movflags", "+faststart", str(dich / f"{ten}.mp4")], check=True)
        subprocess.run([*vao, "-c:v", "libvpx-vp9", "-crf", "34", "-b:v", "0", "-row-mt", "1", "-cpu-used", "3", str(dich / f"{ten}.webm")], check=True)


def nhan(i):
    e = {}
    for nhom in ("srm", "amp"):
        e[nhom] = [[round(v["x"], 1), round(v["y"] + DY[nhom], 1), round(v["o"], 2)] if v and v["o"] >= 0.01 else 0 for v in vt[i][nhom]]
    return e


doan = []
for c, d in enumerate(kh["doan"]):
    dung(d["khung"], f"toi-{c}")
    dung(d["khung"][::-1], f"lui-{c}")
    doan.append({"T": round(d["T"], 4), "p": [ps[i] for i in d["khung"]], "nhan": [nhan(i) for i in d["khung"]]})
    print("đoạn", c, len(d["khung"]), "hình")
for k, i in enumerate(kh["moc_khung"]):
    Image.open(tam / "png" / f"{i:04d}.png").convert("RGB").save(dich / f"moc-{k}.jpg", "JPEG", quality=88, optimize=True, subsampling=0)
json.dump({"fps": fps, "moc": moc, "doan": doan}, open(dich / "doan.json", "w"), separators=(",", ":"), ensure_ascii=False)
tong = lambda duoi: sum(f.stat().st_size for f in dich.glob(f"*.{duoi}"))
print(f"mp4 {tong('mp4')/1e6:.2f} MB, webm {tong('webm')/1e6:.2f} MB, jpg {tong('jpg')/1e6:.2f} MB, doan.json {(dich/'doan.json').stat().st_size/1e3:.0f} KB")
