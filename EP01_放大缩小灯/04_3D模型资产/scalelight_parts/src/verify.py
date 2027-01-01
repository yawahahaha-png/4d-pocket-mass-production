"""独立验收: 水密 / 尺寸 / 两两干涉 / 推钮行程 / 间隙。 依赖: pip install trimesh manifold3d scipy"""
import trimesh, numpy as np, itertools, json, os, sys
import manifold3d as mf
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
SPEC={ # 蓝图换算 X 区间(mm)
 '01_lens_and_sensor':(-82.4,-66.6),'02_flared_head_shell':(-84,-24),'03_copper_qed_cavity':(-66.2,-31),'04a_q1_pcb':(-30,-26),
 '04b_red_switch_assembly':(-15.1,9.2),'05_yellow_handle_barrel':(-30,67),'06a_energy_core':(-10,62),'06b_magnetic_tailcap':(67,84)}
ok=True; solids={}; rep={'parts':{}}
for p,(a,b) in SPEC.items():
    s=trimesh.load(f'{D}/{p}.glb'); lo=np.full(3,1e9); hi=-lo; tris=0; wt=True; subs=[]
    for n in s.graph.nodes_geometry:
        T,g=s.graph[n]; m=s.geometry[g].copy(); m.apply_transform(T); m.apply_scale(1000)
        v=m.vertices; m=trimesh.Trimesh(v,m.faces,process=False); m.merge_vertices(merge_tex=True,merge_norm=True,digits_vertex=5)
        m.update_faces(m.nondegenerate_faces()); w=bool(m.is_watertight and m.is_winding_consistent and m.volume>0); wt&=w
        M=mf.Manifold(mf.Mesh(np.asarray(m.vertices,np.float32),np.asarray(m.faces,np.uint32)))
        st=M.status()==mf.Error.NoError and not M.is_empty(); wt&=st
        solids[(p,n)]=(M,m); lo=np.minimum(lo,m.bounds[0]); hi=np.maximum(hi,m.bounds[1]); tris+=len(m.faces); subs.append(f"{n}{'' if w and st else '(!)'}")
    inside=lo[0]>=a-.01 and hi[0]<=b+.01; ok&=wt and inside
    rep['parts'][p]=dict(watertight=wt,x=[round(float(lo[0]),2),round(float(hi[0]),2)],spec_x=[a,b],size=[round(float(q),2) for q in hi-lo],tris=tris,solids=subs)
    print(f"{p:26s} 水密={wt} X=[{lo[0]:.2f},{hi[0]:.2f}] 规范=[{a},{b}] YZ={hi[1]-lo[1]:.2f}x{hi[2]-lo[2]:.2f} 三角面={tris} 实体={len(subs)}")
bb=np.array([m.bounds for _,m in solids.values()]); L=bb[:,1,0].max()-bb[:,0,0].min()
print(f'总长 {L:.2f} mm'); rep['length']=round(float(L),2)
def clash(dx=0.0):
    bad=[]
    for (ka,(A,_)),(kb,(B,_)) in itertools.combinations(solids.items(),2):
        if dx:
            if ka[0].startswith('04b')==kb[0].startswith('04b'): continue
            if ka[0].startswith('04b'): A=A.translate((dx,0,0))
            else: B=B.translate((dx,0,0))
        v=(A^B).volume()
        if v>0.02: bad.append((ka[1],kb[1],round(v,3)))
    return bad
for dx in (0,-2.9,2.9):
    c=clash(dx); ok&=not c; rep[f'interference_dx{dx}']=c; print(f'干涉检查 推钮位移 {dx:+.1f} mm:', c or '0 处')
def gap(a,b):
    A=[M for k,(M,_) in solids.items() if k[1]==a][0]; B=[M for k,(M,_) in solids.items() if k[1]==b][0]; return A.min_gap(B,10)
rep['gaps']={}
for a,b,need in [('qed_cavity','head_shell',.25),('qed_cavity','barrel',.25),('cell','barrel',.5),('copper_busbars','barrel',.25),('raman_ring','sapphire_lens',.15),('raman_ring','head_shell',0),('pcb','barrel',.1),('barrel','head_shell',.0),('lens_barrel','qed_cavity',.2),('qed_cavity','inductors',1),('switch_button','cell',.5),('spring_rear','cell',.05)]:
    g=gap(a,b); rep['gaps'][f'{a}~{b}']=round(g,3); ok&=g>=need-1e-3; print(f'最小单边间隙 {a} ~ {b}: {g:.3f} mm (要求 ≥{need})')
rep['pass']=bool(ok); json.dump(rep,open(f'{D}/acceptance.json','w'),ensure_ascii=False,indent=1); print('总判定:', '通过' if ok else '未通过'); sys.exit(0 if ok else 1)
