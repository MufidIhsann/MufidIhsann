"""Bangun gambar kontribusi isometrik dan bahasa pemrograman untuk README."""
import json
import math
import os
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"

BG_TOP = "#1B2F57"
BG_BOTTOM = "#0B1220"
TEXT = "#F2F6FF"
MUTED = "#8FA3C4"
SOFT = "#C4D3EC"
FONT = "'Segoe UI',system-ui,-apple-system,Helvetica,Arial,sans-serif"


def api(path, token=None):
    headers = {"User-Agent": "profile-stats", "Accept": "application/vnd.github+json"}
    if token:
        headers["Authorization"] = f"bearer {token}"
    req = urllib.request.Request("https://api.github.com" + path, headers=headers)
    with urllib.request.urlopen(req, timeout=30) as res:
        return json.load(res)


def fetch_contributions(user, token):
    query = """query($u:String!){user(login:$u){contributionsCollection{contributionCalendar{
      totalContributions weeks{contributionDays{date weekday contributionCount}}}}}}"""
    req = urllib.request.Request(
        "https://api.github.com/graphql",
        data=json.dumps({"query": query, "variables": {"u": user}}).encode(),
        headers={
            "Authorization": f"bearer {token}",
            "User-Agent": "profile-stats",
            "Content-Type": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=30) as res:
        body = json.load(res)
    if body.get("errors"):
        sys.exit(f"GitHub API: {body['errors']}")
    return body["data"]["user"]["contributionsCollection"]["contributionCalendar"]


def fetch_languages(user, token):
    totals = {}
    for repo in api(f"/users/{user}/repos?per_page=100", token):
        if repo["fork"] or repo["name"].lower() == user.lower():
            continue
        for lang, size in api(f"/repos/{user}/{repo['name']}/languages", token).items():
            totals[lang] = totals.get(lang, 0) + size
    if not totals:
        sys.exit("Tidak ada data bahasa dari repo publik")
    return sorted(totals.items(), key=lambda kv: kv[1], reverse=True)


def background(width, height):
    return (
        f'<defs><radialGradient id="g" cx="76%" cy="50%" r="55%">'
        f'<stop offset="0" stop-color="{BG_TOP}"/><stop offset="1" stop-color="{BG_BOTTOM}"/>'
        f'</radialGradient></defs>'
        f'<rect width="{width}" height="{height}" rx="18" fill="url(#g)"/>'
    )


def poly(points, fill, extra=""):
    pts = " ".join(f"{x:.1f},{y:.1f}" for x, y in points)
    return f'<polygon points="{pts}" fill="{fill}"{extra}/>'


def build_contrib_svg(cal):
    weeks = [w["contributionDays"] for w in cal["weeks"]]
    days = [d for w in weeks for d in w]
    total = cal["totalContributions"]
    active = sum(1 for d in days if d["contributionCount"] > 0)
    peak = max((d["contributionCount"] for d in days), default=0) or 1

    cos = math.cos(math.radians(30))
    cell = 12
    ax = (cos * cell, 0.5 * cell)
    bx = (-cos * cell, 0.5 * cell)
    zscale = 3.2

    def tower_height(count):
        return 0.0 if not count else (1 + round(11 * math.sqrt(count / peak))) * zscale

    items = []
    for x, week in enumerate(weeks):
        for day in week:
            y = day["weekday"]
            ox = ax[0] * x + bx[0] * y
            oy = ax[1] * x + bx[1] * y
            p0 = (ox, oy)
            p1 = (ox + ax[0], oy + ax[1])
            p2 = (ox + ax[0] + bx[0], oy + ax[1] + bx[1])
            p3 = (ox + bx[0], oy + bx[1])
            h = tower_height(day["contributionCount"])
            items.append((x + y, x, y, p0, p1, p2, p3, h))

    xs, ys = [], []
    for _, _, _, p0, p1, p2, p3, h in items:
        for px, py in (p0, p1, p2, p3):
            xs.append(px)
            ys.extend((py, py - h))
    minx, maxx = min(xs), max(xs)
    miny, maxy = min(ys), max(ys)

    left_w, gap = 430, 34
    region_x0, region_x1 = left_w + gap, 1200 - 56
    region_y0, region_y1 = 42, 540
    scale = min((region_x1 - region_x0) / (maxx - minx), (region_y1 - region_y0) / (maxy - miny))
    tx = region_x0 + ((region_x1 - region_x0) - (maxx - minx) * scale) / 2 - minx * scale
    ty = region_y0 + ((region_y1 - region_y0) - (maxy - miny) * scale) / 2 - miny * scale

    def tr(p):
        return (p[0] * scale + tx, p[1] * scale + ty)

    shapes = []
    for _, _, _, p0, p1, p2, p3, h in sorted(items, key=lambda i: (i[0], i[1])):
        if h < 1:
            shapes.append(poly([tr(p0), tr(p1), tr(p2), tr(p3)], "#182B4E",
                               ' stroke="#243B66" stroke-width="0.6"'))
            continue
        top = [tr((p[0], p[1] - h)) for p in (p0, p1, p2, p3)]
        left = [tr(p3), tr(p2), tr((p2[0], p2[1] - h)), tr((p3[0], p3[1] - h))]
        right = [tr(p1), tr(p2), tr((p2[0], p2[1] - h)), tr((p1[0], p1[1] - h))]
        shapes.append(poly(left, "#3F6FC0"))
        shapes.append(poly(right, "#2A4A86"))
        shapes.append(poly(top, "#9DBBF5"))

    height = 560
    tx0 = 56
    svg = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="{height}" '
        f'viewBox="0 0 1200 {height}" role="img" '
        f'aria-label="Kalender kontribusi isometrik: {total} kontribusi dalam 12 bulan terakhir">',
        background(1200, height),
        f'<g font-family="{FONT}">',
        f'<text x="{tx0}" y="74" font-size="17" fill="{MUTED}">Kontribusi</text>',
        f'<text x="{tx0}" y="136" font-size="58" font-weight="600" fill="{TEXT}">{total}</text>',
        f'<text x="{tx0}" y="164" font-size="16" fill="{SOFT}">kontribusi dalam 12 bulan terakhir</text>',
        f'<text x="{tx0}" y="232" font-size="30" font-weight="600" fill="#9DBBF5">{active}</text>',
        f'<text x="{tx0}" y="256" font-size="15" fill="{MUTED}">hari aktif</text>',
        f'<text x="{tx0 + 120}" y="232" font-size="30" font-weight="600" fill="#9DBBF5">{peak}</text>',
        f'<text x="{tx0 + 120}" y="256" font-size="15" fill="{MUTED}">tertinggi dalam sehari</text>',
        f'<text x="{tx0}" y="500" font-size="14" fill="{MUTED}">Tiap menara adalah satu hari.</text>',
        f'<text x="{tx0}" y="520" font-size="14" fill="{MUTED}">Tingginya mengikuti jumlah kontribusi.</text>',
        "</g>",
        "".join(shapes),
        "</svg>\n",
    ]
    return "".join(svg)


