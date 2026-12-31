"""RPG Weaver · bundle the music library's metadata into data/music-data.js (our own studio code, 31 Dec 2026).

Merges data/music-catalog.json (tools/music_scan.py), data/music-licences.json and data/music-analysis.json (tempo,
key, energy and tag suggestions worked out by the Music view's Analyse button) into one script the page loads from
disk, so the tool also works from file:// where fetch() is blocked. Metadata only: no audio is ever read or copied here.

    python -I tools/music_build.py
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "data")


def read(name, default):
    p = os.path.join(DATA, name)
    if not os.path.exists(p):
        print("missing (skipped):", name)
        return default
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def main():
    catalog = read("music-catalog.json", {"packs": [], "tracks": []})
    licences = read("music-licences.json", {"packs": {}})
    analysis = read("music-analysis.json", {"tracks": {}})
    ids = {t["id"] for t in catalog.get("tracks", [])}
    an = {k: v for k, v in (analysis.get("tracks") or analysis).items() if k in ids}
    out = {"catalog": catalog, "licences": licences, "analysis": an}
    js = ("/* RPG Weaver music library metadata, built by tools/music_build.py. Names, packs, lengths, loop points,\n"
          "   licences and analysis numbers only: no audio. */\nwindow.SW_MUSIC = " +
          json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
    with open(os.path.join(DATA, "music-data.js"), "w", encoding="utf-8", newline="\n") as f:
        f.write(js)
    print("music-data.js: %d tracks, %d packs, %d licences, %d analysed, %d KB" % (
        len(catalog.get("tracks", [])), len(catalog.get("packs", [])), len(licences.get("packs", {})), len(an), len(js) // 1024))


if __name__ == "__main__":
    sys.exit(main())
