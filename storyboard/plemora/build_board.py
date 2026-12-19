"""Builds board.html (the storyboard) from plan.json and frames/*.png.
Run: python3 build_board.py  -> then render_board.cjs prints it to PDF/PNG."""
import json, html, pathlib

HERE = pathlib.Path(__file__).parent
plan = json.loads((HERE / "plan.json").read_text(encoding="utf-8"))

NAMES = {
    "capello_crespo": "Capello Crespo", "capello_crespo_after": "Capello (dopo)",
    "capello_scienziato": "Capello Scienziato", "mea_18": "18-MEA", "glicerina": "Glicerina",
    "dimeticone": "Dimeticone", "maschera": "Maschera", "phon": "Phon", "proprietaria": "Proprietaria",
}
NOTES = {
    "F12": "Rifare: sfondo bosco non coerente; usare luce dorata in studio/bagno. INCI da verificare (glicerina, dimeticone).",
    "F13": "INCI da verificare: il claim cita glicerina e dimeticone.",
    "F15": "Capello che fa l'occhiolino poco leggibile: renderlo più evidente.",
    "F16": "Usare la versione liscia/lucida del capello (ora è ancora crespa). Lasciare spazio al bottone CTA.",
}
e = html.escape

def card(f):
    chars = " · ".join(NAMES.get(c, c) for c in f["characters"])
    note = f'<div class="note">⚠ {e(NOTES[f["id"]])}</div>' if f["id"] in NOTES else ""
    return f"""
    <div class="card">
      <div class="img"><img src="frames/{f['id']}.png"><span class="tc">{e(f['t'])}</span></div>
      <div class="meta">
        <div class="head"><b>{f['id']}</b> · Scena {f['scene']} · <span class="beat">{e(f['beat'])}</span></div>
        <div class="row"><i>Personaggi</i>{e(chars)}</div>
        <div class="row"><i>Inquadratura</i>{e(f['shot'])}</div>
        <div class="row"><i>Visual</i>{e(f['visual'])}</div>
        <div class="row dlg"><i>Dialogo</i>{e(f['dialogue'])}</div>
        <div class="row"><i>Suoni</i>{e(f['sfx'])}</div>
        {note}
      </div>
    </div>"""

frames = plan["frames"]
pages = [frames[i:i + 4] for i in range(0, len(frames), 4)]
cast_rows = "".join(f"<li><b>{e(NAMES.get(k, k))}</b> — {e(v)}</li>" for k, v in plan["cast"].items())

