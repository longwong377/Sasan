"""Puts freshly grown leaves into finished places without baking their light again. Usage: leaves.py place ..."""
import base64, gzip, json, sys
import numpy as np
import build as B, mesh as M, places, lands
for id in sys.argv[1:]:
    p = f'{M.OUT}/p_{id}.json'; d = json.load(open(p)); raw = gzip.decompress(base64.b64decode(d['data'])); b = getattr(places if hasattr(places, id) else lands, id)()
    if not getattr(b, 'cards', None): print(id, 'has no leaves'); continue
    pk = M.Pack(); old = d['meta'].get('leaf'); cut = min(v[1] for v in old.values() if isinstance(v, list) and len(v) == 3 and isinstance(v[0], str) and isinstance(v[1], int)) if old else len(raw); pk.data = [raw[:cut]]; pk.at = cut
    c = [np.concatenate([(x[k] if k < 3 or x[k].ndim == 2 else np.repeat(x[k][:, None], 3, 1)) for x in b.cards]) for k in range(4)]; q = M.Mesh.__new__(M.Mesh); q.v, q.n, q.uv = c[0], B.unit(c[1]), c[2]; q.f = np.arange(len(q.v)).reshape(-1, 3); q.t = np.tile(B.A(1, 0, 0), (len(q.v), 1)); q.w = np.ones(len(q.v)); pk.meta = d['meta']
    pk.meta['leaf'] = pk.mesh(q, col=pk.array(np.round(np.clip(c[3], 0, 1) * 255).astype('u1'))); print(id, len(q.f), 'triangles', pk.save('p_' + id) // 1024, 'KB', 'cut', cut, len(raw))
