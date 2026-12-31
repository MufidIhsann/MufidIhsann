"""Bangun grafik kontribusi 3D (SVG animasi + model STL interaktif) untuk README."""
import datetime as dt
import json
import math
import os
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FONT = "'Segoe UI',system-ui,-apple-system,Helvetica,Arial,sans-serif"


def fetch(user, token):
    query = """query($u:String!){user(login:$u){contributionsCollection{contributionCalendar{
      totalContributions weeks{contributionDays{date weekday contributionCount}}}}}}"""
    req = urllib.request.Request(
        "https://api.github.com/graphql",
        data=json.dumps({"query": query, "variables": {"u": user}}).encode(),
        headers={"Authorization": f"bearer {token}", "User-Agent": "profile-3d"},
    )
    with urllib.request.urlopen(req, timeout=30) as res:
        body = json.load(res)
    if body.get("errors"):
        sys.exit(f"GitHub API: {body['errors']}")
    cal = body["data"]["user"]["contributionsCollection"]["contributionCalendar"]
    return [w["contributionDays"] for w in cal["weeks"]], cal["totalContributions"]


def empty_year():
    today = dt.date.today()
    start = today - dt.timedelta(days=(today.weekday() + 1) % 7 + 52 * 7)
    days = [start + dt.timedelta(d) for d in range((today - start).days + 1)]
    cells = [{"date": d.isoformat(), "weekday": (d.weekday() + 1) % 7, "contributionCount": 0} for d in days]
    return [cells[i:i + 7] for i in range(0, len(cells), 7)], 0


def height(count, peak):
    return 0 if not count else 1 + round(11 * math.sqrt(count / peak))


# ---------- model STL interaktif ----------
def facet(n, a, b, c):
    v = "".join("vertex %g %g %g\n" % p for p in (a, b, c))
    return "facet normal %d %d %d\nouter loop\n%sendloop\nendfacet\n" % (*n, v)


def quad(n, a, b, c, d):
    return facet(n, a, b, c) + facet(n, a, c, d)


def box(x0, y0, z0, x1, y1, z1, bottom=False):
    out = (quad((0, 0, 1), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1))
           + quad((0, -1, 0), (x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1))
           + quad((0, 1, 0), (x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1))
           + quad((-1, 0, 0), (x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1))
           + quad((1, 0, 0), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)))
    if bottom:
        out += quad((0, 0, -1), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0), (x1, y0, z0))
    return out


def make_stl(weeks, peak):
    out = ["solid kontribusi\n", box(-2, -2, -3, len(weeks) * 4 + 1, 29, 0, bottom=True)]
    for w, week in enumerate(weeks):
        for day in week:
            x, y = w * 4, (6 - day["weekday"]) * 4
            h = height(day["contributionCount"], peak)
            if h:
                out.append(box(x, y, 0, x + 3, y + 3, h))
            else:  # petak kosong: cukup permukaan atas agar file tetap ringan
                out.append(quad((0, 0, 1), (x, y, 0.4), (x + 3, y, 0.4), (x + 3, y + 3, 0.4), (x, y + 3, 0.4)))
    out.append("endsolid kontribusi\n")
    return "".join(out)


# ---------- SVG isometrik ----------
def make_svg(weeks, total, peak, note):
    s, ox, oy = 19, 175, 190
    c = math.cos(math.pi / 6)
    iso = lambda i, j, z=0: (ox + (i - j) * c * s, oy + (i + j) * 0.5 * s - z)
    poly = lambda pts, fill: '<polygon points="%s" fill="%s"/>' % (" ".join("%.1f,%.1f" % p for p in pts), fill)
    shades = [("#172440", "#101a30", "#131f38"), ("#2c4a80", "#1a2d50", "#223a66"),
              ("#3d68b4", "#24406f", "#305391"), ("#5b8def", "#2f5396", "#4470c4"),
              ("#a9c6ff", "#5278c0", "#7aa0e8")]
    cells = []
    for w, week in enumerate(weeks):
        for day in week:
            cells.append((w + day["weekday"], w, day["weekday"], day["contributionCount"]))
    bars = []
    for _, i, j, n in sorted(cells):  # dari belakang ke depan
        z = 3 if not n else 8 + 100 * math.sqrt(n / peak)
        level = 0 if not n else min(4, 1 + int(3.999 * n / peak))
        top, left, right = shades[level]
        g = .86
        a, b, d, e = (i, j), (i + g, j), (i + g, j + g), (i, j + g)
        shape = (poly([iso(*e, z), iso(*d, z), iso(*d), iso(*e)], left)
                 + poly([iso(*b, z), iso(*d, z), iso(*d), iso(*b)], right)
                 + poly([iso(*a, z), iso(*b, z), iso(*d, z), iso(*e, z)], top))
        if n:
            shape = '<g class="r" style="animation-delay:%.2fs">%s</g>' % (i * .025, shape)
        bars.append(shape)
    active = sum(1 for cell in cells if cell[3])
    best = max((cell[3] for cell in cells), default=0)
    stats = "".join(
        f'<text x="{x}" y="92" font-size="34" font-weight="700" fill="#E8EEF7">{v}</text>'
        f'<text x="{x}" y="116" font-size="14" fill="#8FA3C4">{k}</text>'
        for x, v, k in ((780, total, "kontribusi"), (930, active, "hari aktif"), (1050, best, "terbanyak sehari")))
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800" width="1200" height="800" role="img" aria-label="Kontribusi GitHub 3D: {total} kontribusi">
<style>text{{font-family:{FONT}}}
.r{{transform-box:fill-box;transform-origin:50% 100%;animation:rise .9s cubic-bezier(.2,.8,.2,1) both}}
@keyframes rise{{from{{transform:scaleY(.05);opacity:.2}}to{{transform:scaleY(1);opacity:1}}}}
@media (prefers-reduced-motion:reduce){{.r{{animation:none}}}}</style>
<rect width="1200" height="800" rx="18" fill="#0B1220"/>
<text x="40" y="56" font-size="22" font-weight="700" fill="#E8EEF7">Kontribusi dalam 3D</text>
<text x="40" y="82" font-size="14" fill="#8FA3C4">{note}</text>
{stats}
{"".join(bars)}
</svg>'''


def main():
    if "--placeholder" in sys.argv:
        weeks, total = empty_year()
        note = "Menunggu data: jalankan workflow di tab Actions"
    else:
        weeks, total = fetch(os.environ["USERNAME"], os.environ["GITHUB_TOKEN"])
        note = "52 minggu terakhir · diperbarui %s" % dt.date.today().strftime("%d-%m-%Y")
    peak = max((d["contributionCount"] for w in weeks for d in w), default=0) or 1
    (ROOT / "assets" / "contrib-3d.svg").write_text(make_svg(weeks, total, peak, note), encoding="utf-8")

    readme = ROOT / "README.md"
    block = "<!-- STL:START -->\n```stl\n%s```\n<!-- STL:END -->" % make_stl(weeks, peak)
    text, found = re.subn(r"<!-- STL:START -->.*?<!-- STL:END -->", lambda _: block,
                          readme.read_text(encoding="utf-8"), flags=re.S)
    if not found:
        sys.exit("Penanda STL:START / STL:END tidak ditemukan di README.md")
    readme.write_text(text, encoding="utf-8")


if __name__ == "__main__":
    main()
