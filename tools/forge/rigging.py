"""How the surface follows the skeleton. The bone order here is the order the game uses."""
import numpy as np
from frame import UA, FA, HD, TH, SH, FT, S, H, K, A, E_, W
from noise import step
import man, face

PARTS = ['pelvis', 'chest', 'head', 'upperArmR', 'foreArmR', 'upperArmL', 'foreArmL', 'thighR', 'shinR', 'footR', 'thighL', 'shinL', 'footL']
FN = [(f, i) for f in ('index', 'middle', 'ring', 'little') for i in range(3)] + [('thumb', 0), ('thumb', 1)]
BONES = PARTS + ['waist', 'neck'] + [b + s for b in ('shoulder', 'elbow', 'twist', 'hand', 'hip', 'knee') for s in 'RL'] + [f'{f}{i}{s}' for s in 'RL' for f, i in FN] + [f'skirt{i}' for i in range(16)] + list(face.BONES) + [b + s for b in face.PAIRS for s in 'RL']   # eight flaps, each of two pieces: 0-7 from the hips, 8-15 from the knuckle down
ID = {b: i for i, b in enumerate(BONES)}
def _flip(b): return ID[b[:-1] + ('L' if b[-1] == 'R' else 'R')] if b[-1] in 'RL' else ID[b]
MIRROR = np.array([_flip(b) for b in BONES]); 
for i in range(8): MIRROR[ID[f'skirt{i}']] = ID[f'skirt{(8 - i) % 8}']; MIRROR[ID[f'skirt{i + 8}']] = ID[f'skirt{(8 - i) % 8 + 8}']

def finger_joints():
    """Joint positions of every finger bone on the right hand, in the modelling pose: name -> (root, next)."""
    o = {}
    for f in man.FINGERS:
        j = [HD(*p) for p in man.finger(f)]
        for i in range(3): o[f'{f}{i}R'] = (j[i], j[i + 1])
    t = [HD(*p) for p in man.THUMB]; o['thumb0R'] = (t[1], t[2]); o['thumb1R'] = (t[2], t[3]); return o
_FJ = finger_joints()

