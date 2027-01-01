"""程序化合成第三轨: 氛围铺底 + 转场重音 + 机械音效 -> sfx_bed.flac (48k 立体声, 150s)。时间点由 .srt 解析, 与画面同源。"""
import numpy as np, re, os, glob, wave
from scipy.signal import butter, sosfilt, sosfiltfilt
SR=48000; D=150.0; n=int(SR*D); H=os.path.dirname(os.path.abspath(__file__)); rng=np.random.default_rng(3); hash=lambda k:int(abs(np.sin(k*12.9898)*43758.5453)%1*10000); out=np.zeros((n,2))
f=glob.glob(os.path.join(H,'..','..','03_配音与字幕','放大*.srt'))[0]; ts=lambda s:sum(float(x)*m for x,m in zip(s.replace(',','.').split(':'),(3600,60,1)))
C=[(ts(a)+3.8,ts(b)+3.8) for a,b in re.findall(r'(\d\d:\d\d:\d\d,\d+) --> (\d\d:\d\d:\d\d,\d+)',open(f,encoding='utf8').read())]; c=lambda i:C[i-1][0]; e=lambda i:C[i-1][1]
T=lambda d:np.arange(int(SR*d))/SR
def put(x,t,g=1.,pan=0.):
    i=int(t*SR); x=np.asarray(x); k=min(len(x),n-i)
    if k<=0: return
    L,R=np.cos((pan+1)*np.pi/4)*1.414,np.sin((pan+1)*np.pi/4)*1.414; y=x[:k] if x.ndim==2 else np.stack([x[:k]*L,x[:k]*R],1); out[i:i+k]+=y*g
def bp(x,a,b,o=2): return sosfilt(butter(o,[a,b],'band',fs=SR,output='sos'),x)
def env(t,a,d): return np.minimum(t/a,1)*np.exp(-np.maximum(t-a,0)/d)
def boom(f0=62,f1=34,d=1.9): t=T(d); p=2*np.pi*np.cumsum(f1+(f0-f1)*np.exp(-t/.10))/SR; return np.tanh(1.6*np.sin(p))*env(t,.004,d*.28)*(1-t/d)**.6+bp(rng.normal(size=len(t)),60,900)*np.exp(-t/.02)*.25
def whoosh(d,lo,hi,peak=.6,up=True):
    t=T(d); u=t/d; x=rng.normal(size=(len(t),2)); y=np.zeros_like(x); fr=np.geomspace(lo,hi,9) if up else np.geomspace(hi,lo,9); w=np.clip(1-np.abs(u[:,None]*8-np.arange(9)),0,1)
    for i in range(9): y+=np.stack([bp(x[:,k],fr[i]*.7,min(fr[i]*1.45,22000)) for k in (0,1)],1)*w[:,[i]]
    return y*(np.where(u<peak,(u/peak)**2.2,((1-u)/(1-peak))**1.8))[:,None]
def click(g=1.):  # 精密棘轮: 预备轻响 + 主咔哒 + 腔体余振
    t=T(.22); r=lambda f,d,a:a*np.sin(2*np.pi*f*t+f)*np.exp(-t/d); nz=rng.normal(size=len(t)); main=r(2350,.011,.8)+r(3720,.007,.6)+r(5480,.005,.4)+r(168,.028,.9)+bp(nz,2500,12000)*np.exp(-t/.0035)*.9; y=np.zeros(int(SR*.36)); y[int(.0*SR):len(t)]+=0; i=int(.075*SR); y[i:i+len(t)]+=main; p=(r(3100,.004,.3)+bp(nz,3000,9000)*np.exp(-t/.002)*.25); y[:len(t)]+=p; return y*g
