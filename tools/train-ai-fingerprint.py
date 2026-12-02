import math, random, sys
W,H=32,44; N=3  # grid cells per unit
LAM=float(sys.argv[1]) if len(sys.argv)>1 else 1.9
CURVE=[]
for i in range(61):
    t=i/60; P0,P1,P2=(17.2,12.5),(17.6,27.5),(-6.0,31.0)
    CURVE.append(((1-t)**2*P0[0]+2*(1-t)*t*P1[0]+t*t*P2[0],(1-t)**2*P0[1]+2*(1-t)*t*P1[1]+t*t*P2[1]))
def dseg(x,y,a,b):
    ax,ay=a;bx,by=b;vx,vy=bx-ax,by-ay;t=max(0,min(1,((x-ax)*vx+(y-ay)*vy)/(vx*vx+vy*vy)))
    return math.hypot(x-ax-vx*t,y-ay-vy*t)
def f(x,y):
    # an ULNAR LOOP, the commonest print: ridges hairpin round the core, run down and sweep out the left side at the bottom;
    # under them the ridges lie flatter. Level lines of the distance to a curved "core line" (core -> down -> out to the left).
    x2=x+0.4*math.sin(y/4.0+0.6)+0.25*math.sin(y/1.7+x/3.1); y2=y+0.3*math.sin(x/4.6)+0.2*math.sin(x/2.2-y/3.4)
    d0=min(dseg(x2,y2,CURVE[i],CURVE[i+1]) for i in range(60))
    return d0*(1+0.05*math.sin(d0/2.6))
CREASES=[((1,29.5),(31,25.5)),((4,35.5),(27,33.0)),((7,9),(20,27))]
def near_crease(p):
    for a,b in CREASES:
        if dseg(p[0],p[1],a,b)<0.42: return True
    return False
def inside(x,y): return ((x-16)/14.6)**2+((y-21.5)/20.4)**2<1
gx=W*N+1; gy=H*N+1
V=[[f(i/N,j/N) for i in range(gx)] for j in range(gy)]
segs=[]
for k in range(1,40):
    L=k*LAM
    if L<1.0: continue
    for j in range(gy-1):
        for i in range(gx-1):
            a,b,c,d=V[j][i],V[j][i+1],V[j+1][i+1],V[j+1][i]
            pts=[]
            def e(p,q,v1,v2):
                t=(L-v1)/(v2-v1); return (p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t)
            P=[(i,j),(i+1,j),(i+1,j+1),(i,j+1)];Vv=[a,b,c,d]
            for m in range(4):
                v1,v2=Vv[m],Vv[(m+1)%4]
                if (v1<L)!=(v2<L): pts.append(e(P[m],P[(m+1)%4],v1,v2))
            if len(pts)==2: segs.append(((round(pts[0][0]/N,3),round(pts[0][1]/N,3)),(round(pts[1][0]/N,3),round(pts[1][1]/N,3)),k))
            elif len(pts)==4: segs+= [(tuple(round(v/N,3) for v in pts[0]),tuple(round(v/N,3) for v in pts[1]),k),(tuple(round(v/N,3) for v in pts[2]),tuple(round(v/N,3) for v in pts[3]),k)]
# join into polylines
from collections import defaultdict
adj=defaultdict(list)
for s in segs: adj[s[0]].append(s); adj[s[1]].append(s)
used=set(); lines=[]
for s in segs:
    if id(s) in used: continue
    used.add(id(s)); line=[s[0],s[1]]
    for end in (1,0):
        while True:
            p=line[-1] if end else line[0]
            nxt=[t for t in adj[p] if id(t) not in used]
            if not nxt: break
            t=nxt[0]; used.add(id(t)); q=t[1] if t[0]==p else t[0]
            if end: line.append(q)
            else: line.insert(0,q)
    lines.append(line)
# keep inside the pad, cut a few breaks, thin points
random.seed(7); out=[]
for line in lines:
    cur=[]; dist=0; nextbreak=random.uniform(4,13)
    for p in line:
        if not inside(*p) or near_crease(p):
            if len(cur)>1: out.append(cur)
            cur=[]; continue
        if cur:
            dist+=math.dist(cur[-1],p)
            if dist>nextbreak:
                if len(cur)>1: out.append(cur)
                cur=[]; dist=-random.uniform(.9,1.4); nextbreak=random.uniform(5,15)
                continue
            if dist<0: continue
        cur.append(p)
    if len(cur)>1: out.append(cur)
TILT=math.radians(-17)
def rot(p):
    x,y=p[0]-16,p[1]-21.5; return (16+x*math.cos(TILT)-y*math.sin(TILT),21.5+x*math.sin(TILT)+y*math.cos(TILT))
out=[[rot(p) for p in pl] for pl in out]
def simp(pl):
    r=[pl[0]]
    for p in pl[1:-1]:
        if math.dist(r[-1],p)>=0.7: r.append(p)
    r.append(pl[-1]); return r
d=' '.join('M'+' '.join(f'{x:.1f} {y:.1f}' for x,y in simp(pl)) for pl in out if sum(math.dist(pl[i],pl[i+1]) for i in range(len(pl)-1))>0.8)
open('organic.d','w').write(d)
svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 0 44 44" width="440" height="440"><rect x="-6" width="44" height="44" fill="#eef0f3"/><path d="{d}" fill="none" stroke="#15557e" stroke-width=".72" stroke-linecap="round" stroke-linejoin="round"/></svg>'
open('organic.svg','w').write(svg); print(len(d))
