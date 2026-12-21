"""Renders the twelve diamond pictures used by the shop's shape pickers
(public/img/cuts.webp on `main`, assets/mj-cuts.webp on `shopify`).

Each cut is built from its real facet layout (brilliant cuts: table, stars, bezels,
girdle facets and pavilion mains; step cuts: concentric steps) and drawn face-up by
tracing light through the stone: reflection, total internal reflection and
refraction at every facet. The stone sits in a photographer's light tent (white
panels, the camera overhead); a few small lamps are split into colours by the
diamond's dispersion, which gives the small flecks of fire.

The step cuts (emerald, asscher, baguette, hexagon) are tipped 4 degrees, as a stone
sits in a real photo. Perfectly level, their long flat steps mirror the dark camera
along whole rings at once, which reads as solid black frames, a drawing rather than
a stone; brilliant cuts hide this in their many small facets, so they stay level.

Needs Python 3 with numpy, scipy and Pillow.
usage: python tools/render-diamonds.py OUT_DIR [--size 128] [--ss 4]
  Writes OUT_DIR/<cut>.png for each cut and OUT_DIR/cuts.webp, the 4 x 3 grid the
  site uses (order: CUTS below, the same as src/components/DiamondIcon.tsx).
  --only round,oval renders just those cuts (no grid); --debug colours each facet.
"""
import math
import os
import sys

import numpy as np
from PIL import Image
from scipy.spatial import ConvexHull

TAU = 2 * math.pi


# ---------------------------------------------------------------- outlines (2-D)
def hull2d(pts):
    h = ConvexHull(pts)
    return pts[h.vertices]  # counter-clockwise


def poly_circle(n=240, r=1.0):
    a = np.linspace(0, TAU, n, endpoint=False)
    return np.stack([r * np.cos(a), r * np.sin(a)], 1)


def poly_ellipse(a, b, n=240):
    t = np.linspace(0, TAU, n, endpoint=False)
    return np.stack([a * np.cos(t), b * np.sin(t)], 1)


def poly_marquise(w=0.5, n=240):
    """Two circular arcs meeting in points at (0, ±1); half width w."""
    c = (1 - w * w) / (2 * w)
    rho = c + w
    tip = math.atan2(1, c)
    t = np.linspace(-tip, tip, n // 2)
    right = np.stack([-c + rho * np.cos(t), rho * np.sin(t)], 1)
    left = right * np.array([-1, 1])
    return hull2d(np.vstack([right, left]))


def poly_pear(w=0.62, n=240):
    """Pointed top at (0, 1), round bottom."""
    ves = poly_marquise(w, n)
    circ = poly_circle(n, w) + np.array([0, -(1 - w)])
    return hull2d(np.vstack([ves, circ]))


def poly_rect_cut(a, b, c):
    pts = [(a, -b + c), (a, b - c), (a - c, b), (-a + c, b), (-a, b - c), (-a, -b + c), (-a + c, -b), (a - c, -b)]
    out = []
    for p in pts:
        if not out or np.hypot(p[0] - out[-1][0], p[1] - out[-1][1]) > 1e-9:
            out.append(p)
    if np.hypot(out[0][0] - out[-1][0], out[0][1] - out[-1][1]) < 1e-9:
        out.pop()
    return np.array(out, float)


def poly_superellipse(a, b, p=4.0, n=240):
    t = np.linspace(0, TAU, n, endpoint=False)
    c, s = np.cos(t), np.sin(t)
    return np.stack([a * np.sign(c) * np.abs(c) ** (2 / p), b * np.sign(s) * np.abs(s) ** (2 / p)], 1)


def poly_hexagon(r=1.0):
    a = np.radians(90 + 60 * np.arange(6))
    return np.stack([r * np.cos(a), r * np.sin(a)], 1)


def heart_curve(n=720):
    t = np.linspace(0, TAU, n, endpoint=False)
    x = 16 * np.sin(t) ** 3
    y = 13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)
    return np.stack([x, y], 1)


def edges2d(poly):
    """Outward unit normals n and offsets d of a CCW polygon (inside: n·p <= d)."""
    e = np.roll(poly, -1, 0) - poly
    n = np.stack([e[:, 1], -e[:, 0]], 1)
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    d = (n * poly).sum(1)
    return n, d