def tick(f,d=.05): t=T(d*5); return (np.sin(2*np.pi*f*t)+.4*np.sin(2*np.pi*f*2.76*t))*np.exp(-t/d)*np.minimum(t/.0008,1)
def bell(f,d=3.): t=T(d); return sum(a*np.sin(2*np.pi*f*m*t+m)*np.exp(-t/(d*q)) for m,a,q in ((1,1,.30),(2.0,.45,.22),(2.76,.35,.14),(5.4,.16,.07),(8.93,.07,.04)))*np.minimum(t/.002,1)
def glide(f0,f1,d,h=(1,.3,.12),curve=1.): t=T(d); u=(t/d)**curve; p=2*np.pi*np.cumsum(f0*(f1/f0)**u)/SR; return sum(a*np.sin(p*(k+1)) for k,a in enumerate(h))*np.sin(np.pi*np.clip(t/d,0,1))**.6
# ---- 氛围铺底: 缓慢和弦, 随章节换色 ----
mid=lambda m:440*2**((m-69)/12)
ch=[(3.9,c(5),[38,45,53,57]),(c(5),c(9),[41,48,57,64]),(c(9),c(12),[43,50,59,62]),(c(12),c(16),[38,50,57,65]),(c(16),c(19),[41,48,60,64]),(c(19),c(23),[36,43,55,63]),(c(23),c(29),[38,45,57,64]),(c(29),c(34),[34,46,53,62]),(c(34),c(37),[36,48,55,64]),(c(37),c(39),[41,53,60,69]),(c(39),c(42),[38,50,57,64]),(c(42),c(44),[41,53,60,69]),(c(44),c(46),[43,55,62,71]),(c(46),e(47)+3.55,[36,48,55,64,71])]
pad=np.zeros((n,2)); tt=np.arange(n)/SR
for a,b,ns in ch:
    i,j=int(max(0,a-.9)*SR),min(n,int((b+1.1)*SR)); t=tt[i:j]; w=np.clip((t-a+.9)/1.8,0,1)*np.clip((b+1.1-t)/2.0,0,1); w=w*w*(3-2*w)
    for k,m in enumerate(ns):
        for s,dt in ((0,-.0016),(1,.0019)):
            fr=mid(m)*(1+dt*(1+k*.3)); ph=rng.random()*6; v=np.sin(2*np.pi*fr*t+ph)+.34*np.sin(4*np.pi*fr*t+ph*2)*(.6+.4*np.sin(2*np.pi*.11*t+k))+.12*np.sin(6*np.pi*fr*t)*(.5+.5*np.sin(2*np.pi*.07*t+k*2)); pad[i:j,s]+=v*w*(.060 if k else .085)*(.8+.2*np.sin(2*np.pi*.09*t+k+s))
out+=pad*.62
# 极简脉冲律动 (仅展示段落)
bt=60/96
for a,b,g in ((c(4),c(9),.055),(c(23),c(29),.045),(c(39),c(46),.040),(c(46),e(47)+3.3,.075)):
    k=0
    while a+k*bt/2<b: 
        x=a+k*bt/2
        if k%4==0: put(boom(70,44,.5),x,g*2.2)
        put(tick(mid(81 if k%8 in (3,6) else 76),.035),x,g*(.55 if k%2 else .32),.35*np.sin(k*1.7)); k+=1
