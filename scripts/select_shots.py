#!/usr/bin/env python3
"""Pick the newest Dribbble shots from Hasat exports and convert them for agents to Read.

Inputs (all from Hasat, see SKILL.md step 1):
  --images   JSON export of a scrape mode="images" run over Dribbble search pages
  --images-dir  folder written by export_run format="images_dir" template="{index}" for that same run
  --ld       (optional, repeatable) JSON exports of scrape mode="api" runs over the search pages'
             embedded JSON-LD ItemList; when given, only shots listed there are kept (drops boosted ads)
             and their title / shot URL / designer are added to the manifest
Output: <out>/NNN-<uploadId>.jpg (max 1000px) and <out>/manifest.json, newest first.

Recency: shot ids (from --ld) and userupload ids grow over time; sorting desc ≈ newest first. Shot id wins
because an old shot whose image was re-uploaded carries a new upload id.
Run with: python3 -I select_shots.py --images run.json --images-dir DIR --ld q1.json --ld q2.json --top 120 --out OUT
"""
import argparse, glob, json, os, re, shutil, subprocess, sys

UP = re.compile(r"/userupload/(\d+)/")
SHOT = re.compile(r"/shots/(\d+)")
SPONSOR = re.compile(r"framer|sponsored|boosted|promoted", re.I)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--images", required=True)
    ap.add_argument("--images-dir", required=True)
    ap.add_argument("--ld", action="append", default=[])
    ap.add_argument("--top", type=int, default=120)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()

    meta = {}
    for f in a.ld:
        for r in json.load(open(f)):
            m = UP.search(r.get("item.image") or "")
            if m:
                meta[int(m.group(1))] = {
                    "title": r.get("item.name"), "shot_url": r.get("item.url"),
                    "designer": r.get("item.creator.name"),
                }

    rows = json.load(open(a.images))
    shots = {}  # uid -> best row index (largest width)
    for i, r in enumerate(rows):
        m = UP.search(r.get("url") or "")
        if not m:
            continue
        uid = int(m.group(1))
        if meta and uid not in meta:
            continue
        if not meta and SPONSOR.search(r.get("alt") or ""):
            continue
        w = int(r.get("width") or 0)
        q = (r.get("page") or "").rstrip("/").rsplit("/", 1)[-1]
        s = shots.setdefault(uid, {"i": i, "w": w, "alt": r.get("alt") or "", "queries": set()})
        s["queries"].add(q)
        if w > s["w"]:
            s.update(i=i, w=w)

    # Newest first: the shot id (from the JSON-LD shot URL) when known — a re-uploaded image of an old shot gets a
    # new upload id — else the upload id. Thumbnails-only shots (no ≥800px variant) are too small to judge craft.
    def age_key(kv):
        m = SHOT.search((meta.get(kv[0]) or {}).get("shot_url") or "")
        return -(int(m.group(1)) if m else kv[0])

    picked = sorted(((u, s) for u, s in shots.items() if s["w"] >= 800), key=age_key)[: a.top]
    os.makedirs(a.out, exist_ok=True)
    sips = shutil.which("sips")
    man = []
    for rank, (uid, s) in enumerate(picked, 1):
        src = glob.glob(os.path.join(a.images_dir, f"{s['i'] + 1}.*"))
        if not src:
            continue
        dst = os.path.join(a.out, f"{rank:03d}-{uid}.jpg")
        if sips:
            subprocess.run([sips, "-s", "format", "jpeg", "-Z", "1000", src[0], "--out", dst], capture_output=True)
        else:  # ponytail: no resize off macOS; Read handles the original webp/png too, just at a higher token cost
            shutil.copy(src[0], dst)
        if os.path.exists(dst):
            man.append({"rank": rank, "upload_id": uid, "file": dst, "alt": s["alt"][:160],
                        "queries": sorted(s["queries"]), **meta.get(uid, {})})
    json.dump(man, open(os.path.join(a.out, "manifest.json"), "w"), ensure_ascii=False, indent=1)
    print(json.dumps({"unique_shots": len(shots), "written": len(man), "ld_whitelist": bool(meta),
                      "newest": man[0]["upload_id"] if man else None, "oldest": man[-1]["upload_id"] if man else None}))


if __name__ == "__main__":
    sys.exit(main())
