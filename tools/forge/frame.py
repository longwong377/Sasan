"""Where every part sits: the shared skeleton. Must match DIM in src/sim/rig.ts.

`rest` is the pose the physics starts in (arms down). `bind` is the pose the body is modelled in
(arms and legs a little apart). Each part has its own axes: +Y toward the torso, facing -Z, right = +X.
"""
import numpy as np
from sdf import rot

D = dict(pelvisY=.95, spineY=1.08, chestY=1.27, neckY=1.48, headY=1.63, shoulderX=.2, shoulderY=1.43, upperArm=.29, foreArm=.31, hipX=.1, hipY=.92, thigh=.43, shin=.41, ankleY=.08)
ARM, LEG = 40.0, 7.0   # degrees the limbs are raised sideways while modelling
WRIST = .245           # elbow to wrist

class Frame:
    """A part's place while modelling. Calling it takes a point from the joint-relative space to the world."""
    def __init__(s, joint, R, centre): s.joint, s.R, s.centre = np.array(joint, float), R, np.array(centre, float)
    def __call__(s, x, y, z): return s.joint + s.R @ np.array([x, y, z], float)
    def dir(s, x, y, z): return s.R @ np.array([x, y, z], float)

_ra, _rl = rot(z=ARM), rot(z=LEG)
S = np.array([D['shoulderX'], D['shoulderY'], 0]); H = np.array([D['hipX'], D['hipY'], 0])
E_ = S + _ra @ [0, -D['upperArm'], 0]; K = H + _rl @ [0, -D['thigh'], 0]; A = K + _rl @ [0, -D['shin'], 0]; W = E_ + _ra @ [0, -WRIST, 0]
UA = Frame(S, _ra, S + _ra @ [0, -D['upperArm'] / 2, 0])
FA = Frame(E_, _ra, E_ + _ra @ [0, -D['foreArm'] / 2, 0])
HD = Frame(W, _ra, W)
TH = Frame(H, _rl, H + _rl @ [0, -D['thigh'] / 2, 0])
SH = Frame(K, _rl, K + _rl @ [0, -D['shin'] / 2, 0])
FT = Frame(A, np.eye(3), A + [0, .04 - D['ankleY'], -.06])

def parts():
    """name -> (origin of the part's own space, rotation) in the modelling pose, both sides."""
    o = {'pelvis': (np.array([0, D['pelvisY'], 0]), np.eye(3)), 'chest': (np.array([0, D['chestY'], 0]), np.eye(3)), 'head': (np.array([0, D['headY'], 0]), np.eye(3))}
    F = np.diag([-1., 1, 1])
    for n, f in (('upperArm', UA), ('foreArm', FA), ('thigh', TH), ('shin', SH), ('foot', FT)):
        o[n + 'R'] = (f.centre, f.R); o[n + 'L'] = (f.centre * [-1, 1, 1], F @ f.R @ F)
    return o
