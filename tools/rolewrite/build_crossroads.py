"""Build the Crossroads page and its Markdown copies from one story-drafts folder.

Usage: python3 tools/rolewrite/build_crossroads.py docs/story-drafts/2026-12-21
Reads crossroads.json, places.json and scenes/*.txt; writes index.html, CROSSROADS.md and PLACES.md in that folder.
"""
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
L = "abc"


def md_question(q):
    out = [f"**{q['id']}. {q['q']}**", ""]
    if q.get("ctx"):
        out += [f"_{q['ctx']}_", ""]
    for i, o in enumerate(q["opts"]):
        mark = " **(Office pick)**" if q["rec"] == i else ""
        out.append(f"- {L[i]}) {o}{mark}")
    out += [f"- own) your answer", "", f"Why the Office pick: {q['why']}", ""]
    return out


def main(folder):
    folder = pathlib.Path(folder)
    cross = json.loads((folder / "crossroads.json").read_text())
    places = json.loads((folder / "places.json").read_text())
    scenes = [{"id": p.stem.split("-")[0].upper(), "file": p.name, "text": p.read_text()}
              for p in sorted((folder / "scenes").glob("*.txt"))]

    md = [f"# {cross['title']}", "", cross["note"], ""]
    for e in cross["episodes"]:
        md += [f"## {e['title']}", "", f"{e['region']} · newcomer: {e['newcomer']}", "", "### Canon (Nero)", ""]
        md += [f"- {c}" for c in e["canon"]] + ["", "### Outline in pencil (Office)", ""]
        md += [f"{i + 1}. {c}" for i, c in enumerate(e["pencil"])] + ["", "### Questions", ""]
        for q in e["questions"]:
            md += md_question(q)
    (folder / "CROSSROADS.md").write_text("\n".join(md))

    md = [f"# {places['title']}", "", places["note"], ""]
    for p in places["places"]:
        md += [f"## {p['id']}. {p['name']}", "", f"_{p['where']}_", "", p["pitch"], "",
               f"- **New thing:** {p['new']}", "- **People:**"]
        md += [f"  - {x}" for x in p["people"]]
        md += ["- **Gabs:**"] + [f"  - {g}" for g in p["gabs"]]
        md += [f"- **Tie to canon:** {p['canon']}", f"- **Its Break:** {p['break']}", ""]
        md += md_question(dict(p["question"], id=p["id"]))
    (folder / "PLACES.md").write_text("\n".join(md))

    data = json.dumps({"crossroads": cross, "places": places, "scenes": scenes}, ensure_ascii=False)
    data = data.replace("</", "<\\/")
    page = (HERE / "crossroads-page.html").read_text()
    play = (HERE / "play.js").read_text()
    page = page.replace("/*PLAY*/", play, 1).replace("/*DATA*/", data, 1)
    (folder / "index.html").write_text(page)
    print("wrote", folder / "index.html", len(page), "bytes;", len(scenes), "scenes")


if __name__ == "__main__":
    main(sys.argv[1])