def polar_r(poly, c, phi):
    n, d = edges2d(poly)
    u = np.array([math.cos(phi), math.sin(phi)])
    nu = n @ u
    ok = nu > 1e-12
    return float(((d[ok] - n[ok] @ c) / nu[ok]).min())


def outline_point(poly, c, alpha):
    """The outline point at 'parametric' angle alpha (spread like an ellipse's)."""
    a = np.abs(poly[:, 0] - c[0]).max()
    b = np.abs(poly[:, 1] - c[1]).max()
    phi = math.atan2(b * math.sin(alpha), a * math.cos(alpha))
    r = polar_r(poly, c, phi)
    return c + r * np.array([math.cos(phi), math.sin(phi)])


def decimate(poly, n):
    """Fewer outline points, always keeping corners and tips: a point is kept once
    the outline has turned by at least 360/n degrees since the last one kept."""
    if len(poly) <= n:
        return poly
    e = np.roll(poly, -1, 0) - poly
    ang = np.arctan2(e[:, 1], e[:, 0])
    turn = np.abs((ang - np.roll(ang, 1) + np.pi) % TAU - np.pi)
    step = TAU / n
    keep, acc = [], 0.0
    for i in range(len(poly)):
        acc += turn[i]
        if acc >= step * 0.999 or turn[i] >= step:
            keep.append(i)
            acc = 0.0
    return poly[keep]


# ---------------------------------------------------------------- planes (3-D)
def plane_through(points, inside):
    P = np.asarray(points, float)
    if len(P) == 3:
        n = np.cross(P[1] - P[0], P[2] - P[0])
    else:
        cen = P.mean(0)
        n = np.linalg.svd(P - cen)[2][-1]
    n = n / np.linalg.norm(n)
    d = float(n @ P.mean(0))
    if n @ inside > d:
        n, d = -n, -d
    return n, d


def girdle_planes(poly):
    n2, d2 = edges2d(decimate(poly, 72) if len(poly) > 72 else poly)
    return [(np.array([a, b, 0.0]), float(d)) for (a, b), d in zip(n2, d2)]


def pack(planes):
    N = np.array([p[0] for p in planes])
    D = np.array([p[1] for p in planes])
    keep = []
    for i in range(len(N)):
        if not any(N[i] @ N[j] > 1 - 1e-9 and abs(D[i] - D[j]) < 1e-9 for j in keep):
            keep.append(i)
    return N[keep], D[keep]


def brilliant(poly, c=(0.0, 0.0), mains=8, rt=0.57, crown=34.5, pav=40.8, star=0.5, lower=0.78, g=0.05, depth=None):
    """A brilliant cut on any convex outline: table, stars, bezels, upper and lower
    girdle facets, pavilion mains and a pointed culet."""
    c = np.asarray(c, float)
    k = mains
    step = TAU / k
    half = step / 2
    tc, tp = math.tan(math.radians(crown)), math.tan(math.radians(pav))
    zt = g / 2 + (1 - rt) * tc
    re = rt * math.cos(half)
    rs = re + star * (1 - re)
    zs = g / 2 + (1 - rs * math.cos(half)) * tc
    zc = -(g / 2 + (tp if depth is None else depth))
    rl = 1 - lower
    zl = -g / 2 - (1 - rl * math.cos(half)) * tp

    def M(alpha, r, z):
        o = outline_point(poly, c, alpha)
        p = c + r * (o - c)
        return np.array([p[0], p[1], z])

    T = [M(i * step, rt, zt) for i in range(k)]
    S = [M(i * step + half, rs, zs) for i in range(k)]
    G = [M(i * step, 1, g / 2) for i in range(k)]
    H = [M(i * step + half, 1, g / 2) for i in range(k)]
    Gb = [M(i * step, 1, -g / 2) for i in range(k)]
    Hb = [M(i * step + half, 1, -g / 2) for i in range(k)]
    L = [M(i * step + half, rl, zl) for i in range(k)]
    C = np.array([c[0], c[1], zc])
    inside = np.array([c[0], c[1], 0.0])
    pl = [(np.array([0, 0, 1.0]), zt)]
    for i in range(k):
        j = (i + 1) % k
        h = (i - 1) % k
        pl.append(plane_through([T[i], T[j], S[i]], inside))  # star
        pl.append(plane_through([T[i], S[h], G[i], S[i]], inside))  # bezel (kite)
        pl.append(plane_through([S[i], G[i], H[i]], inside))  # upper girdle
        pl.append(plane_through([S[i], H[i], G[j]], inside))
        pl.append(plane_through([Gb[i], L[h], C, L[i]], inside))  # pavilion main
        pl.append(plane_through([Gb[i], Hb[i], L[i]], inside))  # lower girdle
        pl.append(plane_through([Hb[i], Gb[j], L[i]], inside))
    pl += girdle_planes(poly)
    return pack(pl)


