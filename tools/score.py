"""Puts a piece from tools/score.ts in a hall, balances it and packs it for the game.
   score.py <dir> <piece...>  ->  public/assets/m_<piece>.json  and  <dir>/<piece>.wav, _b.wav to listen to"""
import sys, os, json, base64, subprocess
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt, sosfiltfilt
from scipy.io import wavfile
D = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/assets')
def hall(sr, long, seed=3):
    """Early walls, then a tail whose high notes die first; the two ears never hear the same tail."""
    r = np.random.default_rng(seed); n = int(sr * long * 1.35); t = np.arange(n) / sr; out = np.zeros((n, 2))
    for lo, hi, k in ((60, 250, 1.05), (250, 900, 1.0), (900, 2600, .78), (2600, 6000, .5), (6000, 13000, .28)):
        w = sosfilt(butter(2, [lo, hi], 'band', fs=sr, output='sos'), r.standard_normal((n, 2)), axis=0); out += w * np.exp(-6.91 * t / (long * k))[:, None]
    out *= np.clip((t - .018) / .045, 0, 1)[:, None]; out /= np.sqrt((out ** 2).sum(0))
    for ms, g in ((13, .34), (19, -.28), (27, .25), (34, .2), (45, -.18), (58, .14)):
        for ch in (0, 1): out[int((ms + ch * 2.7) * sr / 1000), ch] += g * (1 if ch == 0 else .92)
    return out
def shelf(x, sr, f, g, high):
    y = sosfilt(butter(1, f, 'high' if high else 'low', fs=sr, output='sos'), x, axis=0); return x + y * (g - 1)
def squeeze(x, sr, th, ratio):
    e = np.sqrt(sosfiltfilt(butter(1, 7, 'low', fs=sr, output='sos'), (x ** 2).mean(1)).clip(1e-9)); g = np.minimum(1, (th / e) ** (1 - 1 / ratio)); return x * g[:, None], g
def lufs(x, sr):
    y = shelf(x, sr, 1600, 1.58, True); y = sosfilt(butter(2, 38, 'high', fs=sr, output='sos'), y, axis=0); n = int(.4 * sr); p = np.array([(y[i:i + n] ** 2).mean(0).sum() for i in range(0, len(y) - n, n // 4)]); L = -.691 + 10 * np.log10(p + 1e-12); L = L[L > -70]; return -.691 + 10 * np.log10(np.mean(10 ** ((L[L > L.mean() - 10] + .691) / 10)))
for name in sys.argv[2:]:
    J = json.load(open(f'{D}/{name}.json')); sr = J['sr']; lay = {}
    raw = {k: {p: np.stack([np.fromfile(f'{D}/{name}_{k}_{p}{c}.f32', np.float32) for c in 'lr'], 1).astype(float) for p in ('', 'w')} for k in (('a', 'al', 'b', 'bl') if J['hot'] else ('a', 'al'))}
    # Whoever has the tune is set above the others, part by part, where the ear is keenest.
    band = lambda x: sosfiltfilt(butter(2, [450, 3500], 'band', fs=sr, output='sos'), x.mean(1)); N = len(raw['a']['']); edge = [int(m * sr) for m in J['marks']] + [N]; say = []
    for lead, rest, aim in (('al', ('a',), 2.5), ('bl', ('a', 'al', 'b'), .5)):
        if lead not in raw: continue
        bl, br = band(raw[lead]['']), band(sum(raw[k][''] for k in rest)); g = np.ones(N)
        for a, b in zip(edge[:-1], edge[1:]):
            pl, pr = (bl[a:b] ** 2).mean(), (br[a:b] ** 2).mean()
            if pl > 1e-12: d = 10 * np.log10(pl / max(pr, 1e-12)); k = np.clip(aim - d, -6, 11) if pr > pl * .02 else 0; g[a:b] = 10 ** (k / 20); say.append('%s%+.0f' % (lead[0], k))
        g = sosfiltfilt(butter(1, 1.2, 'low', fs=sr, output='sos'), g)[:, None]
        for p in ('', 'w'): raw[lead][p] *= g
    print(name, 'lead moved by', ' '.join(say))
    for k in ('a', 'b') if J['hot'] else ('a',):
        d, w = (raw[k][p] + raw[k + 'l'][p] for p in ('', 'w'))
        w = sosfilt(butter(2, 140, 'high', fs=sr, output='sos'), w, axis=0); h = hall(sr, J['long']); wet = np.stack([fftconvolve(w[:, c], h[:, c])[:len(d)] for c in (0, 1)], 1)
        x = d + wet * J['wet'] * 1.35; x = sosfilt(butter(2, 32, 'high', fs=sr, output='sos'), x, axis=0); mud = sosfiltfilt(butter(1, [190, 420], 'band', fs=sr, output='sos'), x, axis=0); x = x - mud * .22; x = shelf(x, sr, 5200, 1.55, True); x = shelf(x, sr, 90, 1.12, False)
        m = x.mean(1, keepdims=True); s = x - m; s = shelf(s, sr, 220, .5, False); x = m + s * 1.25; lay[k] = x
    n = int((J['to'] + 3.0) * sr); tot = sum(lay.values())[:n]; _, g = squeeze(tot, sr, .11 * np.sqrt((tot ** 2).mean()) / .11, 1.9); g = g[:, None]
    mix = tot * g; gain = 10 ** ((-15.5 - lufs(mix, sr)) / 20)
    for k in lay: lay[k] = np.tanh(lay[k][:n] * g * gain * 1.05) / 1.05
    f = int(.02 * sr); pk = 0
    for k in lay: lay[k][:f] *= np.linspace(0, 1, f)[:, None]; pk = max(pk, abs(lay[k]).max())
    both = sum(lay.values()); q = min(1, .97 / pk); pack = {'from': J['from'], 'to': J['to']}
    for k in lay:
        p = f'{D}/{name}_{k}.wav'; wavfile.write(p, sr, (np.clip(lay[k] * q, -1, 1) * 32767).astype(np.int16)); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', p, '-c:a', 'libmp3lame', '-b:a', '96k' if k == 'a' else '80k', '-joint_stereo', '1', p[:-3] + 'mp3'], check=True); pack[k] = base64.b64encode(open(p[:-3] + 'mp3', 'rb').read()).decode()
    wavfile.write(f'{D}/{name}.wav', sr, (np.clip(both * q / max(1, abs(both).max()), -1, 1) * 32767).astype(np.int16)); json.dump(pack, open(f'{OUT}/m_{name}.json', 'w')); print(name, '%.0f s, %.1f MB, all %.1f LUFS, first layer %.1f' % (J['to'], os.path.getsize(f'{OUT}/m_{name}.json') / 1e6, lufs(both, sr), lufs(lay['a'], sr)), flush=True)
    for q in os.listdir(D):
        if q.startswith(name + '_') and q.endswith('.f32'): os.remove(f'{D}/{q}')
