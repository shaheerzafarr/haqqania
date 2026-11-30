"""Calibrate thresholds against labelled data using the production pipeline.

    python -m calibration.calibrate lfw  /data/lfw /data/pairs.txt
    python -m calibration.calibrate pose /data/HeadPoseImageDatabase
    python -m calibration.calibrate live /data/live_dir /data/spoof_dir

`lfw`  verification pairs in the standard LFW layout (or your own, same layout)
`pose` yaw and roll distributions and cross-pose identity similarity (Pointing'04)
`live` passive anti-spoof scores for folders of genuine and attack frames. Use
       frames captured on site with teachers' phones; public samples do not
       represent the madrasa's cameras or lighting.

Nothing is written to disk and no image leaves the machine.
"""

import base64
import glob
import os
import re
import sys
from collections import defaultdict

import cv2
import numpy as np

from app.engine import FaceEngine

MAX_PIXELS = 50_000_000
engine = FaceEngine(os.environ.get("FACE_MODEL_DIR", "/models"))


def analyze_file(path: str, largest_only: bool = False) -> dict | None:
    with open(path, "rb") as fh:
        data = fh.read()
    result = engine.analyze(data, MAX_PIXELS)
    if result["status"] == "multiple_faces" and largest_only:
        # LFW labels the central person; bystanders are not part of the pair.
        img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
        face = engine.detect(img)[0]
        return {"vec": engine.embed(img, face)}
    if result["status"] != "ok":
        return None
    result["vec"] = np.frombuffer(base64.b64decode(result["embedding"]), np.float32)
    return result


def pct(values, *ps):
    return " ".join(f"p{p}={np.percentile(values, p):.3f}" for p in ps)


def far_frr(genuine, impostor, lo=0.2, hi=0.6, step=0.02):
    print(f"{'threshold':>9} {'FAR':>9} {'FRR':>9}")
    for t in np.arange(lo, hi + 1e-9, step):
        print(f"{t:9.3f} {np.mean(impostor >= t):9.5f} {np.mean(genuine < t):9.5f}")


def run_lfw(root: str, pairs_file: str) -> None:
    cache: dict[str, dict | None] = {}

    def get(name: str, idx: str):
        path = f"{root}/{name}/{name}_{int(idx):04d}.jpg"
        if path not in cache:
            cache[path] = analyze_file(path, largest_only=True)
        return cache[path]

    genuine, impostor, skipped = [], [], 0
    with open(pairs_file) as fh:
        for line in fh:
            p = line.split()
            if len(p) not in (3, 4):
                continue
            a = get(p[0], p[1])
            b = get(p[0], p[2]) if len(p) == 3 else get(p[2], p[3])
            if a is None or b is None:
                skipped += 1
                continue
            (genuine if len(p) == 3 else impostor).append(float(a["vec"] @ b["vec"]))
    g, i = np.array(genuine), np.array(impostor)
    print(f"pairs: genuine={len(g)} impostor={len(i)} undetected={skipped}")
    print("genuine ", pct(g, 0.1, 1, 5, 50))
    print("impostor", pct(i, 50, 95, 99, 99.9), f"max={i.max():.3f}")
    far_frr(g, i)

    # All cross-identity comparisons: enough pairs to resolve a very low FAR.
    by_person: dict[str, list] = defaultdict(list)
    for path, res in cache.items():
        if res is not None:
            by_person[os.path.basename(os.path.dirname(path))].append(res["vec"])
    one_each = np.array([v[0] for v in by_person.values()])
    sims = (one_each @ one_each.T)[np.triu_indices(len(one_each), 1)]
    print(f"\nall-vs-all impostors: {len(sims)} pairs from {len(one_each)} identities")
    for t in (0.30, 0.34, 0.363, 0.38, 0.40, 0.42, 0.45, 0.50):
        print(f"  FAR@{t:.3f} = {np.mean(sims >= t):.6f}")


