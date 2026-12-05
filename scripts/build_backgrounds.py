#!/usr/bin/env python3
"""Draws the calm landscapes used behind the verse of the day: public/backgrounds/bg-01.svg ... bg-24.svg.

They are generated art (sky, fields, water, mountains in six times of day), so they are tiny files and
have no photo licence to worry about. To use real photos instead, put them in public/backgrounds/ and
list their file names in src/data/backgrounds.ts.

    python3 scripts/build_backgrounds.py
"""
import math
import os
import random

W, H = 1000, 1400
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "backgrounds")

# name: (sky top, sky middle, sky horizon, sun, far land, near land)
PALETTES = {
    "dawn": ("#38467a", "#b98aa8", "#f5c394", "#fff1cf", "#8c7fa8", "#2f3b5c"),
    "morning": ("#4a88c2", "#a5d0ec", "#f3eedc", "#fffbe8", "#9cc0c9", "#2f6a5a"),
    "noon": ("#2f7cc0", "#7db8e6", "#cfe6f5", "#ffffff", "#8fb7c9", "#2e6b4f"),
    "golden": ("#566fa3", "#e5ae88", "#f8dca4", "#fff2c8", "#c19a86", "#4f5b3c"),
    "sunset": ("#2e386a", "#c0627a", "#f4a95c", "#ffe3ad", "#8a5b7a", "#2b2748"),
    "dusk": ("#1b244c", "#464b88", "#a68bc2", "#f4f1e6", "#6a6397", "#1b2040"),
}
SCENES = ["hills", "fields", "water", "mountains"]