def offset_poly(poly, delta):
    """The outline moved inward by delta, as a half-plane intersection so corners
    that shrink away simply disappear (shapes are centred on the origin)."""
    from scipy.spatial import HalfspaceIntersection
    n, d = edges2d(poly)
    hs = np.c_[n, -(d - delta)]
    pts = HalfspaceIntersection(hs, np.zeros(2)).intersections
    return hull2d(pts)


def ring(poly, inset):
    """The outline shrunk so each side moves in by `inset` while the cut corners
    stay (they run on down to the culet, giving step cuts their X)."""
    hw = np.abs(poly[:, 0]).max()
    hh = np.abs(poly[:, 1]).max()
    if abs(hw - hh) < 1e-6 or len(poly) != 8:
        k = 1 - inset / max_inset(poly)
        return poly * max(k, 0.004)
    return poly * np.array([max(1 - inset / hw, 0.004), max(1 - inset / hh, 0.004)])


def step_cut(poly, crown_steps, pav_steps, g=0.05):
    """Concentric step facets (emerald, asscher, baguette, hexagon)."""
    pts = [np.c_[poly, np.full(len(poly), g / 2)], np.c_[poly, np.full(len(poly), -g / 2)]]
    z, inset = g / 2, 0.0
    for w, ang in crown_steps:
        inset += w
        z += w * math.tan(math.radians(ang))
        q = ring(poly, inset)
        pts.append(np.c_[q, np.full(len(q), z)])
    z, inset = -g / 2, 0.0
    deepest = max_inset(poly) - 0.003
    for w, ang in pav_steps:
        w = min(w, deepest - inset)
        inset += w
        z -= w * math.tan(math.radians(ang))
        q = ring(poly, inset)
        pts.append(np.c_[q, np.full(len(q), z)])
    P = np.vstack(pts)
    h = ConvexHull(P)
    planes = [(e[:3] / np.linalg.norm(e[:3]), -e[3] / np.linalg.norm(e[:3])) for e in h.equations]
    return pack(planes)


def tilt(bodies, deg, az):
    """The stone tipped by deg degrees about a level axis pointing at azimuth az."""
    t, a = math.radians(deg), math.radians(az)
    u = np.array([math.cos(a), math.sin(a), 0.0])
    K = np.array([[0, -u[2], u[1]], [u[2], 0, -u[0]], [-u[1], u[0], 0]])
    R = np.eye(3) * math.cos(t) + math.sin(t) * K + (1 - math.cos(t)) * np.outer(u, u)
    return [(N @ R.T, D) for N, D in bodies]


def max_inset(poly):
    n, d = edges2d(poly)
    return float(d.min())  # for shapes centred on the origin


