# Renders the brand-coral clay 3D icons for the occasion loading sequence.
# Usage: python3 scripts/render-clay-loading-icons.py assets/occasions/loading
# Needs: pip install pillow numpy scipy
import sys, math, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

N = 2048
OUT = sys.argv[1]
CORAL = (248, 131, 121); CORAL_D = (226, 104, 95); CORAL_L = (251, 180, 172)
CREAM = (250, 241, 231); GOLD = (232, 186, 98); WHITE = (255, 252, 248)

def canvas():
    return Image.new("L", (N, N), 0)

def mask_of(draw_fn):
    im = canvas(); draw_fn(ImageDraw.Draw(im)); return np.asarray(im) > 127

def rrect(x0, y0, x1, y1, r):
    return mask_of(lambda d: d.rounded_rectangle([x0, y0, x1, y1], r, fill=255))

def ellipse(cx, cy, rx, ry=None):
    ry = ry or rx
    return mask_of(lambda d: d.ellipse([cx-rx, cy-ry, cx+rx, cy+ry], fill=255))

def poly(pts):
    return mask_of(lambda d: d.polygon(pts, fill=255))

def thick_line(p0, p1, w):
    def f(d):
        d.line([p0, p1], fill=255, width=w)
        for p in (p0, p1): d.ellipse([p[0]-w/2, p[1]-w/2, p[0]+w/2, p[1]+w/2], fill=255)
    return mask_of(f)

def soften(m, s=22):
    return ndimage.gaussian_filter(m.astype(float), s) > 0.5

def star4(cx, cy, r, p=0.62):
    yy, xx = np.mgrid[0:N, 0:N]
    u, v = np.abs(xx - cx) / r, np.abs(yy - cy) / r
    return soften((u ** p + v ** p) <= 1, max(r * 0.05, 8))

def render(layers, name):
    """layers: list of (mask, base_z, bevel_radius, color). Later = on top."""
    H = np.zeros((N, N)); C = np.zeros((N, N, 3)); A = np.zeros((N, N), bool)
    for m, z, R, col in layers:
        d = ndimage.distance_transform_edt(m)
        t = np.clip(d / R, 0, 1)
        prof = R * np.sqrt(1 - (1 - t) ** 2)
        H = np.where(m, z + prof, H)
        C[m] = col; A |= m
    Hs = ndimage.gaussian_filter(H, 2)
    gy, gx = np.gradient(Hs)
    n = np.dstack([-gx, -gy, np.ones_like(H)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    L = np.array([-0.45, -0.65, 0.85]); L /= np.linalg.norm(L)
    ndl = np.clip((n * L).sum(2), 0, 1)
    V = np.array([0, 0, 1.0]); Hh = (L + V); Hh /= np.linalg.norm(Hh)
    spec = np.clip((n * Hh).sum(2), 0, 1) ** 16 * 0.10
    cav = np.clip(ndimage.gaussian_filter(H, 30) - H, 0, None)
    ao = np.clip(1 - cav / 90, 0.72, 1)
    rim = np.clip(1 - n[..., 2], 0, 1) ** 2 * 0.12  # soft bounce at edges
    shade = (0.66 + 0.44 * ndl) * ao
    col = C / 255
    out = col * shade[..., None] + spec[..., None] + rim[..., None] * col
    rng = np.random.default_rng(7)
    grain = ndimage.gaussian_filter(rng.normal(0, 1, (N, N)), 1.2) * 0.018
    out = np.clip(out + grain[..., None], 0, 1)
    # soft drop shadow
    sh = ndimage.gaussian_filter(A.astype(float), 38)
    sh = np.roll(sh, 46, axis=0) * 0.22
    rgba = np.zeros((N, N, 4))
    shadow_col = np.array([122, 58, 51]) / 255
    rgba[..., :3] = np.where(A[..., None], out, shadow_col)
    rgba[..., 3] = np.where(A, 1.0, sh)
    img = Image.fromarray((rgba * 255 + 0.5).astype(np.uint8), "RGBA").resize((512, 512), Image.LANCZOS)
    img.save(f"{OUT}/{name}.png", optimize=True)

c = N // 2
# 1. Clipboard: coral board, cream sheet, gold clip, checklist rows
L1 = [
    (rrect(c-470, c-560, c+470, c+640, 150), 0, 120, CORAL),
    (rrect(c-360, c-400, c+360, c+520, 90), 70, 50, CREAM),
    (rrect(c-200, c-640, c+200, c-400, 90), 120, 70, GOLD),
]
for i, y in enumerate([c-210, c+20, c+250]):
    L1 += [(ellipse(c-220, y, 62), 110, 40, CORAL if i < 2 else CORAL_L),
           (rrect(c-110, y-42, c+250 - (i == 2) * 120, y+42, 42), 105, 30, CORAL_L)]
render(L1, "requirements")

# 2. Magnifying glass: coral ring + handle, pale lens
ring_out = ellipse(c-110, c-110, 470); ring_in = ellipse(c-110, c-110, 330)
L2 = [
    (thick_line((c+200, c+200), (c+600, c+600), 210), 0, 105, CORAL_D),
    (ring_out & ~ring_in, 30, 120, CORAL),
    (ring_in, 10, 260, (255, 233, 228)),
    (ellipse(c-260, c-280, 70, 44), 120, 40, WHITE),
]
render(L2, "options")

# 3. Trophy: coral cup + handles, gold star, cream base
yy = np.mgrid[0:N, 0:N][0]
cup = (rrect(c-400, c-620, c+400, c-260, 60) | ellipse(c, c-260, 400, 400)) & (yy >= c-620)
cup = soften(cup, 30)
hl = ellipse(c-430, c-330, 230) & ~ellipse(c-430, c-330, 120)
hr = ellipse(c+430, c-330, 230) & ~ellipse(c+430, c-330, 120)
handles = (hl | hr) & ~poly([(c-420, c-700), (c+420, c-700), (c+420, c+200), (c-420, c+200)])
L3 = [
    (rrect(c-420, c+430, c+420, c+640, 90), 0, 90, CREAM),
    (rrect(c-110, c+120, c+110, c+470, 60), 0, 80, CORAL_D),
    (handles, 20, 90, CORAL_D),
    (cup, 40, 160, CORAL),
    (star4(c, c-330, 200, 0.7), 170, 60, GOLD),
]
render(L3, "compare")

# 4. Sparkles: big coral star, gold + light coral small ones
L4 = [
    (star4(c-90, c+60, 560, 0.68), 0, 200, CORAL),
    (star4(c+420, c-430, 270, 0.68), 0, 110, GOLD),
    (star4(c+440, c+480, 180, 0.68), 0, 80, CORAL_L),
]
render(L4, "touches")
print("ok")
