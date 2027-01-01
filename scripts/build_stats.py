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


FRAMES = 36
DURATION = 5.0
YAW_CENTER = math.radians(25)
YAW_AMP = math.radians(16)
TILT = 0.577


def lerp_color(a, b, t):
    ca = [int(a[i:i + 2], 16) for i in (1, 3, 5)]
    cb = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(x + (y - x) * t):02X}" for x, y in zip(ca, cb))


def build_contrib_svg(cal):
    weeks = [w["contributionDays"] for w in cal["weeks"]]
    days = [d for w in weeks for d in w]
    total = cal["totalContributions"]
    active = sum(1 for d in days if d["contributionCount"] > 0)
    peak = max((d["contributionCount"] for d in days), default=0) or 1
    nx = len(weeks)
    cx, cy = nx / 2, 3.5

    def tower_height(count):
        return 0.25 + 3.1 * math.sqrt(count / peak)

    towers = [
        (x + 0.5, d["weekday"] + 0.5, tower_height(d["contributionCount"]), d["contributionCount"])
        for x, week in enumerate(weeks)
        for d in week
        if d["contributionCount"] > 0
    ]

    def raw(x, y, z, yaw):
        X, Y = x - cx, y - cy
        cos, sin = math.cos(yaw), math.sin(yaw)
        rx = X * cos - Y * sin
        ry = X * sin + Y * cos
        return rx, ry * TILT - z * 0.85

    yaws = [YAW_CENTER + YAW_AMP * math.sin(2 * math.pi * i / FRAMES) for i in range(FRAMES)]

    def corners(x, y, z, yaw):
        return [(x0, y0, z) for x0, y0 in ((x, y), (x + 1, y), (x + 1, y + 1), (x, y + 1))]

    all_pts = []
    for yaw in yaws:
        for x0, y0 in ((0, 0), (nx, 0), (nx, 7), (0, 7)):
            all_pts.append(raw(x0, y0, 0, yaw))
            all_pts.append(raw(x0, y0, -0.55, yaw))
        for tx, ty, th, _ in towers:
            for px in (tx - 0.5, tx + 0.5):
                for py in (ty - 0.5, ty + 0.5):
                    all_pts.append(raw(px, py, th, yaw))
                    all_pts.append(raw(px, py, 0, yaw))
    minx = min(p[0] for p in all_pts)
    maxx = max(p[0] for p in all_pts)
    miny = min(p[1] for p in all_pts)
    maxy = max(p[1] for p in all_pts)

    height = 560
    region_x0, region_x1 = 360, 1144
    region_y0, region_y1 = 78, 536
    scale = min((region_x1 - region_x0) / (maxx - minx), (region_y1 - region_y0) / (maxy - miny))
    ox = region_x0 + ((region_x1 - region_x0) - (maxx - minx) * scale) / 2 - minx * scale
    oy = region_y0 + ((region_y1 - region_y0) - (maxy - miny) * scale) / 2 - miny * scale

    def proj(x, y, z, yaw):
        rx, ry = raw(x, y, z, yaw)
        return (ox + rx * scale, oy + ry * scale)

    def face(points, yaw, fill, extra=""):
        return poly([proj(px, py, pz, yaw) for px, py, pz in points], fill, extra)

    frames = []
    for index, yaw in enumerate(yaws):
        shapes = []
        # pelat dasar kalender: sisi yang terlihat lalu permukaan atas
        shapes.append(face([(x, 7, 0) for x in (0, nx)] + [(x, 7, -0.55) for x in (nx, 0)],
                           yaw, "#122039"))
        shapes.append(face([(nx, y, 0) for y in (0, 7)] + [(nx, y, -0.55) for y in (7, 0)],
                           yaw, "#0F1A30"))
        shapes.append(face([(0, 0, 0), (nx, 0, 0), (nx, 7, 0), (0, 7, 0)], yaw, "#14213B",
                           ' stroke="#6B9BF2" stroke-opacity=".55" stroke-width=".8"'))

        lines = []
        for y in range(8):
            a = proj(0, y, 0, yaw)
            b = proj(nx, y, 0, yaw)
            lines.append(f"M{a[0]:.1f} {a[1]:.1f}L{b[0]:.1f} {b[1]:.1f}")
        for x in range(nx + 1):
            a = proj(x, 0, 0, yaw)
            b = proj(x, 7, 0, yaw)
            lines.append(f"M{a[0]:.1f} {a[1]:.1f}L{b[0]:.1f} {b[1]:.1f}")
        shapes.append(f'<path d="{"".join(lines)}" fill="none" stroke="#365DA6" stroke-opacity=".55" stroke-width=".7"/>')

        def depth(t):
            X, Y = t[0] - cx, t[1] - cy
            return X * math.sin(yaw) + Y * math.cos(yaw)

        for tx, ty, th, count in sorted(towers, key=depth):
            x0, x1 = tx - 0.5, tx + 0.5
            y0, y1 = ty - 0.5, ty + 0.5
            # sisi kiri (+Y) dan sisi kanan (+X), lalu atap
            shapes.append(face([(x0, y1, 0), (x1, y1, 0), (x1, y1, th), (x0, y1, th)], yaw, "#3F6FC0"))
            shapes.append(face([(x1, y0, 0), (x1, y1, 0), (x1, y1, th), (x1, y0, th)], yaw, "#2A4A86"))
            top = lerp_color("#6B9BF2", "#C7DBFF", math.sqrt(count / peak))
            shapes.append(face([(x0, y0, th), (x1, y0, th), (x1, y1, th), (x0, y1, th)], yaw, top,
                               ' stroke="#DCE8FF" stroke-opacity=".45" stroke-width=".5"'))

        delay = -index * DURATION / FRAMES
        cls = "fr f0" if index == 0 else "fr"
        frames.append(
            f'<g class="{cls}" style="animation-delay:{delay:.3f}s">{"".join(shapes)}</g>'
        )

    peek = 100 / FRAMES
    tx0 = 56
    svg = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="{height}" '
        f'viewBox="0 0 1200 {height}" role="img" '
        f'aria-label="Kalender kontribusi 3D berputar: {total} kontribusi dalam 12 bulan terakhir">',
        f'<style>.fr{{opacity:0;animation:spin {DURATION}s linear infinite}}'
        f'@keyframes spin{{0%,{peek - 0.01:.2f}%{{opacity:1}}{peek:.2f}%,100%{{opacity:0}}}}'
        f'@media (prefers-reduced-motion:reduce){{.fr{{animation:none!important;opacity:0}}.f0{{opacity:1}}}}</style>',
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
        "".join(frames),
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
    (ASSETS / "contrib-3d.svg").write_text(build_contrib_svg(cal), encoding="utf-8")
    (ASSETS / "languages.svg").write_text(build_languages_svg(fetch_languages(user, token)), encoding="utf-8")
    print("assets/contrib-3d.svg dan assets/languages.svg diperbarui")


if __name__ == "__main__":
    main()
