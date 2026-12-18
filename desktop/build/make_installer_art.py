# Makes the Windows installer splash (desktop/build/install.gif) and icon.ico.
import math, sys
from PIL import Image, ImageDraw, ImageFont
OUT = sys.argv[1]
PI = math.pi
S = 2                      # supersample
W, H = 520, 320
BG, PANEL, INK, MUTE, ACC = (30,31,36), (40,41,48), (242,242,245), (150,150,162), (255,79,46)
F = '/usr/share/fonts/opentype/inter/'
fB = ImageFont.truetype(F+'Inter-Bold.otf', 22*S); fM = ImageFont.truetype(F+'Inter-Medium.otf', 14*S); fS = ImageFont.truetype(F+'Inter-Regular.otf', 12*S)

bones = [ # id, parent, len, w, color, z
 ('hips',None,0,26,(43,45,66),3),('spine','hips',70,28,(31,122,140),3),('armL','spine',44,13,(21,88,103),0),('foreL','armL',40,11,(242,198,160),0),
 ('thighL','hips',56,17,(27,28,44),1),('shinL','thighL',54,14,(27,28,44),1),('footL','shinL',20,10,(198,60,31),1),
 ('neck','spine',14,10,(242,198,160),3),('head','neck',34,46,(242,198,160),4),
 ('thighR','hips',56,17,(43,45,66),5),('shinR','thighR',54,14,(43,45,66),5),('footR','shinR',20,10,(255,79,46),5),
 ('armR','spine',44,13,(31,122,140),6),('foreR','armR',40,11,(242,198,160),6)]
rest = dict(hips=0,spine=-1.5,neck=0,head=0,armL=PI-.15,foreL=-.25,thighL=PI/2+.08,shinL=0,footL=-PI/2,thighR=PI/2-.08,shinR=0,footR=-PI/2,armR=PI+.15,foreR=-.25)
def pose(y,o): r=dict(rest); r.update(o); return (y,r)
def mirror(p):
    y,r=p; m=dict(r)
    for k in r:
        if k.endswith('L'): m[k]=r[k[:-1]+'R']
        if k.endswith('R'): m[k]=r[k[:-1]+'L']
    return (y,m)
contact = pose(262, dict(thighR=1.12,shinR=.05,footR=-1.45,thighL=2.02,shinL=.35,footL=-1.85,armR=PI+.45,foreR=-.35,armL=PI-.5,foreL=-.55))
passp = pose(253, dict(thighR=1.62,shinR=.12,footR=-1.55,thighL=1.3,shinL=1.05,footL=-1.9,armR=PI+.05,foreR=-.3,armL=PI-.05,foreL=-.35))
keys = [(0,contact),(6,passp),(12,mirror(contact)),(18,mirror(passp)),(24,contact)]
def at(f):
    for (f0,a),(f1,b) in zip(keys,keys[1:]):
        if f0<=f<=f1:
            t=(f-f0)/(f1-f0); t=t*t*(3-2*t)
            return (a[0]+(b[0]-a[0])*t, {k:a[1][k]+(b[1][k]-a[1][k])*t for k in a[1]})
def draw_figure(d, x, y, r, sc):
    Wd={}
    for b,par,ln,_,_,_ in bones:
        p=Wd.get(par); a=(p[4] if p else 0)+r[b]; x0,y0=(p[2],p[3]) if p else (x,y)
        Wd[b]=(x0,y0,x0+math.cos(a)*ln*sc,y0+math.sin(a)*ln*sc,a)
    for b,par,ln,w,col,z in sorted(bones,key=lambda q:q[5]):
        x0,y0,x1,y1,a=Wd[b]
        for pas in (0,1):
            c = col if pas else (21,21,26); ww=(w+(0 if pas else 5))*sc
            if b=='head':
                cx,cy=x0+math.cos(a)*ln*.55*sc,y0+math.sin(a)*ln*.55*sc; rr=ww/2
                d.ellipse([cx-rr,cy-rr,cx+rr,cy+rr],fill=c)
            elif b=='hips':
                rr=ww/2; d.ellipse([x0-rr,y0-rr,x0+rr,y0+rr],fill=c)
            else:
                d.line([x0,y0,x1,y1],fill=c,width=max(1,round(ww)))
                for (px,py) in ((x0,y0),(x1,y1)):
                    rr=ww/2; d.ellipse([px-rr,py-rr,px+rr,py+rr],fill=c)
frames=[]
N=24
for i in range(N):
    im=Image.new('RGB',(W*S,H*S),BG); d=ImageDraw.Draw(im)
    # logo + name
    d.rounded_rectangle([24*S,22*S,52*S,50*S],radius=8*S,fill=ACC)
    d.polygon([(34*S,30*S),(34*S,42*S),(45*S,36*S)],fill=(255,255,255))
    d.text((62*S,24*S),'Animator',font=fB,fill=INK)
    # stage card
    d.rounded_rectangle([24*S,70*S,(W-24)*S,236*S],radius=12*S,fill=PANEL)
    gy=220*S; d.line([40*S,gy,(W-40)*S,gy],fill=(64,65,74),width=2*S)
    y,r=at(i); sc=0.5*S
    draw_figure(d, W/2*S, gy-(372-y)*sc, r, sc)
    # status + progress
    dots='.'*(1+(i//4)%3)
    d.text((24*S,252*S),'Installing Animator'+dots,font=fM,fill=INK)
    d.text((24*S,272*S),'This only takes a moment.',font=fS,fill=MUTE)
    bx0,bx1,by=24*S,(W-24)*S,298*S
    d.rounded_rectangle([bx0,by,bx1,by+6*S],radius=3*S,fill=PANEL)
    seg=0.32; p=(i/N)*(1+seg)-seg; a0=max(0,p); a1=min(1,p+seg)
    if a1>a0: d.rounded_rectangle([bx0+(bx1-bx0)*a0,by,bx0+(bx1-bx0)*a1,by+6*S],radius=3*S,fill=ACC)
    frames.append(im.resize((W,H),Image.LANCZOS).quantize(colors=128,method=Image.Quantize.MEDIANCUT))
frames[0].save(OUT+'/install.gif',save_all=True,append_images=frames[1:],duration=80,loop=0,optimize=False)
ico=Image.open(OUT+'/icon.png'); ico.save(OUT+'/icon.ico',sizes=[(16,16),(24,24),(32,32),(48,48),(64,64),(128,128),(256,256)])
print('ok')