# ---------------------------------------------------------------- the twelve cuts
def cut(name):
    """Returns (bodies, half_width, half_height); a stone is a union of convex bodies."""
    if name == 'round':
        p = poly_circle()
        return [brilliant(p)], 1, 1
    if name == 'oval':
        p = poly_ellipse(0.71, 1.0)
        return [brilliant(p, rt=0.56)], 0.71, 1
    if name == 'marquise':
        p = poly_marquise(0.5)
        return [brilliant(p, rt=0.52, pav=41.5)], 0.5, 1
    if name == 'pear':
        p = poly_pear(0.62)
        return [brilliant(p, c=(0, -0.16), rt=0.55)], 0.62, 1
    if name == 'cushion':
        p = poly_superellipse(0.95, 1.0, 3.2)
        return [brilliant(p, rt=0.55, crown=35)], 0.95, 1
    if name == 'princess':
        p = poly_rect_cut(0.86, 0.86, 0.02)
        return [brilliant(p, mains=8, rt=0.64, crown=34, star=0.5, lower=0.7, depth=0.72)], 0.86, 0.86
    if name == 'radiant':
        p = poly_rect_cut(0.78, 1.0, 0.17)
        return [brilliant(p, mains=16, rt=0.6, crown=34, pav=41.2, star=0.45, lower=0.62, depth=0.88)], 0.78, 1
    if name == 'emerald':
        p = poly_rect_cut(0.7, 1.0, 0.19)
        mi = max_inset(p)
        crown = [(0.07, 44), (0.07, 34), (0.08, 24)]
        pav = [(0.12, 47), (0.15, 43), (0.18, 41), (mi - 0.45 - 0.002, 39.5)]
        return tilt([step_cut(p, crown, pav)], 4, 60), 0.7, 1
    if name == 'asscher':
        p = poly_rect_cut(0.88, 0.88, 0.27)
        mi = max_inset(p)
        crown = [(0.08, 46), (0.08, 36), (0.08, 28)]
        pav = [(0.16, 50), (0.18, 42), (0.2, 40), (mi - 0.54 - 0.002, 38)]
        return tilt([step_cut(p, crown, pav)], 4, 30), 0.88, 0.88
    if name == 'baguette':
        p = poly_rect_cut(0.38, 1.0, 0.025)
        mi = max_inset(p)
        crown = [(0.06, 40), (0.06, 28)]
        pav = [(0.09, 50), (0.1, 42), (mi - 0.19 - 0.002, 39)]
        return tilt([step_cut(p, crown, pav)], 4, 60), 0.38, 1
    if name == 'hexagon':
        p = poly_hexagon(1.0)
        mi = max_inset(p)
        crown = [(0.08, 42), (0.08, 32), (0.09, 24)]
        pav = [(0.16, 50), (0.18, 42), (0.2, 40), (mi - 0.54 - 0.002, 38)]
        return tilt([step_cut(p, crown, pav)], 4, 20), 0.87, 1
    if name == 'heart':
        # Two round lobes (circles) and gently curved sides down to the point.
        lx, ly, r = 0.47, 0.36, 0.55
        cleft = np.array([0.0, ly + math.sqrt(r * r - lx * lx)])
        tip = np.array([0.0, -1.0])
        bodies_planes = []
        halves = []
        for side in (-1, 1):
            t = np.linspace(0, TAU, 360, endpoint=False)
            circ = np.stack([side * lx + r * np.cos(t), ly + r * np.sin(t)], 1)
            circ = circ[side * circ[:, 0] >= 0]
            # tangent from the tip to the lobe, then a slight outward bulge
            ctr = np.array([side * lx, ly])
            dv = ctr - tip
            dist = np.linalg.norm(dv)
            ang = math.atan2(dv[1], dv[0]) + side * math.asin(r / dist)
            tl = math.sqrt(dist * dist - r * r)
            tp = tip + tl * np.array([math.cos(ang), math.sin(ang)])
            s_ = np.linspace(0, 1, 40)[1:-1]
            seg = tip + s_[:, None] * (tp - tip)
            nrm = np.array([-(tp - tip)[1], (tp - tip)[0]]) / tl * (-side)
            if nrm[0] * side < 0:
                nrm = -nrm
            seg = seg + (0.045 * np.sin(np.pi * s_))[:, None] * nrm
            halves.append(hull2d(np.vstack([circ, seg, [cleft, tip, tp]])))
        whole = hull2d(np.vstack(halves))
        N, D = brilliant(whole, c=(0, 0.08), rt=0.52)
        base = [(N[i], D[i]) for i in range(len(N))]
        bodies = [pack(base + girdle_planes(h)) for h in halves]
        return bodies, float(np.abs(whole[:, 0]).max()), float(np.abs(whole[:, 1]).max())
    raise KeyError(name)


