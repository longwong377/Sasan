# Copies the working tree to the frozen server, touching only what changed: wiping public/ makes vite lose its files.
S=/tmp/claude-0/s/507616518355/scratchpad; cd /home/user/Sasan; for d in src public tools test docs; do $S/venv/bin/python - $d $S/frozen/$d <<'PY'
import sys,os,shutil,filecmp
a,b=sys.argv[1:]; seen=set()
for r,_,fs in os.walk(a):
    q=os.path.join(b,os.path.relpath(r,a)); os.makedirs(q,exist_ok=True)
    for f in fs:
        x,y=os.path.join(r,f),os.path.normpath(os.path.join(q,f)); seen.add(y)
        if not os.path.exists(y) or not filecmp.cmp(x,y,False): shutil.copyfile(x,y)
for r,_,fs in os.walk(b):
    for f in fs:
        y=os.path.normpath(os.path.join(r,f))
        if y not in seen and '__pycache__' not in y: os.remove(y)
PY
done; cp index.html look.html package.json tsconfig.json vite.config.ts README.md $S/frozen/