# ---- 镜头音效 ----
put(whoosh(.42,300,7000,.92),3.42,.30); put(boom(),3.80,.95); put(whoosh(1.6,200,2600,.25,False),3.82,.10)
put(whoosh(2.2,250,3200,.5),c(2)+.3,.05); put(glide(110,220,1.6),c(3)+.9,.05); put(boom(56,38,1.3),c(4),.50); put(whoosh(1.0,300,6000,.35,False),c(4),.14); put(whoosh(.7,300,9000,.7),c(5)-.55,.22)
for i in range(10): put(tick(2400+i*60,.010),c(5)+.05+1.1*(1-(1-i/10)**.45),.035); put(tick(1800+i*50,.010),c(6)+.05+1.1*(1-(1-i/10)**.45),.035)
put(boom(74,42,.7),c(6)+.05,.30); put(whoosh(1.6,400,5000,.4),c(7)-.2,.10)
for t0 in (c(10)+.42,c(11)+.42,c(34)+.35,c(39)-.0+.55,c(42)+.55): put(click(),t0+.005,.50); put(boom(90,58,.28),t0+.10,.18)
put(whoosh(1.5,200,3500,.55),c(12)+.1,.13); x0=c(13)-.05; put(boom(60,32,2.4),x0+.02,.62); put(whoosh(1.5,400,8000,.16,False),x0-.1,.26)
for i in range(8): put(tick(1900+i*240,.045),x0+.03+i*.06,.085,(-1)**i*.5); put(bell(620+70*i,.9),x0+.05+i*.06,.018,(-1)**i*.6)
for i in range(6): put(tick(2600+i*90,.018),c(14)+.1+i*.16,.055,(-1)**i*.5)
b0=c(15)+2.35; put(whoosh(.95,300,7000,.93),b0+.05,.24)
for i in range(8): put(tick(3000-i*200,.03),b0+.52+i*.055,.075,(-1)**i*.5)
put(click(),b0+.99,.5); put(boom(70,38,1.3),b0+1.07,.58)
put(whoosh(1.9,180,9000,.96),c(19)-1.95,.30); put(boom(52,30,2.6),c(19),.62); put(whoosh(2.4,150,1500,.1,False),c(19),.10)
t=T(4.5); u=t/4.5; fm=np.sin(2*np.pi*np.cumsum(180*(3.2**u))/SR+1.8*np.sin(2*np.pi*np.cumsum(90*(3.2**u))/SR)); put(fm*np.sin(np.pi*u)**.8,c(20)-.2,.055); put(glide(740,1480,4.4,(1,.2)),c(20)-.15,.018,.3)
for i in range(26): put(tick(3200+rng.random()*3000,.012),c(20)+.3+i*.14+rng.random()*.06,.018,rng.random()*1.6-.8)
put(glide(880,110,1.6),c(22)+.25,.07); put(glide(110,1320,2.1,(1,.4,.2),1.4),c(22)+2.15,.07); put(boom(58,30,2.0),c(22)+3.9,.45); put(whoosh(.5,500,9000,.9),c(23)-.45,.18)
for i in range(24): put(tick(4200+(i%4)*300,.006),c(23)+1.0+i*.128,.04,(i%3-1)*.5)
put(whoosh(.5,600,8000,.5),c(24)-.25,.16); put(boom(66,44,.8),c(24),.32)
for i in range(70): put(tick(2800+hash(i*7)%2600,.005),c(24)+.6+i*.097*(1-.0035*i),.022,(hash(i*3)%200-100)/130)
put(boom(70,40,1.1),c(25),.40); put(whoosh(1.0,300,4000,.3,False),c(25)-.05,.10)
for i,m in enumerate((69,72,76)): put(bell(mid(m),1.8),c(26)+.15+i*.12,.040,(i-1)*.6)
put(glide(520,240,1.3),c(27)+.25,.06); put(tick(900,.05),c(27)+1.35,.07); put(bell(mid(81),1.6),c(28)+.1,.03)
put(boom(56,34,1.5),c(29),.42); put(whoosh(2.5,300,3000,.5),c(29)+.5,.06); d=c(33)+1.6-c(31)-.6; put(glide(98,392,d,(1,.5,.3,.15),1.15),c(31)+.6,.060)
for i in range(18): put(tick(1400+i*80,.012),c(31)+.7+d*(i/18),.035)
put(bell(mid(74),2.2),c(33)+1.55,.05); put(whoosh(1.6,300,7000,.3,False),c(35)-.3,.20); put(boom(50,30,2.4),c(35)-.25,.55); put(glide(196,392,2.2,(1,.5,.25)),c(36)+.1,.045)
put(whoosh(.5,400,6000,.9),c(37)-.48,.16); put(boom(54,36,1.3),c(37),.50); put(whoosh(.45,400,8000,.9),c(38)-.56,.18); put(boom(80,48,1.3),c(38)-.12,.55)
put(boom(56,38,1.1),c(39),.35); put(whoosh(2.4,2400,260,.55),c(40)-.55,.12); put(glide(660,165,2.3,(1,.3),.8),c(40)-.5,.055); put(tick(740,.06),c(40)+1.72,.10); put(bell(mid(76),1.6),c(40)+1.9,.035)
put(whoosh(.9,300,4000,.6),c(42)-.4,.12)
for i,m in enumerate((60,64,67,72,76,79)): put(bell(mid(m),2.4),c(43)-1.15+i*.17,.050,(i-2.5)*.25)
put(glide(147,294,1.9,(1,.4,.2)),c(43)-1.2,.05); put(boom(56,38,1.5),c(44),.40); put(boom(62,40,1.2),c(45),.34)
put(whoosh(.8,300,7000,.8),c(46)-.65,.18); put(boom(58,34,2.2),c(46),.62); put(bell(mid(72),2.6),c(47),.045)
for i in range(6): put(tick(1500+i*170,.03),e(47)+.1+i*.07,.06,(i%2-.5)); put(bell(mid(67+[0,4,7,9,12,16][i]),1.6),e(47)+.1+i*.07,.020,(i%2-.5))
F=e(47)+3.55; put(boom(50,28,2.3),F,.70); put(bell(mid(88),2.8),F+.55,.085,.1); put(bell(mid(95),2.4),F+.62,.028,-.2)
out*=np.clip((D-tt)/.9,0,1)[:,None]**1.2; out=sosfiltfilt(butter(2,24,'high',fs=SR,output='sos'),out,axis=0); pk=np.abs(out).max(); out=np.tanh(out/pk*1.15)*.80
with wave.open(os.path.join(H,'sfx_bed.wav'),'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out*32767).astype('<i2').tobytes())
import subprocess; w_=os.path.join(H,'sfx_bed.wav'); subprocess.run(['ffmpeg','-y','-loglevel','error','-i',w_,'-c:a','flac','-compression_level','12',w_[:-3]+'flac'],check=True); os.remove(w_)
print('sfx_bed.flac peak before %.2f'%pk)
