"""Two more repeating stones for the great sights: white marble with grey veins, and rock dressed smooth with a point."""
import numpy as np
from scipy.ndimage import gaussian_filter as G
from tiles import nz, save, st, rgb, lerp, tint
def wmarble(n=1024):
    """Proconnesian: near white, blue-grey bands running through it, in slabs 1.2 m by 0.8 m with tight joints. The tile spans 2.4 m."""
    y, x = np.mgrid[0:n, 0:n] / n; w = nz(n, 3, 1, 5); v = np.sin(2 * np.pi * (3 * y + 1 * x) + 5.5 * w); band = np.clip(v, 0, 1) ** 2.2; thin = 1 - st(0, .10, np.abs(nz(n, 4, 2, 6) + .1 * nz(n, 32, 3, 3))); fine = nz(n, 128, 4, 3)
    row = np.floor(y * 3).astype(int); u = (x * 2 + .5 * (row % 2)) % 1; jx = np.minimum(u, 1 - u) * n / 2; jy = np.minimum((y * 3) % 1, 1 - (y * 3) % 1) * n / 3; j = np.minimum(jx, jy); seam = 1 - st(.6, 2.6, j); r = np.random.default_rng(4).uniform(-1, 1, (3, 2)); k = r[row % 3, np.floor(x * 2 + .5 * (row % 2)).astype(int) % 2]
    stain = np.clip(nz(n, 5, 6, 5), 0, 1); c = lerp(tint((n, n), (.80, .775, .725)), tint((n, n), (.52, .535, .55)), np.clip(.62 * band + .45 * thin, 0, .8)); c = lerp(c, tint((n, n), (.60, .50, .37)), .34 * stain); c = c * (1 + .07 * k + .03 * fine)[..., None]; c = lerp(c, tint((n, n), (.26, .22, .18)), seam * .8)
    save('wmarble', -1.6 * seam + .22 * fine + .5 * nz(n, 9, 8, 4) - .5 * np.clip(nz(n, 40, 9, 3) - .35, 0, 1), 2400 / 3, c)
def hewn(n=1024):
    """A cliff face worked flat: point marks in slanting rows, seams of harder stone, runs of damp. The tile spans 4 m."""
    y, x = np.mgrid[0:n, 0:n] / n; w = nz(n, 6, 1, 4); s = 40 * y + 14 * x + .9 * w; row = np.abs(s % 1 - .5) * 2; cut = nz(n, 64, 2, 3); marks = st(.35, .95, row) * (.6 + .6 * cut); crack = 1 - st(0, .018, np.abs(nz(n, 3, 5, 6))); bed = np.abs(np.sin(np.pi * (3 * y + .8 * nz(n, 3, 7, 4)))) ** 8
    big = nz(n, 4, 8, 6); h = 5 * big - 1.7 * marks + 1.1 * nz(n, 90, 3, 3) - 2.2 * crack - 2.4 * bed; run = np.clip(nz(n, 14, 10, 3) + .5 * nz(n, 4, 12, 3), 0, 1); run = np.repeat(run[n // 2: n // 2 + 1], n, 0) * (.5 + .5 * nz(n, 3, 13, 4))
    c = tint((n, n), (.56, .485, .385)) * (1 + .22 * big + .10 * nz(n, 30, 14, 4) - .10 * marks)[..., None]; c = lerp(c, tint((n, n), (.58, .40, .26)), .5 * np.clip(nz(n, 5, 15, 5) * 1.6, 0, 1)); c = lerp(c, tint((n, n), (.22, .19, .16)), np.clip(.22 * crack + .5 * np.clip(run, 0, 1), 0, .85)); save('hewn', h, 4000 / 2.2, np.clip(c, 0, 1))
if __name__ == '__main__': wmarble(); hewn()
