"""Builds the shareable web page (storyboard + animatic) into a folder.
Usage: python3 build_page.py OUT_DIR
Writes OUT_DIR/index.html plus light JPG copies of the frames, cast sheet and bottle.
The animatic video is published from animatic/out/plemora-animatic-480p.mp4 as media/animatic.mp4."""
import json, pathlib, subprocess, sys

HERE = pathlib.Path(__file__).parent
OUT = pathlib.Path(sys.argv[1])
(OUT / "frames").mkdir(parents=True, exist_ok=True)

def jpg(src, dst, width=None):
    vf = ["-vf", f"scale={width}:-2"] if width else []
    subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-y", "-i", str(src), *vf, "-q:v", "4", str(dst)], check=True)

plan = json.loads((HERE / "plan.json").read_text(encoding="utf-8"))
for f in plan["frames"]:
    jpg(HERE / "frames" / f"{f['id']}.png", OUT / "frames" / f"{f['id']}.jpg")
jpg(HERE / "cast-sheet.png", OUT / "cast.jpg", 1400)
jpg(HERE.parent.parent / "assets/plemora/flacone-60ml-riferimento.png", OUT / "bottle.jpg", 300)

NAMES = {"capello_crespo": "Capello Crespo", "capello_crespo_after": "Capello (dopo)", "capello_scienziato": "Capello Scienziato",
         "mea_18": "18-MEA", "glicerina": "Glicerina", "dimeticone": "Dimeticone", "maschera": "Maschera", "phon": "Phon",
         "proprietaria": "Proprietaria"}
frames = [{"id": f["id"], "scene": f["scene"], "beat": f["beat"], "t": f["t"], "shot": f["shot"], "visual": f["visual"],
           "dialogue": f["dialogue"], "sfx": f["sfx"], "who": " · ".join(NAMES.get(c, c) for c in f["characters"])}
          for f in plan["frames"]]
cast = [{"name": NAMES.get(k, k), "desc": v} for k, v in plan["cast"].items()]
data = json.dumps({"frames": frames, "cast": cast}, ensure_ascii=False).replace("</", "<\\/")

html = (HERE / "page_template.html").read_text(encoding="utf-8").replace("/*DATA*/null", data)
(OUT / "index.html").write_text(html, encoding="utf-8")
print("page written to", OUT)
