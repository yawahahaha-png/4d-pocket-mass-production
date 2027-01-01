"""程序化铜锣烧 -> dorayaki.glb (单位: 1 = 饼半径 50mm; Y 轴向上, 底面 y=0)"""
import numpy as np, trimesh, os
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom
rng=np.random.default_rng(7); H=os.path.dirname(os.path.abspath(__file__)); N=1024
def fbm(n,base,oct=5,seed=0):
    r=np.random.default_rng(seed); a=np.zeros((n,n)); w=1;t=0
    for o in range(oct):
        g=r.random((base*2**o+3,)*2); z=zoom(g,(n+8)/(g.shape[0]-2),order=3)[:n,:n]; a+=w*z; t+=w; w*=.5
    a/=t; return (a-a.min())/(a.max()-a.min())
yy,xx=np.mgrid[0:N,0:N]; u=(xx+.5)/N*2-1; v=(yy+.5)/N*2-1; r=np.hypot(u,v); th=np.arctan2(v,u)
n1=fbm(N,4,6,1); n2=fbm(N,24,4,2); n3=fbm(N,90,3,3)
edge=.855+.028*(n1-.5)*2+.012*(n2-.5)*2                        # 焦糖皮边界
k=1/(1+np.exp((r-edge)/.014))                                  # 1=焦糖面 0=浅色蛋糕边
ring=np.exp(-((r-edge+.035)/.035)**2)                          # 边界处更深的一圈
tone=np.clip(.42+.5*(n1-.5)+.22*(n2-.5)+.25*ring-.10*np.exp(-(r/.5)**2),0,1)[...,None]
car=np.array([196,118,48])*(1-tone)+np.array([128,62,20])*tone
pore=(n3>.70)*(n3-.70)/.3; pore=gaussian_filter(pore,1.0)[...,None]
car=car*(1-.38*pore)+np.array([226,160,86])*(.10*pore)
spo=np.array([243,208,132])*(1-.16*n2[...,None])-22*pore
rgb=car*k[...,None]+spo*(1-k[...,None])
height=.5+.25*(n2-.5)+.35*(n3-.5)-.7*pore[...,0]*(.6+.6*(1-k)); height=gaussian_filter(height,.8)
gy,gx=np.gradient(height); s=5.0; nn=np.dstack([-gx*s,gy*s,np.ones_like(gx)]); nn/=np.linalg.norm(nn,axis=2,keepdims=True)
rough=np.clip(.50+.16*(n2-.5)+.30*(1-k)+.25*pore[...,0],.3,1)
tex=lambda a:Image.fromarray(np.clip(a,0,255).astype(np.uint8))
base=tex(rgb); nor=tex((nn*.5+.5)*255); orm=tex(np.dstack([np.full_like(rough,255),rough*255,np.zeros_like(rough)]))
mat=trimesh.visual.material.PBRMaterial(name='dorayaki_bun',baseColorTexture=base,normalTexture=nor,metallicRoughnessTexture=orm,metallicFactor=0,roughnessFactor=1)
def bun(flip,seed):
    A,B=220,120; t=np.linspace(0,1,B); 
    # 剖面: 顶部穹顶 -> 圆润侧边 -> 内侧微凹
    a=np.linspace(np.pi/2,-np.pi*.42,B); pr=np.abs(np.cos(a))**.62*np.sign(np.cos(a)); ph=np.where(a>0,.40*np.sin(a)**1.25 if False else .40*np.sign(np.sin(a))*np.abs(np.sin(a))**1.12,.10*np.sin(a))
    pr=np.concatenate([pr,np.linspace(pr[-1],0,14)[1:]]); ph=np.concatenate([ph,np.linspace(ph[-1],-.055,14)[1:]])
    an=np.linspace(0,2*np.pi,A+1); R,T=np.meshgrid(pr,an,indexing='ij'); Hh=np.repeat(ph[:,None],A+1,1)
    g=np.random.default_rng(seed); wob=sum(g.normal()*.010/(q)*np.cos(q*T+g.random()*6.28) for q in range(2,7)); R2=R*(1+wob)
    Hh=Hh+.012*np.sin(2.2*R*np.cos(T)+g.random()*6)*R+.006*np.cos(5*R*np.sin(T)+1)*(Hh>0)
    X=R2*np.cos(T); Z=R2*np.sin(T); Y=-Hh if flip else Hh
    V=np.dstack([X,Y,Z]).reshape(-1,3); top=np.repeat((np.arange(len(pr))<B*.60)[:,None],A+1,1)
    rad=np.where(top,R,.97); UV=np.dstack([rad*np.cos(T)*.5+.5,rad*np.sin(T)*.5+.5]).reshape(-1,2); UV[:,1]=1-UV[:,1]
    i,j=np.mgrid[0:len(pr)-1,0:A]; q=i*(A+1)+j; F=np.concatenate([np.stack([q,q+1,q+A+1],-1).reshape(-1,3),np.stack([q+1,q+A+2,q+A+1],-1).reshape(-1,3)])
    if flip: F=F[:,::-1]
    m=trimesh.Trimesh(V,F,process=False); w=trimesh.Trimesh(V,F,process=False); c=w.copy(); c.merge_vertices(merge_tex=True,merge_norm=True,digits_vertex=5)
    if m.volume<0: F=F[:,::-1]
    fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); key=np.unique(np.round(V,5),axis=0,return_inverse=True)[1].ravel(); acc=np.zeros((key.max()+1,3))
    for c_ in range(3): np.add.at(acc,key[F[:,c_]],fn)
    VN=acc[key]; VN/=np.linalg.norm(VN,axis=1,keepdims=True)+1e-9
    return trimesh.Trimesh(V,F,vertex_normals=VN,visual=trimesh.visual.TextureVisuals(uv=UV,material=mat),process=False)
