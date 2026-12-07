#!/usr/bin/env python3
"""Regenerate "The Singers" and "Alumni" on index.html from the concert programs.

Usage:  python3 tools/update_roster.py [--current programs/2026_christmas.html] [--dry-run]

- Current singers = the roster of the newest program (or --current).
- Alumni = everyone who has sung in any program (or is already listed as an
  alum on the site) but is not current. Tenure years merge what the programs
  show with years already on the site, since there are no programs for 2014
  or 2020.
- Years with no Mayfield season (HIATUS_YEARS) don't break a tenure range,
  so someone who sang 2019 and 2021 shows as '19–21.

Name variants (maiden names, nicknames) are folded together via ALIAS.
Needs `pdftotext` (brew install poppler) to read the older PDF programs.
"""
import argparse, collections, glob, html, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = os.path.join(ROOT, "index.html")

# Variant spelling in a program -> name as it should appear on the site.
ALIAS = {
    "Becca Warthen Johnson": "Becca Warthen",
    "Megan Olsen": "Megan Richey Olsen",
    "Stephanie Thomas": "Stephanie Payne Thomas",
    "Jessica Wilkes": "Jessica Jardine Wilkes",
    "Stacy LeSueur": "Stacy LeSueur Belding",
    "Annie Rasmussen Wiederhold": "Annie Rasmussen",
}
# People to leave off the alumni list entirely.
OMIT = {"Brian Spencer"}
# Years the choir had no season at all; tenure ranges bridge across these.
HIATUS_YEARS = {2020, 2023, 2024}
PARTS = ["Soprano", "Alto", "Tenor", "Bass"]


def norm(name):
    name = name.replace("*", "").replace("ﬃ", "ffi")
    name = re.sub(r"\s+", " ", name).strip()
    return ALIAS.get(name, name)


def split_names(text):
    return [norm(n) for n in re.split(r",", text) if n.strip()]


def program_year(path):
    return int(os.path.basename(path)[:4])


def read_html_roster(path):
    s = open(path, encoding="utf-8").read()
    m = re.search(r'class="roster".*?</table>', s, re.S)
    if not m:
        return {}
    out = {}
    for part, cell in re.findall(
        r'class="voice_part">\s*(\w+):?\s*</td>\s*<td[^>]*>(.*?)(?:</td>|<tr>|</tr>)', m.group(0), re.S
    ):
        cell = re.sub(r"<br\s*/?>|</br>", ",", cell, flags=re.I)  # line breaks separate names too
        cell = html.unescape(re.sub(r"<[^>]+>", " ", cell))
        out[part.strip().capitalize()] = split_names(cell)
    return out


def read_pdf_roster(path):
    try:
        t = subprocess.run(["pdftotext", "-layout", path, "-"], capture_output=True, text=True, check=True).stdout
    except (OSError, subprocess.CalledProcessError):
        print(f"warning: could not read {path} (is poppler installed?)", file=sys.stderr)
        return {}
    t = re.sub(r",\s*\n\s*", ", ", t)  # join wrapped roster lines
    return {p: split_names(n) for p, n in re.findall(r"^\s*(Soprano|Alto|Tenor|Bass):\s*(.+)$", t, re.M)}


def parse_tenure(text):
    """'‘14–16, ‘19' -> {2014, 2015, 2016, 2019}"""
    years = set()
    for chunk in text.split(","):
        nums = [int(n) for n in re.findall(r"\d{2}", chunk)]
        if len(nums) == 1:
            years.add(2000 + nums[0])
        elif len(nums) >= 2:
            years.update(range(2000 + nums[0], 2000 + nums[1] + 1))
    return years


def format_tenure(years, active_years):
    """Collapse years into ranges, bridging hiatus years."""
    ys = sorted(years)
    ranges, start, prev = [], ys[0], ys[0]
    for y in ys[1:]:
        gap = [g for g in range(prev + 1, y) if g in active_years and g not in HIATUS_YEARS]
        if gap:
            ranges.append((start, prev))
            start = y
        prev = y
    ranges.append((start, prev))
    return ", ".join(f"‘{a % 100:02d}" if a == b else f"‘{a % 100:02d}–{b % 100:02d}" for a, b in ranges)