CUTS = ['round', 'oval', 'emerald', 'princess', 'pear', 'marquise', 'cushion', 'asscher', 'radiant', 'hexagon', 'baguette', 'heart']


# ---------------------------------------------------------------- ray tracing
BIG = 1e9


def intervals(body, P, V):
    N, D = body
    den = V @ N.T
    num = D[None, :] - P @ N.T
    with np.errstate(divide='ignore', invalid='ignore'):
        t = num / den
    exit_t = np.where(den > 1e-12, t, BIG)
    entry_t = np.where(den < -1e-12, t, -BIG)
    i_out = exit_t.argmin(1)
    i_in = entry_t.argmax(1)
    r = np.arange(len(P))
    t_out = exit_t[r, i_out]
    t_in = entry_t[r, i_in]
    miss = ((np.abs(den) <= 1e-12) & (num < 0)).any(1)
    t_in = np.where(miss, BIG, t_in)
    return t_in, t_out, i_in, i_out


def enter(bodies, P, V):
    best_t = np.full(len(P), BIG)
    best_n = np.zeros((len(P), 3))
    for N, D in bodies:
        t_in, t_out, i_in, _ = intervals((N, D), P, V)
        ok = (t_in < t_out) & (t_out > 0) & (t_in < best_t)
        best_t = np.where(ok, t_in, best_t)
        best_n[ok] = N[i_in[ok]]
    return best_t, best_n


def leave(bodies, P, V):
    """Distance to where a ray inside the stone reaches its surface, and the normal there."""
    res = [intervals(b, P, V) for b in bodies]
    if len(bodies) == 1:
        t_in, t_out, _, i_out = res[0]
        return t_out, bodies[0][0][i_out]
    (ta0, ta1, _, ia), (tb0, tb1, _, ib) = res
    NA, NB = bodies[0][0], bodies[1][0]
    eps = 1e-7
    inA = (ta0 <= eps) & (ta1 > eps)
    inB = (tb0 <= eps) & (tb1 > eps)
    useB = np.where(
        inA & inB,
        tb1 > ta1,
        np.where(inA, (tb0 <= ta1 + 1e-6) & (tb1 > ta1) & (tb0 < tb1), ~inA & inB),
    )
    # a ray inside only B that runs on into A
    contB = inB & ~inA & (ta0 <= tb1 + 1e-6) & (ta1 > tb1) & (ta0 < ta1)
    t = np.where(useB, tb1, ta1)
    n = np.where(useB[:, None], NB[ib], NA[ia])
    t = np.where(contB, ta1, t)
    n = np.where(contB[:, None], NA[ia], n)
    return t, n


def _dir(zd, az):
    zd, az = math.radians(zd), math.radians(az)
    return np.array([math.sin(zd) * math.cos(az), math.sin(zd) * math.sin(az), math.cos(zd)])


# Small lamps (zenith angle, azimuth, radius in degrees, brightness): they make
# the sparkle and, through dispersion, small flecks of coloured fire.
LAMPS = [(34, 20, 1.8, 6.0), (47, 110, 1.5, 5.0), (28, 200, 1.7, 5.5), (55, 290, 1.6, 4.5),
         (40, 245, 1.3, 4.0), (62, 160, 1.4, 4.0), (24, 330, 1.2, 4.5), (58, 60, 1.3, 3.5),
         (44, 175, 1.1, 3.0), (31, 85, 1.2, 3.5)]
_rng = np.random.default_rng(7)
LAMPS += [(float(_rng.uniform(22, 66)), float(_rng.uniform(0, 360)), float(_rng.uniform(0.9, 1.4)),
           float(_rng.uniform(2.5, 5.0))) for _ in range(16)]
CAMERA = _dir(4, 120)
LAMP_DIRS = [(_dir(z, a), math.cos(math.radians(r)), k) for z, a, r, k in LAMPS]


def smooth(x, e0, e1):
    u = np.clip((x - e0) / (e1 - e0), 0, 1)
    return u * u * (3 - 2 * u)


