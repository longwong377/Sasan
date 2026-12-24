import json,sys
from PIL import Image,ImageDraw
d=json.load(open(sys.argv[1])); out=sys.argv[2]; per=int(sys.argv[3]) if len(sys.argv)>3 else 12; views=(sys.argv[4] if len(sys.argv)>4 else 'side').split(',')
C=[(150,120,90),(200,70,60),(70,110,200),(230,190,150),(60,40,30),(40,40,40)]; W,H,K=150,170,75
rows=[]
for k,fr in d.items():
    for v in views:
        for r in range(0,len(fr),per): rows.append((k+' '+v,fr[r:r+per],v))
im=Image.new('RGB',(W*per,H*len(rows)),(236,232,222)); dr=ImageDraw.Draw(im)
for y,(k,fr,v) in enumerate(rows):
    for x,L in enumerate(fr):
        ox,oy=x*W+W//2,y*H+H-18; dr.line([x*W,oy,x*W+W,oy],fill=(170,160,140)); dr.rectangle([x*W,y*H,x*W+W,y*H+H],outline=(210,200,190))
        cx=L[10][0] if False else 0
        A=[(l[0],l[1],l[2],l[3],l[4],l[5],l[6],l[7]) for l in L]
        # depth sort: side view looks along x, front view along z
        A.sort(key=lambda l:(l[2]+l[5]) if v=='side' else (l[0]+l[3]))
        for z0,y0,x0,z1,y1,x1,w,c in A:
            a,b=(z0,z1) if v=='side' else (-x0,-x1)
            a*=K;b*=K; p=(ox+a,oy-y0*K); q=(ox+b,oy-y1*K); rr=w*K; dr.line([p,q],fill=C[int(c)],width=max(2,int(2*rr)));
            for e in (p,q): dr.ellipse([e[0]-rr,e[1]-rr,e[0]+rr,e[1]+rr],fill=C[int(c)])
    dr.text((4,y*H+3),k,fill=(0,0,0))
im.save(out,quality=88)
