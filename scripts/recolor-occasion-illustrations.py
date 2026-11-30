# Recolours assets/occasions/build/*.png into one shaded set per colour theme.
# Usage: python3 scripts/recolor-occasion-illustrations.py assets/occasions/build assets/occasions/build
# Needs: pip install pillow numpy scipy
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage

SRC, OUT = sys.argv[1], sys.argv[2]
NAMES = ["colors", "photo-stand", "dining-table", "venue", "cake-table"]
# deep -> mid -> light shades per theme
THEMES = {
    "white":     ["#D9CFBD", "#ECE5D8", "#FFFFFF"],
    "black":     ["#1C1C1C", "#4A4A4A", "#8C8C8C"],
    "pink":      ["#D94F7E", "#F08DB0", "#F9C4D6"],
    "baby_blue": ["#4A90D0", "#8CC1EE", "#C8E3F9"],
    "lavender":  ["#7656C0", "#A68BDF", "#D6CAF3"],
    "red":       ["#A51D1D", "#D93732", "#F08A84"],
}

def rgb2hls(rgb):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mx, mn = rgb.max(-1), rgb.min(-1)
    l = (mx + mn) / 2; d = mx - mn
    den = np.where(l > 0.5, 2 - mx - mn, mx + mn); den = np.where(den == 0, 1, den)
    s = np.where(d == 0, 0, d / den)
    dd = np.where(d == 0, 1, d)
    h = np.where(mx == r, ((g - b) / dd) % 6, np.where(mx == g, (b - r) / dd + 2, (r - g) / dd + 4))
    return np.where(d == 0, 0, h) * 60, l, s

def hls2rgb(h, l, s):
    c = (1 - np.abs(2 * l - 1)) * s
    x = c * (1 - np.abs((h / 60) % 2 - 1)); m = l - c / 2; z = np.zeros_like(h)
    seg = (h // 60).astype(int) % 6
    cs = [seg == i for i in range(6)]
    r = np.select(cs, [c, x, z, z, x, c]); g = np.select(cs, [x, c, c, x, z, z]); b = np.select(cs, [z, z, x, c, c, x])
    return np.stack([r + m, g + m, b + m], -1)

def hexhls(h):
    h = h.lstrip("#"); rgb = np.array([int(h[i:i+2], 16) for i in (0, 2, 4)]) / 255
    a, b, c = rgb2hls(rgb[None, None, :]); return a.item(), b.item(), c.item()


# (x, y, tier) seed per object; tier 0 = deep, 1 = mid, 2 = light.
SEEDS = {
    "colors": [(280, 200, 1), (410, 250, 0)],
    "photo-stand": [(250, 85, 0), (130, 230, 2), (145, 318, 1)],
    "dining-table": [(120, 220, 1), (550, 300, 1), (200, 400, 0), (250, 215, 2), (460, 218, 2),
                     (175, 282, 2), (405, 292, 2), (340, 128, 2), (295, 172, 2), (362, 183, 2)],
    "venue": [(168, 172, 0), (125, 230, 2), (485, 178, 0), (455, 250, 2), (300, 420, 1)],
    "cake-table": [(280, 70, 0), (275, 195, 1), (393, 112, 2), (450, 140, 2)],
}

for name in NAMES:
    im = np.asarray(Image.open(f"{SRC}/{name}.png").convert("RGBA")).astype(float) / 255
    rgb, alpha = im[..., :3], im[..., 3:]
    h, l, s = rgb2hls(rgb)
    dist = np.abs(((h - 4 + 180) % 360) - 180)
    w = (np.clip((15 - dist) / 5, 0, 1) * np.clip((s - 0.18) / 0.14, 0, 1))[..., None]
    core = ndimage.binary_opening((w[..., 0] > 0.5) & (alpha[..., 0] > 0.5), iterations=1)
    grad = np.hypot(ndimage.sobel(l, 0), ndimage.sobel(l, 1))
    grad = (np.clip(grad / grad.max(), 0, 1) * 255).astype(np.uint8)
    comps, nc = ndimage.label(core)
    obj = np.zeros(l.shape, int)          # object id per pixel (0 = none)
    tiers = [2]                            # tier per object id
    for c in range(1, nc + 1):
        cm = comps == c
        seeds = [(x, y, t) for x, y, t in SEEDS[name] if cm[y, x]]
        if not seeds:
            tiers.append(2); obj[cm] = len(tiers) - 1; continue
        if len(seeds) == 1:
            tiers.append(seeds[0][2]); obj[cm] = len(tiers) - 1; continue
        mk = np.zeros(l.shape, np.int16); mk[~cm] = 1
        for i, (x, y, t) in enumerate(seeds):
            mk[max(y-3,0):y+4, max(x-3,0):x+4] = i + 2
        mk[~cm] = 1
        ws = ndimage.watershed_ift(grad, mk)
        for i, (x, y, t) in enumerate(seeds):
            tiers.append(t); obj[cm & (ws == i + 2)] = len(tiers) - 1
    for x, y, t in SEEDS[name]:
        if not core[y, x]: print("  seed off-mask", name, x, y)
    n = len(tiers) - 1
    means = np.concatenate([[0], ndimage.mean(l, obj, range(1, n + 1))])
    _, gi = ndimage.distance_transform_edt(obj == 0, return_indices=True)
    near = obj[gi[0], gi[1]]
    pm, pt = means[near], np.array(tiers)[near]
    for theme, shades in THEMES.items():
        hls = np.array([hexhls(c) for c in shades])
        th, tl, ts = hls[pt, 0], hls[pt, 1], hls[pt, 2]
        k = 1.25 if theme == "black" else 1.0
        nl = np.clip(tl + (l - pm) * k, 0.03, 0.985)
        out = rgb * (1 - w) + hls2rgb(th, nl, ts) * w
        os.makedirs(f"{OUT}/{theme}", exist_ok=True)
        Image.fromarray((np.concatenate([out, alpha], -1) * 255 + 0.5).astype(np.uint8), "RGBA").save(f"{OUT}/{theme}/{name}.png", optimize=True)
    print(name, "objects", n)
