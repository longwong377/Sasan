import json,os,hashlib
R='/home/user/Sasan/dist'; live={f['path']:f for f in json.load(open('/tmp/claude-0/s/507616518355/scratchpad/live.json'))}; now={}
for d,_,fs in os.walk(R):
    for f in fs: p=os.path.join(d,f); now[os.path.relpath(p,R)]=(os.path.getsize(p),hashlib.sha256(open(p,'rb').read()).hexdigest())
ch=[p for p in now if p not in live or live[p].get('sha256')!=now[p][1]]; gone=[p for p in live if p not in now]
print(len(now),'files',sum(v[0] for v in now.values())/2**20,'MiB; changed',len(ch),sum(now[p][0] for p in ch)/2**20,'MiB'); print('new',[p for p in ch if p not in live]); print('changed',[(p,round(now[p][0]/2**20,1)) for p in ch if p in live]); print('gone',gone); print('largest',max((v[0]/2**20,p) for p,v in now.items()))
json.dump({'ch':ch,'gone':gone},open('/tmp/claude-0/s/507616518355/scratchpad/cmp.json','w'))