def mix(a: str, b: str, t: float) -> str:
    pa = [int(a[i : i + 2], 16) for i in (1, 3, 5)]
    pb = [int(b[i : i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(x + (y - x) * t):02x}" for x, y in zip(pa, pb))


def ridge(rng, base, amp, rough=0.0, step=10):
    """Smooth random skyline: a few sine waves with random phase, plus optional sharper peaks."""
    waves = [(rng.uniform(0.002, 0.004) * (k + 1), rng.uniform(0, 6.28), amp / (k + 1.4)) for k in range(3)]
    pts = []
    for x in range(-step, W + 2 * step, step):
        y = base + sum(a * math.sin(x * f + p) for f, p, a in waves)
        if rough:
            y -= rough * abs(math.sin(x * 0.011 + waves[0][1])) ** 1.5 * amp
        pts.append((x, round(y)))
    d = f"M{pts[0][0]},{H} " + " ".join(f"L{x},{y}" for x, y in pts) + f" L{pts[-1][0]},{H} Z"
    return d


def cloud(rng, cx, cy, scale, color, opacity):
    parts = []
    for _ in range(5):
        parts.append(
            f'<ellipse cx="{round(cx + rng.uniform(-120, 120) * scale)}" cy="{round(cy + rng.uniform(-18, 18) * scale)}" '
            f'rx="{round(rng.uniform(90, 190) * scale)}" ry="{round(rng.uniform(22, 44) * scale)}"/>'
        )
    return f'<g fill="{color}" opacity="{opacity}" filter="url(#blur)">{"".join(parts)}</g>'


def build(index: int, palette_name: str, scene: str) -> str:
    rng = random.Random(index * 7919)
    top, mid, hor, sun, far, near = PALETTES[palette_name]
    horizon = {"hills": 760, "fields": 800, "water": 820, "mountains": 740}[scene]
    night = palette_name == "dusk"
    sun_x = rng.randint(250, 750)
    sun_y = horizon - rng.randint(70, 260)
    out = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice">',
        "<defs>",
        f'<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{top}"/>'
        f'<stop offset=".55" stop-color="{mid}"/><stop offset="1" stop-color="{hor}"/></linearGradient>',
        f'<radialGradient id="glow" cx="{sun_x}" cy="{sun_y}" r="520" gradientUnits="userSpaceOnUse">'
        f'<stop offset="0" stop-color="{sun}" stop-opacity=".85"/><stop offset=".35" stop-color="{sun}" stop-opacity=".22"/>'
        f'<stop offset="1" stop-color="{sun}" stop-opacity="0"/></radialGradient>',
        '<filter id="blur" x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="16"/></filter>',
        '<filter id="soft"><feGaussianBlur stdDeviation="4"/></filter>',
        "</defs>",
        f'<rect width="{W}" height="{H}" fill="url(#sky)"/>',
    ]
    if night:
        for _ in range(70):
            out.append(
                f'<circle cx="{rng.randint(0, W)}" cy="{rng.randint(0, horizon - 120)}" r="{rng.choice([1, 1, 1.5, 2])}" '
                f'fill="#fff" opacity="{rng.uniform(0.3, 0.9):.2f}"/>'
            )
    out.append(f'<rect width="{W}" height="{H}" fill="url(#glow)"/>')
    out.append(f'<circle cx="{sun_x}" cy="{sun_y}" r="{46 if not night else 38}" fill="{sun}" opacity=".95"/>')
    for _ in range(rng.randint(2, 4)):
        out.append(cloud(rng, rng.randint(80, 920), rng.randint(180, horizon - 220), rng.uniform(0.8, 1.6), "#ffffff", f"{rng.uniform(0.25, 0.5):.2f}"))

    if scene == "water":
        out.append(f'<path d="{ridge(rng, horizon - 30, 22, step=14)}" fill="{mix(far, hor, .35)}"/>')
        sea_top, sea_bot = mix(hor, far, 0.55), mix(near, top, 0.25)
        out.append(
            f'<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{sea_top}"/>'
            f'<stop offset="1" stop-color="{sea_bot}"/></linearGradient>'
        )
        out.append(f'<rect y="{horizon}" width="{W}" height="{H - horizon}" fill="url(#sea)"/>')
        for i in range(34):  # sun glitter, wider and fainter as it nears the viewer
            y = horizon + 10 + i * 17 + rng.randint(-4, 4)
            w = 20 + i * 7 + rng.randint(0, 40)
            out.append(
                f'<rect x="{round(sun_x - w / 2 + rng.randint(-14, 14))}" y="{y}" width="{w}" height="{2 + i // 9}" rx="2" '
                f'fill="{sun}" opacity="{max(0.08, 0.7 - i * 0.02):.2f}" filter="url(#soft)"/>'
            )
        for i in range(26):  # gentle ripples across the whole sea
            y = horizon + 40 + i * 21
            x = rng.randint(-100, W - 100)
            out.append(f'<rect x="{x}" y="{y}" width="{rng.randint(120, 380)}" height="2" rx="1" fill="#fff" opacity=".10"/>')
        out.append(f'<path d="{ridge(rng, H - 110, 26, step=14)}" fill="{mix(near, "#000000", .15)}"/>')
    else:
        layers = 4 if scene != "mountains" else 5
        for i in range(layers):
            t = i / (layers - 1)
            color = mix(far, near, t**0.9)
            base = horizon + t * (H - horizon - 140) * (0.55 if scene == "fields" else 0.75)
            if scene == "mountains":
                d = ridge(rng, base - (1 - t) * 40, 70 - t * 25, rough=0.9 - 0.5 * t, step=8)
            else:
                d = ridge(rng, base, 38 + t * 30, step=12)
            out.append(f'<path d="{d}" fill="{color}"/>')
            if scene == "mountains" and i < layers - 1:  # mist between ridges
                out.append(
                    f'<rect y="{round(base)}" width="{W}" height="160" fill="{hor}" opacity="{0.28 - 0.04 * i:.2f}" filter="url(#blur)"/>'
                )
        if scene == "fields":  # furrows running toward the horizon
            vx = rng.randint(380, 620)
            for k in range(-9, 10):
                x2 = vx + k * 150
                out.append(
                    f'<path d="M{vx + k * 12},{horizon + 190} L{x2},{H}" stroke="{mix(near, hor, .5)}" stroke-width="{2 + abs(k) // 3}" '
                    f'opacity=".16" fill="none"/>'
                )
            out.append(f'<path d="{ridge(rng, H - 90, 24, step=12)}" fill="{mix(near, "#000000", .2)}"/>')
    out.append("</svg>")
    return "".join(out)


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    n = 0
    for scene in SCENES:
        for palette in PALETTES:
            n += 1
            with open(os.path.join(OUT, f"bg-{n:02d}.svg"), "w") as fh:
                fh.write(build(n, palette, scene))
    print(f"wrote {n} images to public/backgrounds")


if __name__ == "__main__":
    main()