def env_base(V):
    """A photographer's light tent: the camera straight overhead (dark), white
    panels around it split by thin dark seams, a darker horizon and floor, and a
    few small bright lamps."""
    z = np.clip(V[:, 2], -1, 1)
    zd = np.degrees(np.arccos(z))
    az = np.degrees(np.arctan2(V[:, 1], V[:, 0])) % 360
    out = np.full(len(V), 0.10)  # below the horizon
    seam_az = np.abs(((az + 22.5) % 45) - 22.5) * (30 / 22.5)
    panel = 0.95 + 0.25 * np.cos(np.radians(zd - 40) * 2.2)
    seam = np.maximum(smooth(seam_az, 26.8, 28.2), 1 - smooth(np.abs(zd - 47), 0.8, 2.0))
    tent = (zd >= 17) & (zd < 77)
    out = np.where(tent, panel * (1 - seam) + 0.06 * seam, out)
    u = smooth(zd, 7, 16)
    out = np.where(zd < 17, 0.03 + (0.95 - 0.03) * u, out)
    out = np.where((zd >= 73) & (zd <= 90), 0.22 + (0.95 - 0.22) * (1 - smooth(zd, 73, 79)), out)
    return out


def env_lamps(V):
    out = np.zeros(len(V))
    for d, cr, k in LAMP_DIRS:
        c = V @ d
        out = out + k * np.clip((c - cr) / (1 - cr) * 5, 0, 1)
    return out


def fresnel_in(cos_i, ior):
    sin2t = (1 - cos_i ** 2) / ior ** 2
    cos_t = np.sqrt(np.clip(1 - sin2t, 0, 1))
    rs = ((cos_i - ior * cos_t) / (cos_i + ior * cos_t)) ** 2
    rp = ((cos_t - ior * cos_i) / (cos_t + ior * cos_i)) ** 2
    return (rs + rp) / 2, cos_t


def shade(bodies, P, n0, ior, env, bounces=14, ambient=0.18):
    d = np.array([0, 0, -1.0])
    cos_i = np.clip(n0[:, 2], 1e-6, 1)
    R0, cos_t = fresnel_in(cos_i, ior)
    refl = d[None, :] + 2 * cos_i[:, None] * n0
    col = R0 * env(refl)
    eta = 1 / ior
    V = eta * d[None, :] + (eta * cos_i - cos_t)[:, None] * n0
    V /= np.linalg.norm(V, axis=1, keepdims=True)
    w = 1 - R0
    for _ in range(bounces):
        t, n = leave(bodies, P + V * 1e-7, V)
        t = np.clip(t, 0, 10)
        P = P + V * (t + 1e-7)[:, None]
        ci = np.clip((V * n).sum(1), 1e-6, 1)
        sin2t = ior ** 2 * (1 - ci ** 2)
        tir = sin2t >= 1
        ct = np.sqrt(np.clip(1 - sin2t, 0, 1))
        rs = ((ior * ci - ct) / (ior * ci + ct)) ** 2
        rp = ((ior * ct - ci) / (ior * ct + ci)) ** 2
        R = np.where(tir, 1.0, (rs + rp) / 2)
        Td = ior * V - (ior * ci - ct)[:, None] * n
        Td /= np.maximum(np.linalg.norm(Td, axis=1, keepdims=True), 1e-9)
        col = col + np.where(tir, 0, w * (1 - R) * env(Td))
        w = w * R
        V = V - 2 * ci[:, None] * n
    return col + w * ambient


def diamond_ior(nm):
    """Refractive index of diamond at a wavelength (Sellmeier formula)."""
    l2 = (nm / 1000.0) ** 2
    return math.sqrt(1 + 4.3356 * l2 / (l2 - 0.1060 ** 2) + 0.3306 * l2 / (l2 - 0.1750 ** 2))


def _spectrum(n=9):
    lams = np.linspace(415, 685, n)
    resp = np.stack([np.exp(-((lams - mu) / sd) ** 2 / 2) for mu, sd in ((605, 42), (548, 38), (462, 30))], 1)
    resp /= resp.sum(0, keepdims=True)  # a white light stays white
    return [(float(l), diamond_ior(l), resp[i]) for i, l in enumerate(lams)]


