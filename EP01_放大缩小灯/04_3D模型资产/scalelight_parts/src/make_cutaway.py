"""沿 Z=0 剖开外壳件, 切面单独成材质 -> ../cutaway.glb (S07 能量回路镜头用)"""
import trimesh, numpy as np, manifold3d as mf, os
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); out=trimesh.Scene()
for p in ['01_lens_and_sensor','02_flared_head_shell','03_copper_qed_cavity','05_yellow_handle_barrel','06b_magnetic_tailcap']:
    s=trimesh.load(f'{D}/{p}.glb')
    for n in s.graph.nodes_geometry:
        if n.startswith(('led','charge','sapphire')): continue
        T,g=s.graph[n]; m=s.geometry[g].copy(); name=m.visual.material.name; m.apply_transform(T); m.apply_scale(1000)
        m=trimesh.Trimesh(m.vertices,m.faces,process=False); m.merge_vertices(merge_tex=True,merge_norm=True,digits_vertex=5); m.update_faces(m.nondegenerate_faces())
        M=mf.Manifold(mf.Mesh(np.asarray(m.vertices,np.float32),np.asarray(m.faces,np.uint32)))
        k=M.trim_by_plane((0,0,-1),0.0).to_mesh(); h=trimesh.Trimesh(k.vert_properties[:,:3],k.tri_verts,process=False)
        cut=(np.abs(h.vertices[h.faces][:,:,2])<1e-4).all(1)
        for sub,mat,nm in ((h.submesh([np.where(~cut)[0]],append=True),name,n),(h.submesh([np.where(cut)[0]],append=True),'cut_'+name,n+'_cut')):
            if nm==n: sub=trimesh.graph.smooth_shade(sub,angle=np.radians(26))
            sub=trimesh.Trimesh(sub.vertices/1000,sub.faces,vertex_normals=sub.vertex_normals,process=False)
            sub.visual=trimesh.visual.TextureVisuals(material=trimesh.visual.material.PBRMaterial(name=mat,baseColorFactor=[180,180,180,255]))
            out.add_geometry(sub,node_name=nm,geom_name=nm)
out.export(f'{D}/cutaway.glb'); print(len(out.geometry),'meshes',os.path.getsize(f'{D}/cutaway.glb'))