LANG_COLORS = ["#6B9BF2", "#9DBBF5", "#4F7FD9", "#BFD4FF", "#365DA6", "#8FA3C4"]


def build_languages_svg(languages):
    total = sum(size for _, size in languages)
    top = languages[:6]
    if len(languages) > 6:
        rest = sum(size for _, size in languages[6:])
        top.append(("Lainnya", rest))
    pcts = [size * 100.0 / total for _, size in top]
    rounded = [round(p, 1) for p in pcts]
    rounded[0] = round(100.0 - sum(rounded[1:]), 1)

    bar_x, bar_y, bar_w, bar_h = 56, 88, 1088, 18
    gap = 3
    usable = bar_w - gap * (len(top) - 1)
    segments = []
    cursor = bar_x
    for (name, _), pct in zip(top, rounded):
        w = usable * pct / 100.0
        segments.append(
            f'<rect x="{cursor:.1f}" y="{bar_y}" width="{w:.1f}" height="{bar_h}" '
            f'rx="4" fill="{LANG_COLORS[len(segments) % len(LANG_COLORS)]}"/>'
        )
        cursor += w + gap

    cols, col_w = 3, 362
    legend = []
    for i, ((name, _), pct) in enumerate(zip(top, rounded)):
        col, row = i % cols, i // cols
        x = 56 + col * col_w
        y = 164 + row * 52
        color = LANG_COLORS[i % len(LANG_COLORS)]
        legend.append(f'<circle cx="{x + 6}" cy="{y - 5}" r="5" fill="{color}"/>')
        legend.append(f'<text x="{x + 20}" y="{y}" font-size="16" fill="{TEXT}">{name}</text>')
        legend.append(
            f'<text x="{x + col_w - 28}" y="{y}" font-size="15" fill="{SOFT}" text-anchor="end">{pct:.1f}%</text>'
        )

    height = 300
    svg = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="{height}" '
        f'viewBox="0 0 1200 {height}" role="img" '
        f'aria-label="Bahasa pemrograman dari repo publik: '
        + ", ".join(f"{n} {p:.1f}%" for (n, _), p in zip(top, rounded))
        + '">',
        background(1200, height),
        f'<g font-family="{FONT}">',
        f'<text x="56" y="58" font-size="17" fill="{MUTED}">Bahasa pemrograman</text>',
        *segments,
        *legend,
        f'<text x="56" y="270" font-size="14" fill="{MUTED}">Dihitung dari byte kode di repo proyek publik.</text>',
        "</g>",
        "</svg>\n",
    ]
    return "".join(svg)


def main():
    token = os.environ.get("GITHUB_TOKEN")
    user = os.environ.get("PROFILE_USER") or os.environ.get("GITHUB_REPOSITORY", "/").split("/")[0]
    if not token or not user:
        sys.exit("GITHUB_TOKEN dan PROFILE_USER wajib diisi")

    ASSETS.mkdir(exist_ok=True)
    cal = fetch_contributions(user, token)
    (ASSETS / "contrib.svg").write_text(build_contrib_svg(cal), encoding="utf-8")
    (ASSETS / "languages.svg").write_text(build_languages_svg(fetch_languages(user, token)), encoding="utf-8")
    print("assets/contrib.svg dan assets/languages.svg diperbarui")


if __name__ == "__main__":
    main()
