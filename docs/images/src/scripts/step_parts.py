import sys, os, collections
from OCP.STEPControl import STEPControl_Reader
from OCP.IFSelect import IFSelect_RetDone
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_SOLID, TopAbs_FACE
from OCP.TopoDS import TopoDS
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.BRep import BRep_Tool
from OCP.TopLoc import TopLoc_Location
from OCP.Bnd import Bnd_Box
from OCP.BRepBndLib import BRepBndLib
from OCP.BRepAdaptor import BRepAdaptor_Surface
from OCP.GeomAbs import GeomAbs_Cylinder
from OCP.GProp import GProp_GProps
from OCP.BRepGProp import BRepGProp
import numpy as np, trimesh

path, out = sys.argv[1], sys.argv[2]
rd = STEPControl_Reader()
assert rd.ReadFile(path) == IFSelect_RetDone
rd.TransferRoots()
whole = rd.OneShape()
tr = rd.WS().TransferReader()
results = []
ex = TopExp_Explorer(whole, TopAbs_SOLID)
while ex.More():
    s = TopoDS.Solid(ex.Current())
    ent = tr.EntityFromShapeResult(s, 1)
    nm = ent.Name().ToCString() if ent is not None and hasattr(ent, 'Name') else '?'
    results.append((nm, s)); ex.Next()
os.makedirs(out, exist_ok=True)
for nm, shape in results:
    BRepMesh_IncrementalMesh(shape, 0.05, False, 0.3, True)
    verts, faces = [], []
    ex = TopExp_Explorer(shape, TopAbs_FACE)
    cyl = collections.Counter()
    while ex.More():
        f = TopoDS.Face(ex.Current()); loc = TopLoc_Location()
        tri = BRep_Tool.Triangulation_s(f, loc)
        surf = BRepAdaptor_Surface(f)
        if surf.GetType() == GeomAbs_Cylinder:
            cyl[round(surf.Cylinder().Radius()*2, 2)] += 1
        if tri is not None:
            tr = loc.Transformation()
            base = len(verts)
            for k in range(1, tri.NbNodes()+1):
                p = tri.Node(k).Transformed(tr); verts.append((p.X(), p.Y(), p.Z()))
            rev = f.Orientation() == 1
            for k in range(1, tri.NbTriangles()+1):
                a, b, c = tri.Triangle(k).Get()
                faces.append((base+a-1, base+c-1, base+b-1) if rev else (base+a-1, base+b-1, base+c-1))
        ex.Next()
    m = trimesh.Trimesh(np.array(verts), np.array(faces), process=True)
    safe = nm.replace(' ', '_').replace('.', '')
    m.export(os.path.join(out, safe + '.stl'))
    (x0,y0,z0),(x1,y1,z1) = m.bounds
    props = GProp_GProps(); BRepGProp.VolumeProperties_s(shape, props)
    print(f"{nm:35s} bbox=({x0:.1f},{y0:.1f},{z0:.1f})-({x1:.1f},{y1:.1f},{z1:.1f}) size=({x1-x0:.1f},{y1-y0:.1f},{z1-z0:.1f}) vol={props.Mass():.0f}mm3 holes(diam:count)={dict(sorted(cyl.items()))}")