def _seg(p, a, b):
    d = b - a; t = np.clip(((p - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(p - a - t[:, None] * d, axis=1)
def _three(Wt, w, u, a, mid, b):
    """Share weight w between bone a, the halfway bone, and bone b, as u runs 0..1."""
    Wt[:, ID[a]] += w * np.clip(1 - 2 * u, 0, 1); Wt[:, ID[mid]] += w * (1 - np.abs(2 * u - 1)); Wt[:, ID[b]] += w * np.clip(2 * u - 1, 0, 1)

def right_side(p):
    """Weights for points with x >= 0."""
    n = len(p); W_ = np.zeros((n, len(BONES))); x, y, z = p.T
    l = (p - S) @ UA.R; ay = -l[:, 1]; rho = np.hypot(l[:, 0], l[:, 2])
    arm = step(-.055, .070, (x - .150) * .97 - (y - 1.335) * .243) * (1 - step(.095, .135, rho) * step(.03, .09, ay))
    leg = step(.985, .815, y - .10 * (x - .1)) * 1.0
    lt = -((p - H) @ TH.R)[:, 1]
    # trunk
    up = step(.985, 1.175, y); nk = step(1.430, 1.560, y - .35 * z) * (1 - step(.070, .115, x) * (1 - step(1.505, 1.545, y)))
    trunk = (1 - arm) * (1 - step(-.07, .10, lt))
    _three(W_, trunk * (1 - nk), up, 'pelvis', 'waist', 'chest'); _three(W_, trunk * nk, nk, 'chest', 'neck', 'head')
    # face: skin on its small bones takes its share from the skull
    hs = W_[:, ID['head']].copy(); top = np.nonzero((hs > 0) & (y > 1.49))[0]
    if len(top):
        for k, v in face.carried(p[top]).items(): v = v * hs[top]; W_[top, ID[k]] += v; W_[top, ID['head']] -= v
    # legs: halfway bone at the hip, a soft split between left and right at the middle
    u = step(-.07, .10, lt); lw = (1 - arm) * u; right = step(-.022, .022, x)
    for s, share in (('R', right), ('L', 1 - right)):
        w = lw * share; W_[:, ID['hip' + s]] += w * (1 - step(.45, 1, u)); w = w * step(.45, 1, u); kn = step(.43 - .055, .43 + .055, lt); ft = step(.118, .070, y)
        _three(W_, w * (1 - ft), kn, 'thigh' + s, 'knee' + s, 'shin' + s); W_[:, ID['foot' + s]] += w * ft
    # arm
    el = step(.29 - .055, .29 + .050, ay); tw = step(.36, .49, ay); hd = step(.520, .552, ay)
    a0 = arm * (1 - el * step(.33, .345, ay)); 
    _three(W_, arm * (1 - step(.5, 1, arm)), np.minimum(arm, .5), 'chest', 'shoulderR', 'upperArmR')
    aw = arm * step(.5, 1, arm); W_[:, ID['shoulderR']] += aw * np.clip(2 - 2 * arm, 0, 1); aw = aw * (1 - np.clip(2 - 2 * arm, 0, 1))
    fore = step(.34, .36, ay); _three(W_, aw * (1 - tw), el, 'upperArmR', 'elbowR', 'foreArmR'); W_[:, ID['twistR']] += aw * tw * (1 - hd)
    # hand: nearest finger bone, eased around each joint
    hn = aw * tw * hd; near = np.nonzero(hn > 0)[0]
    if len(near):
        q = p[near]; D = np.stack([_seg(q, *_FJ[f'{f}{i}R']) for f, i in FN], 1); hl = (q - W) @ HD.R; palm = _seg(q, HD(.004, .02, 0), HD(.010, -.062, 0)) - .026
        palm = np.minimum(palm, np.min([_seg(q, HD(.008, -.03, man.FINGERS[f][0] * .7), _FJ[f'{f}0R'][0]) for f in man.FINGERS], 0) - .004); palm = np.minimum(palm, _seg(q, HD(*man.THUMB[0]), HD(*man.THUMB[1])) - .008)
        all_ = np.concatenate([np.maximum(palm, 0)[:, None], np.maximum(D - .003, 0)], 1); w = 1 / (all_ + .0012) ** 3.0
        # a finger may only blend with its own neighbours
        best = D.argmin(1); own = np.array([FN[i][0] for i in range(len(FN))]); keep = own[best][:, None] == own[None, :]; w[:, 1:] *= keep; w /= w.sum(1, keepdims=True)
        W_[near, ID['handR']] += hn[near] * w[:, 0]
        for k, (f, i) in enumerate(FN): W_[near, ID[f'{f}{i}R']] += hn[near] * w[:, k + 1]
    return W_

def dense(p):
    p = np.asarray(p, float); s = p[:, 0] < 0; q = p.copy(); q[s, 0] *= -1; W_ = right_side(q); o = W_.copy(); o[s] = W_[s][:, MIRROR] ; return o / np.maximum(o.sum(1, keepdims=True), 1e-9)

def skirt(p, top=.985, bottom=.80, stiff=0.0):
    """Weights for hanging cloth: follows the hips at the top and swings on eight bones below."""
    W_ = dense(np.stack([p[:, 0], np.maximum(p[:, 1], .985), p[:, 2]], 1)); h = step(top, bottom, p[:, 1]) * (1 - stiff); W_ *= (1 - h)[:, None]
    a = (np.arctan2(p[:, 0], -p[:, 2] + .01) / (np.pi / 4)) % 8; i = np.floor(a).astype(int) % 8; f = a - np.floor(a); f = f * f * (3 - 2 * f); r = np.arange(len(p)); b = ID['skirt0']
    k = step(KNUCKLE + .11, KNUCKLE - .11, p[:, 1])
    for q, g in ((i, 1 - f), ((i + 1) % 8, f)): W_[r, b + q] += h * g * (1 - k); W_[r, b + 8 + q] += h * g * k
    return W_
KNUCKLE = .70
def shroud(p):
    """Weights for a cloth over the head: it goes with the skull, never with the face."""
    W_ = dense(p); a = ID['skirt15'] + 1; W_[:, ID['head']] += W_[:, a:].sum(1); W_[:, a:] = 0; return W_
def loose(p, top, bottom):
    """Weights for a wide sleeve: cloth that stands off the arm still goes with the arm, and bends over a longer stretch at the elbow."""
    s = np.where(p[:, 0] < 0, -1., 1.); q = p.copy(); q[:, 0] *= s; l = (q - S) @ UA.R; ay = -l[:, 1]; rho = np.hypot(l[:, 0], l[:, 2]); k = step(.205, .255, q[:, 0]) * step(.02, .08, ay) * step(.135, .110, rho)
    m = l.copy(); c = np.minimum(1, .055 / np.maximum(rho, 1e-6)); m[:, 0] *= c; m[:, 2] *= c; m[:, 1] = -(ay - .35 * (ay - .29) * np.exp(-((ay - .29) / .085) ** 2)); r = m @ UA.R.T + S; q = q * (1 - k)[:, None] + r * k[:, None]; q[:, 0] *= s; return skirt(q, top, bottom)

def top4(W_):
    i = np.argsort(-W_, 1)[:, :4]; w = np.take_along_axis(W_, i, 1); w /= w.sum(1, keepdims=True); q = np.floor(w * 255 + .5).astype(int); q[:, 0] += 255 - q.sum(1); i[q == 0] = 0; return i.astype(np.uint8), q.astype(np.uint8)

def bind():
    """Resting place of every bone in the modelling pose: position and rotation matrix (columns)."""
    from frame import parts, D; P = parts(); o = {}
    for k, (c, R) in P.items(): o[k] = (c, R)
    F = np.diag([-1., 1, 1]); I = np.eye(3)
    o['waist'] = (np.array([0, D['spineY'], 0]), I); o['neck'] = (np.array([0, D['neckY'], 0]), I)
    mid = lambda a, b: _half(a, b)
    for s in 'RL':
        m = (lambda v: v) if s == 'R' else (lambda v: v * [-1, 1, 1]); M = (lambda R: R) if s == 'R' else (lambda R: F @ R @ F)
        o['shoulder' + s] = (m(S), M(_half(I, UA.R))); o['elbow' + s] = (m(E_), M(UA.R)); o['twist' + s] = (m(FA(0, -.16, 0)), M(FA.R)); o['hand' + s] = (m(W), M(HD.R)); o['hip' + s] = (m(H), M(_half(I, TH.R))); o['knee' + s] = (m(K), M(TH.R))
        for k, (a, b) in _FJ.items(): o[k[:-1] + s] = (m(a), M(HD.R))
    for i in range(8): t = i * np.pi / 4; o[f'skirt{i}'] = (np.array([np.sin(t) * .15, .97, -np.cos(t) * .12 + .01]), I); o[f'skirt{i + 8}'] = (np.array([np.sin(t) * .205, KNUCKLE, -np.cos(t) * .175 + .01]), I)
    for k, c in face.BONES.items(): o[k] = (np.array(c, float), I)
    for k, c in face.PAIRS.items(): o[k + 'R'] = (np.array(c, float), I); o[k + 'L'] = (np.array(c, float) * [-1, 1, 1], I)
    return [o[b] for b in BONES]
def _half(A_, B_):
    from scipy.spatial.transform import Rotation as Ro, Slerp
    return Slerp([0, 1], Ro.from_matrix([A_, B_]))(.5).as_matrix()