doc = f"""<!doctype html><html lang="it"><head><meta charset="utf-8"><title>PLEMORA storyboard</title>
<style>
@page {{ size: A4 landscape; margin: 0; }}
* {{ box-sizing: border-box; }}
body {{ margin: 0; font-family: 'DejaVu Sans', Arial, sans-serif; color: #1f2a22; background: #f6f1e7; }}
.page {{ width: 297mm; height: 210mm; padding: 9mm 10mm; page-break-after: always; position: relative; overflow: hidden; }}
.page:last-child {{ page-break-after: auto; }}
.top {{ display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid #2f5d3a; padding-bottom: 2mm; margin-bottom: 4mm; }}
.top h1 {{ font-size: 15pt; margin: 0; color: #2f5d3a; letter-spacing: .5px; }}
.top span {{ font-size: 8pt; color: #6b6253; }}
.grid {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 4mm; }}
.card {{ background: #fffdf8; border: 1px solid #e2d8c4; border-radius: 3mm; overflow: hidden; display: flex; flex-direction: column; }}
.img {{ position: relative; }}
.img img {{ width: 100%; aspect-ratio: 9/16; height: 82mm; object-fit: cover; display: block; }}
.tc {{ position: absolute; left: 2mm; top: 2mm; background: rgba(20,30,22,.82); color: #f3e2b8; font-size: 7.5pt; padding: .6mm 1.8mm; border-radius: 1.5mm; font-weight: bold; }}
.meta {{ padding: 2mm 2.5mm; font-size: 6.6pt; line-height: 1.32; }}
.head {{ font-size: 8pt; margin-bottom: 1mm; }}
.beat {{ color: #b07a1f; font-weight: bold; }}
.row {{ margin-bottom: .8mm; }}
.row i {{ display: block; font-style: normal; font-size: 5.6pt; text-transform: uppercase; color: #8a7f6b; letter-spacing: .4px; }}
.dlg {{ color: #2f5d3a; }}
.note {{ margin-top: 1mm; background: #fff1d6; border-left: 2px solid #d08a1e; padding: .8mm 1.5mm; font-size: 6.2pt; }}
.cover {{ display: grid; grid-template-columns: 1.15fr 1fr; gap: 7mm; }}
.cover img {{ width: 100%; border-radius: 3mm; border: 1px solid #e2d8c4; }}
.cover h2 {{ font-size: 10pt; color: #2f5d3a; margin: 0 0 1.5mm; }}
.cover ul {{ margin: 0 0 3mm; padding-left: 4mm; font-size: 7pt; line-height: 1.35; }}
.facts {{ font-size: 7.5pt; line-height: 1.5; margin-bottom: 3mm; }}
.warn {{ background: #fff1d6; border-left: 3px solid #d08a1e; padding: 2mm 3mm; font-size: 7.2pt; line-height: 1.4; margin-bottom: 2mm; }}
.prod {{ display: flex; gap: 3mm; align-items: center; font-size: 7pt; }}
.prod img {{ width: 18mm; border: none; }}
.foot {{ position: absolute; bottom: 4mm; right: 10mm; font-size: 6.5pt; color: #8a7f6b; }}
</style></head><body>
<section class="page">
  <div class="top"><h1>PLEMORA — Storyboard 3D Animated Educational Ad</h1><span>Meta Ads · Reels · TikTok · 9:16 · fotogrammi 480×854</span></div>
  <div class="cover">
    <div><img src="cast-sheet.png"><div class="facts" style="margin-top:3mm">
      <b>Durata stimata:</b> ~1:48 (108 s), calcolata sulla lunghezza dei dialoghi · <b>16 fotogrammi chiave</b> su 10 scene<br>
      <b>Progressione:</b> Hook → Identificazione → False Belief → Authority → Root Cause → Aha Moment → New Opportunity → Unique Mechanism → Demonstration → Future Pacing → CTA<br>
      <b>Stile:</b> 3D cinematografico premium, palette salvia · crema · ambra · oro, non infantile</div></div>
    <div>
      <h2>Cast</h2><ul>{cast_rows}</ul>
      <div class="prod"><img src="../../assets/plemora/flacone-60ml-riferimento.png"><div><b>Prodotto:</b> flacone ambrato 60 ml, contagocce, ghiera oro, etichetta crema con fascia verde (asset reale, scene 8–10).</div></div>
      <div class="warn" style="margin-top:3mm"><b>Da verificare prima della produzione</b><br>
      1. L'etichetta riporta «Rosmarino e Cocco – Olio 2 in 1 – Trattamento idratante, Olio multiuso»: il marchio PLEMORA non compare sul flacone.<br>
      2. La scena 8 attribuisce il «Velo Compensativo» a glicerina e dimeticone: confermare che entrambi sono nell'INCI, altrimenti il claim non è sostenibile (rischio rifiuto Meta / pubblicità ingannevole).</div>
    </div>
  </div>
  <div class="foot">Pagina 1</div>
</section>
""" + "".join(
    f'<section class="page"><div class="top"><h1>Fotogrammi {p[0]["id"]}–{p[-1]["id"]}</h1>'
    f'<span>{e(p[0]["t"].split("-")[0])} → {e(p[-1]["t"].split("-")[1])}</span></div>'
    f'<div class="grid">{"".join(card(f) for f in p)}</div><div class="foot">Pagina {i + 2}</div></section>'
    for i, p in enumerate(pages)
) + "</body></html>"

(HERE / "board.html").write_text(doc, encoding="utf-8")
print("board.html written,", len(pages) + 1, "pages")
