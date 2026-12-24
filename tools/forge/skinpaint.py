"""Paint for skin: blood close under it, bone and beard shadow, eyes, dirt in the creases."""
import numpy as np
from noise import noise, fbm, ridge, cells, step, mix
from frame import UA, FA, HD, TH, SH, FT, S, W

def near(p, c, r): return np.exp(-(((p - np.asarray(c)) / np.asarray(r)) ** 2).sum(1))
def surface(clay, tone=(.405, .232, .142), beard=1.0, hair=(.018, .012, .009)):
    tone = np.array(tone); hair = np.array(hair)
    def f(p, n):
        q = p.copy()
        for _ in range(3): q = q - n * np.clip(clay.sample(q), -.004, .004)[:, None]
        h = clay.normal(q, .0011); x, y, z = q.T; ax = np.abs(x); q = np.stack([ax, y, z], 1); h = np.where((h * n).sum(1, keepdims=True) < .1, n, h)
        head = step(1.535, 1.56, y - .3 * z)
        # soft shade from the shape itself
        ao = 1 - np.clip(sum((d - clay.sample(p + n * d)) / d * w for d, w in ((.004, .30), (.012, .32), (.030, .26), (.07, .16))), 0, 1) ; ao = np.clip(ao, 0, 1) ** 1.15
        c = np.repeat(tone[None], len(q), 0); c = c * (1 + .15 * fbm(q, 26, 3, 1) + .11 * fbm(q, 140, 3, 2))[:, None]
        # blood near the surface
        red = np.zeros(len(q))
        for a, r, k in (((0, 1.615, -.115), (.014, .014, .02), .25), ((.043, 1.618, -.066), (.020, .016, .02), .40), ((.082, 1.645, .02), (.012, .035, .02), .55), ((.0, 1.548, -.09), (.02, .014, .02), .18), ((.032, 1.655, -.083), (.020, .013, .02), .22)): red += k * near(q, a, r)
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
        # lines that a hard life leaves: brow, between the brows, outer corner of the eye, under it, beside the mouth
        wr = step(1.690, 1.698, y) * step(1.728, 1.716, y) * (z < -.03) * np.clip(np.sin((y + .0022 * noise(q, 38, 3) + .10 * ax * ax * 8) * 700) - .72, 0, 1) / .28 * .00042
        wr += np.exp(-((ax - .0062 - .10 * (y - 1.672)) / .0011) ** 2) * step(1.663, 1.669, y) * step(1.690, 1.680, y) * (z < -.07) * .00034
        cx, cy = ax - .0500, y - 1.6540; wr += (cx > -.002) * (cx < .016) * step(.017, .006, cx) * np.clip(np.cos((cy / np.maximum(cx + .012, .004)) * 13) - .80, 0, 1) / .20 * (np.abs(cy) < .012) * (z > -.085) * .00026
        by = y - 1.6410 + .9 * (ax - .032) ** 2 / .032 * -1; wr += np.exp(-((by + .0010 * noise(q, 60, 8)) / .0007) ** 2) * step(.017, .022, ax) * step(.047, .040, ax) * (z < -.06) * .00022; bump -= wr; c = mix(c, c * .72, np.clip(wr / .0003, 0, 1) * .45)
        # body hair
        hd = near(q, (.045, 1.33, -.12), (.07, .09, .06)) * .55 + near(q, (0, 1.10, -.11), (.022, .16, .04)) * .5 + av * step(-.004, .02, arm[:, 0]) * (1 - step(.52, .55, -arm[:, 1])) * .45 + step(.45, .25, y) * step(.09, .14, y) * .45 + step(.85, .5, y) * step(.35, .5, y) * .2
        st = step(.62, .9, ridge(q @ np.array([[1, .3, 0], [0, 1, .2], [.2, 0, 1]]), (420, 120, 420), 1, 13)); c = mix(c, hair * 1.6 + c * .25, np.clip(hd * st, 0, .75))
        c = mix(c, c * np.array([.62, .42, .38]), near(q, (.088, 1.300, -.118), (.013, .013, .03)))
        # face: where hair grows is kept apart (brows and lashes, beard, scalp), so that every man can have his own
        import face as Fa
        wob = lambda f, k, sd: noise(q, f, sd) * k; sx = ax + wob(260, .0010, 41); ln = 1.6772 + .0052 * np.sin(np.clip((sx - .009) / .046, 0, 1) * 2.5) - .10 * np.maximum(sx - .044, 0) - .0010
        th = .0064 - .0026 * step(.026, .058, sx); fil = .95 + .40 * step(-.35, .45, noise(np.stack([ax * .55 + y * .9, y * .5 - ax * .35, z], 1), (1500, 420, 420), 21))
        br = np.exp(-(np.abs(y - ln) / th) ** 2.4) * step(.0075, .0145, sx) * (1 - step(.051, .060, sx)) * step(-.040, -.055, z) * fil
        u, w = Fa.lids(ax); hy = y - Fa.EYE[1]; rb = np.linalg.norm(q - Fa.EYE, axis=1); onlid = (rb < .0168) & (ax > .0172) & (ax < .0478) & (z < -.060)
        edge = np.minimum(np.abs(hy - u) * np.where(hy > (u + w) / 2, 1, 9), 1); lash = np.exp(-((hy - u - .0004) / .0011) ** 2) * onlid + .55 * np.exp(-((hy - w + .0004) / .0008) ** 2) * onlid
        fr = step(1.610, 1.588, y - .45 * np.maximum(ax - .030, 0) + .06 * np.maximum(-z - .06, 0) - .35 * np.maximum(z + .045, 0)); jaw = fr * step(1.505, 1.532, y - .25 * z) * step(.012, -.004, z) * head
        m, _ = Fa.lips(ax); lipu = np.interp(ax, [0, .004, .010, .018, .0262], [.0068, .0082, .0070, .0042, .0]) ; lipl = np.interp(ax, [0, .010, .018, .0262], [.0102, .0094, .0062, .0]); dy = y - m; onlip = (ax < .0275) * step(.0012, -.0010, np.where(dy > 0, dy - lipu, -dy - lipl)) * (z < -.066)
        bare = near(q, (.0430, 1.6060, -.062), (.0190, .0140, .03)); soul = near(q, (0, 1.5640, -.095), (.0060, .0060, .02)); side = near(q, (.0165, 1.5630, -.090), (.0085, .0060, .02))
        bd = np.clip(jaw * (1 - .85 * bare) * (1 - .55 * side) + 1.1 * near(q, (.0100, 1.5955, -.099), (.0170, .0062, .02)) + .1 * near(q, (.0265, 1.5860, -.085), (.006, .012, .02)), 0, 1) * (1 - np.clip(onlip * 1.3, 0, 1)) * np.where(ax < .024, step(1.6030, 1.5995, y), 1) * np.where((z < -.1035) & (y > 1.597), 0, 1)
        sang = np.arctan2(ax, -(z - .005)); sst = lambda a0, b0: step(a0, b0, sang); line = 1.722 - .030 * sst(.55, 1.05) - .085 * sst(1.05, 1.45) - .045 * sst(1.5, 2.1)
        sc = step(-.006, .010, y - line + wob(120, .005, 7)) * head * (1 - near(q, (.082, 1.646, .015), (.012, .036, .024)))
        dots = .55 + .45 * step(-.2, .5, noise(q, 1300, 5)); hairs = np.stack([np.clip(br + lash * 1.05, 0, 1), np.clip(bd * dots, 0, 1), np.clip(sc * (.75 + .25 * dots), 0, 1)], 1)
        # colour of the face itself: thin skin round the eyes, blood in nose, cheeks and ears, a sallow brow, dry lips
        c = mix(c, c * np.array([.80, .66, .66]), np.clip(near(q, (.031, 1.6470, -.080), (.019, .0070, .02)) * .8 + near(q, (.0195, 1.6590, -.085), (.0070, .010, .02)) * .7 + near(q, (.032, 1.6640, -.083), (.018, .0050, .02)) * .5, 0, 1))
        c = mix(c, c * np.array([1.10, .74, .66]), np.clip(near(q, (.0, 1.6180, -.112), (.016, .012, .02)) * .35 + near(q, (.041, 1.6200, -.066), (.020, .014, .025)) * .55 + near(q, (.083, 1.6500, .018), (.012, .036, .025)) * .7, 0, 1)); c = mix(c, c * np.array([1.03, 1.0, .90]), step(1.685, 1.70, y) * head * .5); sun = head * step(1.600, 1.625, y - .2 * z) * np.clip(-h[:, 2] * .6 + h[:, 1] * .7 + .25, 0, 1); c = mix(c, c * np.array([.80, .70, .62]), sun * (.55 + .35 * fbm(q, 40, 3, 55)))
        lp = np.array([.270, .125, .095]) * (1 + .22 * noise(q, (900, 160, 300), 12))[:, None]; c = mix(c, lp, np.clip(onlip, 0, 1) * .70); c = mix(c, c * .45, np.clip(np.exp(-(np.abs(dy) / .0011) ** 2) * (ax < .028) * (z < -.075), 0, 1) * .7)
        wet_ = (np.exp(-((hy - w - .0006) / .0010) ** 2)) * onlid; c = mix(c, np.array([.46, .22, .18]), np.clip(wet_, 0, 1) * .6)
        c = np.where((near(q, (.0068, 1.6050, -.1015), (.0034, .0052, .0056)) > .40)[:, None], c * .20, c)
        # moles and sun marks
        sp = cells(q, 62, 3); c = mix(c, c * np.array([.62, .50, .44]), np.where(sp[2] > .90, step(.075, .045, sp[0]), 0) * .7); c = mix(c, c * np.array([.86, .78, .72]), np.clip(fbm(q, 85, 3, 77) * 1.6 - .25, 0, 1) * .5)
        # insides: eye pocket and mouth
        pocket = (rb < Fa.BALL + .0011) & (np.abs(hy - (u + w) / 2) > (u - w) / 2 - .0002); inm = (np.sqrt((ax / .0236) ** 2 + ((y - 1.5790) / .0140) ** 2 + ((z + .0660) / .0205) ** 2) < 1.0); c = np.where(pocket[:, None], np.array([.16, .05, .04]), c); c = np.where(inm[:, None], np.array([.13, .028, .024]), c); hairs = hairs * (~(pocket | inm))[:, None]; eye = pocket | inm
        nails = np.zeros(len(q))
        for g in FINGERS: j = finger(g); d = j[3] - j[2]; d = d / np.linalg.norm(d); o = np.array([-d[1], d[0], 0]); o = o if o[0] > 0 else -o; nails = np.maximum(nails, near(q, HD(*(j[3] - d * .001 + o * .0065)), (.0060, .0060, .0060)))
        c = mix(c, np.array([.62, .42, .34]), step(.35, .6, nails) * .8)
        c = c * (.55 + .45 * ao)[:, None] ** .7; c = mix(c, c * np.array([.62, .55, .50]), np.clip(fbm(q, 14, 4, 30) * .8 + (1 - ao) * .6 - .15, 0, 1) * .45)
        e_ = .0006; t1 = np.cross(h, np.array([.3, .9, .2])); t1 /= np.linalg.norm(t1, axis=1, keepdims=True); t2 = np.cross(h, t1)
        por = lambda s: .00006 * fbm(s, 620, 2, 9) + .00004 * fbm(s, 260, 2, 8); g1 = (por(q + t1 * e_) - por(q - t1 * e_)) / (2 * e_); g2 = (por(q + t2 * e_) - por(q - t2 * e_)) / (2 * e_); hh = h - t1 * g1[:, None] * 1.2 - t2 * g2[:, None] * 1.2; hh = np.where(eye[:, None], n, hh); hh /= np.linalg.norm(hh, axis=1, keepdims=True)
        return dict(color=np.clip(c, 0, 1), normal=hh, ao=np.where(eye, .35, ao), mask=hairs)
    return f