def run_pose(root: str) -> None:
    rows = []
    for path in sorted(glob.glob(f"{root}/Person*/*.jpg")):
        m = re.match(
            r"person(\d\d)(\d)(\d\d)([+-]\d+)([+-]\d+)\.jpg", os.path.basename(path)
        )
        if not m:
            continue
        person, serie, _, tilt, pan = m.groups()
        tilt, pan = int(tilt), int(pan)
        if abs(tilt) <= 30 and abs(pan) <= 60:
            rows.append((person, serie, tilt, pan, analyze_file(path)))

    print("yaw by (tilt, pan)")
    for tilt in (0, -15, -30, 15, 30):
        for pan in (-60, -45, -30, -15, 0, 15, 30, 45, 60):
            sub = [r[4] for r in rows if r[2] == tilt and r[3] == pan]
            ok = [r for r in sub if r]
            if not ok or (tilt != 0 and pan != 0):
                continue
            yaw = [r["pose"]["yaw"] for r in ok]
            print(
                f"  tilt={tilt:+3d} pan={pan:+3d} detected={len(ok)}/{len(sub)}"
                f" yaw[{pct(yaw, 5, 50, 95)}]"
            )

    print("\nroll measured on neutral frames rotated in the image plane")
    for angle in (-30, -25, -20, -15, -10, 0, 10, 15, 20, 25, 30):
        got, yaws = [], []
        paths = sorted(glob.glob(f"{root}/Person*/person*+0+0.jpg"))
        for path in paths:
            img = cv2.imread(path)
            h, w = img.shape[:2]
            # Positive = towards the subject's left shoulder (clockwise on screen).
            m = cv2.getRotationMatrix2D((w / 2, h / 2), -angle, 1.0)
            img = cv2.warpAffine(img, m, (w, h), borderMode=cv2.BORDER_REPLICATE)
            r = engine.analyze(cv2.imencode(".jpg", img)[1].tobytes(), MAX_PIXELS)
            if r["status"] == "ok":
                got.append(r["pose"]["roll"])
                yaws.append(abs(r["pose"]["yaw"]))
        print(
            f"  applied={angle:+3d} detected={len(got)}/{len(paths)}"
            f" roll[{pct(got, 5, 50, 95)}] |yaw|[{pct(yaws, 50, 95)}]"
        )

    print("\nsimilarity to a frontal template built from the other session")
    for pan in (0, 15, 30, 45, 60):
        same, other = [], []
        for person in sorted({r[0] for r in rows}):
            tmpl = [
                r[4]["vec"]
                for r in rows
                if r[0] == person and r[1] == "1" and r[2] == 0 and r[3] == 0 and r[4]
            ]
            if not tmpl:
                continue
            for r in rows:
                if r[1] != "2" or r[2] != 0 or abs(r[3]) != pan or r[4] is None:
                    continue
                (same if r[0] == person else other).append(float(tmpl[0] @ r[4]["vec"]))
        print(
            f"  |pan|={pan:2d} same[{pct(same, 1, 5, 50)}] other[{pct(other, 50, 95, 99)}]"
            f" max-other={max(other):.3f}"
        )

    live = [r[4]["livenessScore"] for r in rows if r[4] and r[2] == 0 and abs(r[3]) <= 15]
    print(f"\npassive liveness on frontal Pointing'04 frames: {pct(live, 5, 50, 95)}")
    q = [r[4]["quality"] for r in rows if r[4] and r[2] == 0 and r[3] == 0]
    for k in ("brightness", "contrast", "sharpness"):
        print(f"quality {k}: {pct([x[k] for x in q], 1, 5, 50, 95)}")


def run_live(live_dir: str, spoof_dir: str) -> None:
    scores = {}
    for label, folder in (("live", live_dir), ("spoof", spoof_dir)):
        vals = []
        for path in sorted(glob.glob(f"{folder}/*.jp*g")):
            r = analyze_file(path)
            if r and "livenessScore" in r:
                vals.append(r["livenessScore"])
        scores[label] = np.array(vals)
        print(f"{label}: n={len(vals)} {pct(vals, 1, 5, 50, 95, 99) if vals else ''}")
    if len(scores["live"]) and len(scores["spoof"]):
        print(f"{'threshold':>9} {'spoofs accepted':>16} {'genuine rejected':>17}")
        for t in np.arange(0.3, 1.0, 0.05):
            print(
                f"{t:9.2f} {np.mean(scores['spoof'] >= t):16.4f}"
                f" {np.mean(scores['live'] < t):17.4f}"
            )


if __name__ == "__main__":
    if len(sys.argv) < 3 or sys.argv[1] not in ("lfw", "pose", "live"):
        sys.exit(__doc__)
    {"lfw": run_lfw, "pose": run_pose, "live": run_live}[sys.argv[1]](*sys.argv[2:])