def sort_key(name):
    return (name.split()[-1].lower(), name.lower())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--current", help="program whose roster is the current choir (default: newest)")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    programs = sorted(glob.glob(os.path.join(ROOT, "programs", "*.html")) + glob.glob(os.path.join(ROOT, "programs", "*.pdf")))
    years = collections.defaultdict(set)
    rosters = {}
    for p in programs:
        r = read_html_roster(p) if p.endswith(".html") else read_pdf_roster(p)
        rosters[p] = r
        for names in r.values():
            for n in names:
                years[n].add(program_year(p))

    current_path = os.path.join(ROOT, args.current) if args.current else max(
        (p for p in programs if rosters[p]), key=lambda p: (program_year(p), os.path.basename(p)))
    current = rosters[current_path]
    current_names = {n for names in current.values() for n in names}

    s = open(INDEX, encoding="utf-8").read()

    # Existing alumni entries carry knowledge the programs don't (2014, 2020).
    alumni_block = re.search(r'(<ul class="alumni-drawer">)(.*?)(\n\t*</ul>)', s, re.S)
    existing = {}
    for li in re.findall(r"<li>(.*?)</li>(\s*<!--.*?-->)?", alumni_block.group(2)):
        name = norm(re.sub(r"<span.*", "", li[0]))
        tenure = re.search(r'class="tenure">(.*?)</span>', li[0])
        existing[norm(name)] = (parse_tenure(tenure.group(1)) if tenure else set(), li[1])

    active_years = set().union(*years.values()) | set().union(*(e[0] for e in existing.values()))
    alumni = {}
    for name in set(years) | set(existing):
        if name in current_names or name in OMIT:
            continue
        ys = years.get(name, set()) | existing.get(name, (set(), ""))[0]
        alumni[name] = (format_tenure(ys, active_years), existing.get(name, (set(), ""))[1])

    # Rebuild current singers.
    def part_ul(part, indent):
        items = "".join(f"\n{indent}\t<li>{n}</li>" for n in sorted(current.get(part, []), key=sort_key))
        return f"<ul>{items}\n{indent}</ul>"

    for part in PARTS:
        pat = re.compile(r'(<div class="part-group %s">\s*<h3>%s</h3>\s*)<ul>.*?</ul>' % (part.lower(), part), re.S)
        indent = "\t\t\t\t\t"
        s, n = pat.subn(lambda m: m.group(1) + part_ul(part, indent), s)
        if n != 1:
            sys.exit(f"could not find the {part} list in index.html")

    # Rebuild alumni in two balanced columns.
    names = sorted(alumni, key=sort_key)
    half = (len(names) + 1) // 2
    cols = []
    for col in (names[:half], names[half:]):
        lis = "".join(
            f'\n\t\t\t\t\t\t<li>{n} <span class="tenure">{alumni[n][0]}</span></li>{alumni[n][1]}' for n in col)
        cols.append(f'\n\t\t\t\t\t<div class="column">{lis}\n\t\t\t\t\t</div>')
    s, n = re.subn(r'(<ul class="alumni-drawer">).*?(\n\t*</ul>)', lambda m: m.group(1) + "".join(cols) + m.group(2), s, count=1, flags=re.S)
    if n != 1:
        sys.exit("could not find the alumni list in index.html")

    print(f"current roster from {os.path.basename(current_path)}: {len(current_names)} singers")
    print(f"alumni: {len(alumni)}")
    for n in names:
        print(f"  {n:28} {alumni[n][0]}")
    if not args.dry_run:
        open(INDEX, "w", encoding="utf-8").write(s)
        print("index.html updated")


if __name__ == "__main__":
    main()
