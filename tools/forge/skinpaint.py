"""Paint for skin: blood close under it, bone and beard shadow, eyes, dirt in the creases."""
import numpy as np
from noise import noise, fbm, ridge, cells, step, mix
from frame import UA, FA, HD, TH, SH, FT, S, W

def near(p, c, r): return np.exp(-(((p - np.asarray(c)) / np.asarray(r)) ** 2).sum(1))
def surface(clay, tone=(.475, .270, .165), beard=1.0, hair=(.018, .012, .009)):
    tone = np.array(tone); hair = np.array(hair)
    def f(p, n):
        q = p.copy()
        for _ in range(3): q = q - n * np.clip(clay.sample(q), -.004, .004)[:, None]
        h = clay.normal(q, .0011); x, y, z = q.T; ax = np.abs(x); q = np.stack([ax, y, z], 1); h = np.where((h * n).sum(1, keepdims=True) < .1, n, h)
        head = step(1.535, 1.56, y - .3 * z)
        # soft shade from the shape itself
        ao = 1 - np.clip(sum((d - clay.sample(p + n * d)) / d * w for d, w in ((.004, .30), (.012, .32), (.030, .26), (.07, .16))), 0, 1) ; ao = np.clip(ao, 0, 1) ** 1.15
        c = np.repeat(tone[None], len(q), 0); c = c * (1 + .10 * fbm(q, 26, 3, 1) + .06 * fbm(q, 140, 2, 2))[:, None]
        # blood near the surface
        red = np.zeros(len(q))
        for a, r, k in (((0, 1.615, -.115), (.014, .014, .02), .55), ((.043, 1.618, -.066), (.020, .016, .02), .40), ((.082, 1.645, .02), (.012, .035, .02), .55), ((.0, 1.548, -.09), (.02, .014, .02), .18), ((.032, 1.655, -.083), (.020, .013, .02), .22)): red += k * near(q, a, r)
        from man import finger, FINGERS, THUMB
        for g in FINGERS:
            for j in finger(g)[:3]: red += .35 * near(q, HD(*(j + np.array([.006, 0, 0]))), (.010, .010, .010))
        red += .30 * near(q, UA(0, -.29, .03), (.03, .03, .03)) + .25 * near(q, TH(0, -.43, -.05), (.04, .04, .03)) + .25 * near(q, FT(0, -.06, .06), (.04, .03, .03)) + .3 * near(q, HD(-.012, -.05, .0), (.012, .05, .04))
        c = mix(c, c * np.array([1.12, .70, .62]), np.clip(red, 0, 1)); c = mix(c, c * np.array([.80, .84, .86]), np.clip(head * step(1.60, 1.575, y) * step(.02, -.03, z), 0, 1) * .35)
        # veins, pores, creases
        arm = (q - S) @ UA.R; av = step(.30, .36, -arm[:, 1]); vein = np.clip(ridge(q + .02 * np.stack([noise(q, 22, 5)] * 3, 1), (34, 20, 34), 1, 7) - .86, 0, .14) / .14 * av
        c = mix(c, c * np.array([.80, .92, 1.02]), vein * .35)
        bump = .00030 * vein + .00006 * fbm(q, 620, 2, 9) + .00010 * head * ridge(q, 300, 2, 11) * .5
        lines = (y > 1.685) & (z < -.05); bump += np.where(lines, -.00016 * np.clip(np.sin((y + .003 * noise(q, 30, 3)) * 760) - .5, 0, 1), 0)
        # body hair
        hd = near(q, (.045, 1.33, -.12), (.07, .09, .06)) * .55 + near(q, (0, 1.10, -.11), (.022, .16, .04)) * .5 + av * step(-.004, .02, arm[:, 0]) * (1 - step(.52, .55, -arm[:, 1])) * .45 + step(.45, .25, y) * step(.09, .14, y) * .45 + step(.85, .5, y) * step(.35, .5, y) * .2
        st = step(.62, .9, ridge(q @ np.array([[1, .3, 0], [0, 1, .2], [.2, 0, 1]]), (420, 120, 420), 1, 13)); c = mix(c, hair * 1.6 + c * .25, np.clip(hd * st, 0, .75))
        c = mix(c, c * np.array([.62, .42, .38]), near(q, (.088, 1.300, -.118), (.013, .013, .03)))
        # face: brows, beard shadow, lips, eyes
        br = np.exp(-((y - (1.6785 + .0042 * np.sin(np.clip((ax - .010) / .045, 0, 1) * 2.6) - .14 * np.maximum(.022 - ax, 0) - .16 * np.maximum(ax - .045, 0))) / (.0054 - .0018 * step(.03, .058, ax))) ** 2) * step(.006, .013, ax) * (1 - step(.052, .062, ax)) * step(-.045, -.055, z)
        c = mix(c, hair, np.clip(br * (1.0 + .5 * noise(q, (900, 260, 900), 21)), 0, .95))
        jaw = step(1.612, 1.594, y + .20 * np.maximum(ax - .03, 0) * 0 - .45 * np.maximum(z + .065, 0)) * step(1.522, 1.54, y - .25 * z) * step(.045, .02, z) * head; lip = near(q, (0, 1.5785, -.096), (.021, .0085, .02)); mus = near(q, (0, 1.594, -.098), (.027, .0075, .03)) * 1.2
        bd = np.clip(jaw * (1 - near(q, (.040, 1.605, -.07), (.018, .016, .03))) + mus, 0, 1) * (1 - np.clip(lip * 1.6, 0, 1)); c = mix(c, hair * 1.4 + c * .10, bd * beard * (.80 + .2 * noise(q, 800, 5)))
        c = mix(c, np.array([.36, .125, .095]), np.clip(lip * 1.5, 0, 1) * .75)
        sc = step(1.703, 1.722, y - .55 * np.maximum(z + .03, 0) * -1 + .10 * np.maximum(-z - .06, 0) * -1) * head; sc = np.maximum(sc, step(.022, .04, z - .4 * (y - 1.62)) * step(1.575, 1.60, y) * head * (1 - step(.074, .078, ax))); c = mix(c, hair * 1.3 + c * .06, sc * .97)
        ex, ey = ax - .032, y - 1.6545; ez = z + .0697; rb = np.sqrt(ex ** 2 + ey ** 2 + ez ** 2); eye = (rb < .01265) & (z < -.0755) & (ax > .0180) & (ax < .0470)
        ri = np.hypot(ex + .0006, ey); iris = np.array([.080, .036, .014]) * (1 + .6 * noise(np.stack([np.arctan2(ey, ex) * 9, ri * 700, 0 * ri], 1), 1, 3))[:, None]
        e = mix(np.repeat(np.array([[.66, .60, .54]]), len(q), 0), iris * 1.5, step(.0062, .0056, ri)); e = mix(e, np.array([.008, .005, .004]), np.maximum(step(.0029, .0024, ri), step(.0050, .0058, ri) * step(.0066, .0060, ri) * .9)); e = mix(e, np.array([.42, .15, .12]), step(.009, .0135, np.abs(ex + .0004)) * .5); e = e * np.clip(1.15 - 70 * np.maximum(ey, 0) , .55, 1)[:, None]
        c = np.where(eye[:, None], e, c); lash = np.exp(-((rb - .0136) / .0011) ** 2) * (z < -.074) * (np.abs(ey) < .0078) * (np.abs(ex) < .0145); c = mix(c, np.array([.010, .007, .006]), np.clip(lash * 1.1, 0, .92) * ~eye)
        c = np.where(((ax < .025) & (np.abs(y - 1.5785) < .0012) & (z < -.08))[:, None], c * .25, c); c = np.where((near(q, (.0068, 1.6035, -.104), (.0032, .004, .006)) > .45)[:, None], c * .22, c)
        nails = np.zeros(len(q))
        for g in FINGERS: j = finger(g); d = j[3] - j[2]; d = d / np.linalg.norm(d); o = np.array([-d[1], d[0], 0]); o = o if o[0] > 0 else -o; nails = np.maximum(nails, near(q, HD(*(j[3] - d * .001 + o * .0065)), (.0060, .0060, .0060)))
        c = mix(c, np.array([.62, .42, .34]), step(.35, .6, nails) * .8)
        c = c * (.55 + .45 * ao)[:, None] ** .7; c = mix(c, c * np.array([.62, .55, .50]), np.clip(fbm(q, 14, 4, 30) * .8 + (1 - ao) * .6 - .15, 0, 1) * .45)
        e_ = .0006; t1 = np.cross(h, np.array([.3, .9, .2])); t1 /= np.linalg.norm(t1, axis=1, keepdims=True); t2 = np.cross(h, t1)
        por = lambda s: .00006 * fbm(s, 620, 2, 9) + .00004 * fbm(s, 260, 2, 8); g1 = (por(q + t1 * e_) - por(q - t1 * e_)) / (2 * e_); g2 = (por(q + t2 * e_) - por(q - t2 * e_)) / (2 * e_); hh = h - t1 * g1[:, None] * 1.2 - t2 * g2[:, None] * 1.2; hh = np.where(eye[:, None], h, hh); hh /= np.linalg.norm(hh, axis=1, keepdims=True)
        return dict(color=np.clip(c, 0, 1), normal=hh, ao=ao)
    return f
