#!/usr/bin/env python3
"""Copy "what we sang" into audio/library.json for concerts without recordings.

For every concert in audio/library.json that has a program (HTML) but no songs,
reads the program's song titles and composer lines and writes them into the
concert's entry as a one-line "repertoire" list, so the Past Concerts card can
show it without fetching the program in the browser.

Usage:  python3 tools/build_repertoire.py [--dry-run]

Safe to rerun: an existing "repertoire" line is replaced. The rest of
library.json is left byte-for-byte as is (it's hand-formatted).
"""
import html, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIB = os.path.join(ROOT, "audio", "library.json")


def smart_quotes(s):
    s = re.sub(r'"(?=\w)', "“", s)
    s = s.replace('"', "”")
    s = re.sub(r"(?<=\w)'", "’", s)
    s = re.sub(r"'(?=\w)", "‘", s)
    return s


def clean(fragment, br="; "):
    fragment = re.sub(r"<br\s*/?>|</br>", br, fragment, flags=re.I)
    fragment = re.sub(r'<span class="collection">.*?</span>', "", fragment, flags=re.S)
    text = html.unescape(re.sub(r"<[^>]+>", " ", fragment))
    text = re.sub(r"\s+", " ", text).strip()
    text = re.sub(r"\s*;(\s*;)*\s*", "; ", text).strip("; ")
    text = re.sub(r"\s+([,.:)])", r"\1", text)
    return smart_quotes(text)


def repertoire(program_path):
    s = open(program_path, encoding="utf-8").read()
    out = []
    for song in re.findall(r'<div class="song">(.*?)</div>', s, re.S):
        title = re.search(r"<h3>(.*?)</h3>", song, re.S)
        if not title:
            continue
        by = re.search(r'<p class="attributions">(.*?)</p>', song, re.S)
        item = {"title": clean(title.group(1), br=" ")}
        if by and clean(by.group(1)):
            item["by"] = clean(by.group(1))
        out.append(item)
    return out


def main():
    dry = "--dry-run" in sys.argv
    text = open(LIB, encoding="utf-8").read()
    data = json.loads(text)
    for p in data["playlists"]:
        if p.get("songs") or not p.get("program", "").endswith(".html"):
            continue
        rep = repertoire(os.path.join(ROOT, "programs", p["program"]))
        line = '\t"repertoire": ' + json.dumps(rep, ensure_ascii=False) + ","
        # replace any existing repertoire line in this entry, else add one after "program"
        prog = '\t"program": "%s",' % p["program"]
        start = text.index('"playlist_name": %s' % json.dumps(p["playlist_name"], ensure_ascii=False))
        stop = text.find('"playlist_name":', start + 1)
        stop = len(text) if stop < 0 else stop
        block = re.sub(r'\n\t"repertoire": .*', "", text[start:stop])
        at = block.index(prog) + len(prog)
        block = block[:at] + "\n" + line + block[at:]
        text = text[:start] + block + text[stop:]
        print(f"{p['playlist_name']}: {len(rep)} pieces")
    json.loads(text)  # still valid
    if not dry:
        open(LIB, "w", encoding="utf-8").write(text)


if __name__ == "__main__":
    main()
