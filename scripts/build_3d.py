"""Bangun model STL interaktif dari kontribusi GitHub untuk README."""
import datetime as dt
import json
import math
import os
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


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


def main():
    if "--placeholder" in sys.argv:
        weeks, _ = empty_year()
    else:
        weeks, _ = fetch(os.environ["USERNAME"], os.environ["GITHUB_TOKEN"])
    peak = max((d["contributionCount"] for w in weeks for d in w), default=0) or 1

    readme = ROOT / "README.md"
    block = "<!-- STL:START -->\n```stl\n%s```\n<!-- STL:END -->" % make_stl(weeks, peak)
    text, found = re.subn(r"<!-- STL:START -->.*?<!-- STL:END -->", lambda _: block,
                          readme.read_text(encoding="utf-8"), flags=re.S)
    if not found:
        sys.exit("Penanda STL:START / STL:END tidak ditemukan di README.md")
    readme.write_text(text, encoding="utf-8")


if __name__ == "__main__":
    main()