S=trimesh.Scene(); lo=bun(True,11); lo.apply_translation([0,.415,0]); up=bun(False,23); up.apply_transform(trimesh.transformations.rotation_matrix(.035,[1,0,.4])); up.apply_translation([0,.66,0])
S.add_geometry(lo,node_name='bun_lower',geom_name='bun_lower'); S.add_geometry(up,node_name='bun_upper',geom_name='bun_upper')
# 红豆馅: 豆泥基体 + 豆粒
bm=trimesh.visual.material.PBRMaterial(name='azuki_bean',baseColorFactor=[92,26,22,255],metallicFactor=0,roughnessFactor=.30)
pm=trimesh.visual.material.PBRMaterial(name='azuki_paste',baseColorFactor=[58,18,16,255],metallicFactor=0,roughnessFactor=.48)
p=trimesh.creation.cylinder(radius=.90,height=.20,sections=160); p=p.subdivide().subdivide(); p.apply_transform(trimesh.transformations.rotation_matrix(np.pi/2,[1,0,0]))
v=p.vertices.copy(); a=np.arctan2(v[:,2],v[:,0]); rr=np.hypot(v[:,0],v[:,2]); f=1+.030*np.sin(9*a+1)+.022*np.sin(23*a)+.018*np.sin(41*a+v[:,1]*30); v[:,0]*=f; v[:,2]*=f; v[:,1]+=.52; p.vertices=v
p=trimesh.graph.smooth_shade(p,angle=1.0); p=trimesh.Trimesh(p.vertices,p.faces,vertex_normals=p.vertex_normals,visual=trimesh.visual.TextureVisuals(material=pm),process=False); S.add_geometry(p,node_name='azuki_paste',geom_name='azuki_paste')
ico=trimesh.creation.icosphere(subdivisions=2); Vs=[];Fs=[];Ns=[];o=0
for row,(y,rad,cnt) in enumerate([(.475,.895,58),(.545,.925,62),(.60,.885,56)]):
    for i in range(cnt):
        a=(i+.5*(row%2)+rng.normal()*.22)/cnt*2*np.pi; sc=np.array([.062,.045,.046])*rng.uniform(.85,1.22)
        M=trimesh.transformations.euler_matrix(*(rng.normal(size=3)*[.5,.5,.5]+[0,-a+np.pi/2,0]))[:3,:3]
        q=(ico.vertices*sc*(1+.04*np.sin(ico.vertices[:,[0]]*7+i)))@M.T+[np.cos(a)*(rad+rng.normal()*.018),y+rng.normal()*.012,np.sin(a)*(rad+rng.normal()*.018)]
        n=(ico.vertices/sc)@M.T; n/=np.linalg.norm(n,axis=1,keepdims=True); Vs.append(q);Ns.append(n);Fs.append(ico.faces+o);o+=len(q)
b=trimesh.Trimesh(np.vstack(Vs),np.vstack(Fs),vertex_normals=np.vstack(Ns),visual=trimesh.visual.TextureVisuals(material=bm),process=False); S.add_geometry(b,node_name='azuki_beans',geom_name='azuki_beans')
f=os.path.join(H,'dorayaki.glb'); S.export(f); print('dorayaki',S.bounds.round(3).tolist(),os.path.getsize(f)); base.save('/tmp/bun.png')