SPECTRUM = _spectrum()


FILL = {'emerald': 0.9, 'princess': 0.85, 'cushion': 0.88, 'asscher': 0.85, 'radiant': 0.89, 'hexagon': 0.92, 'heart': 0.92}


def render(name, size=128, ss=4, debug=False):
    bodies, hw, hh = cut(name)
    fill = FILL.get(name, 0.93)
    ext = max(hw, hh) / fill
    n = size * ss
    lin = ((np.arange(n) + 0.5) / n * 2 - 1) * ext
    X, Y = np.meshgrid(lin, -lin)
    P0 = np.stack([X.ravel(), Y.ravel(), np.full(n * n, 5.0)], 1)
    V0 = np.tile([0, 0, -1.0], (n * n, 1))
    t, nrm = enter(bodies, P0, V0)
    hit = t < BIG / 2
    rgb = np.zeros((n * n, 3))
    idx = np.nonzero(hit)[0]
    Ph = P0[idx] + V0[idx] * t[idx, None]
    Nh = nrm[idx]
    if debug:
        key = np.round(Nh * 50).astype(int) @ np.array([7919, 104729, 1299709])
        rng = (key % 997) / 997.0
        rgb[idx] = np.stack([rng, (rng * 7) % 1, (rng * 13) % 1], 1)
    else:
        chunk = 40000
        # the tent and room light the stone in plain white; only the small lamps
        # are split into colours (fire), as flecks of colour in a real stone are
        base = np.zeros(len(idx))
        for s in range(0, len(idx), chunk):
            sl = slice(s, s + chunk)
            base[sl] = shade(bodies, Ph[sl], Nh[sl], diamond_ior(560), env_base)
        rgb[idx] += base[:, None]
        for lam, ior, wts in SPECTRUM:
            val = np.zeros(len(idx))
            for s in range(0, len(idx), chunk):
                sl = slice(s, s + chunk)
                val[sl] = shade(bodies, Ph[sl], Nh[sl], ior, env_lamps, ambient=0.0)
            rgb[idx] += val[:, None] * wts[None, :]
        rgb = 1 - np.exp(-1.15 * rgb)  # soft highlight roll-off
        rgb = np.clip(rgb, 0, 1) ** (1 / 2.2)
        rgb = rgb * rgb * (3 - 2 * rgb) * 0.75 + rgb * 0.25  # a little more contrast
    rgb = rgb.reshape(size, ss, size, ss, 3)
    a = hit.reshape(size, ss, size, ss).astype(float)
    cover = a.sum((1, 3))
    col = (rgb * a[..., None]).sum((1, 3)) / np.maximum(cover, 1)[..., None]
    alpha = cover / (ss * ss)
    img = np.dstack([np.clip(col, 0, 1), alpha])
    return Image.fromarray((img * 255 + 0.5).astype(np.uint8), 'RGBA')


def sprite(images, path, cols=4, quality=82):
    """The site's grid: every cut in CUTS order, left to right, top to bottom."""
    w, h = images[0].size
    rows = (len(images) + cols - 1) // cols
    sheet = Image.new('RGBA', (cols * w, rows * h), (0, 0, 0, 0))
    for i, im in enumerate(images):
        sheet.paste(im, ((i % cols) * w, (i // cols) * h))
    sheet.save(path, 'WEBP', quality=quality, method=6, alpha_quality=90)


def main():
    args = sys.argv[1:]
    out = args[0]
    size = int(args[args.index('--size') + 1]) if '--size' in args else 128
    ss = int(args[args.index('--ss') + 1]) if '--ss' in args else 4
    only = args[args.index('--only') + 1].split(',') if '--only' in args else CUTS
    debug = '--debug' in args
    os.makedirs(out, exist_ok=True)
    images = []
    for name in only:
        img = render(name, size, ss, debug)
        img.save(os.path.join(out, f'{name}.png'))
        images.append(img)
        print('done', name, flush=True)
    if only == CUTS and not debug:
        sprite(images, os.path.join(out, 'cuts.webp'))
        print('wrote', os.path.join(out, 'cuts.webp'))


if __name__ == '__main__':
    main()
