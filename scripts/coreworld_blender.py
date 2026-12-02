"""Portable fallback for the same dimensional source consumed by the Unity editor."""
import bpy
import hashlib
import json
import math
from pathlib import Path
import sys

root, layout_file = map(Path, sys.argv[sys.argv.index("--") + 1:])
layout = json.loads(layout_file.read_text(encoding="utf-8-sig"))
public = root / "public/coreworld"
unity = root / "UnityProject/Assets/CoreWorld"
public.mkdir(parents=True, exist_ok=True)
for folder in ["Imports", "Scenes", "Prefabs"]:
    (unity / folder).mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
colors = {
    "Ivory": ("DAD4BF", .08, .53), "Slate": ("253341", .45, .38),
    "Titanium": ("91A4AB", .79, .47), "Petrol": ("28525A", .28, .55),
    "Copper": ("BF7951", .71, .39), "Gold": ("DAB67D", .7, .34),
    "Signal": ("71DFC5", .18, .35), "Cobalt": ("345D98", .5, .29)
}
def linear(v):
    return v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4

materials = {}
for key, (hex_color, metal, rough) in colors.items():
    color = [linear(int(hex_color[i:i+2],16)/255) for i in (0,2,4)] + [1]
    mat = bpy.data.materials.new(key)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    for prop, value in [("Base Color",color), ("Metallic",metal), ("Roughness",rough)]:
        bsdf.inputs[prop].default_value = value
    if key == "Signal":
        bsdf.inputs["Emission Color"].default_value=color
        bsdf.inputs["Emission Strength"].default_value=.45
    mat.diffuse_color=color
    materials[key]=mat

def manufacture(shape):
    corners = [(-.44,-.5),(.44,-.5),(.5,-.44),(.5,.44),(.44,.5),(-.44,.5),(-.5,.44),(-.5,-.44)]
    if shape == "barrel":
        corners = [(.5*math.cos(i*math.tau/24), .5*math.sin(i*math.tau/24)) for i in range(24)]
    n=len(corners)
    points=[(x*s,y*s,z) for z,s in [(-.5,.96),(-.42,1),(.42,1),(.5,.96)] for x,y in corners]
    faces=[tuple(reversed(range(n))),tuple(range(3*n,4*n))]
    for ring in range(3):
        for i in range(n):
            a=ring*n+i
            b=ring*n+(i+1)%n
            faces.append((a,b,b+n,a+n))
    mesh=bpy.data.meshes.new(shape)
    mesh.from_pydata(points,[],faces)
    mesh.update()
    uv=mesh.uv_layers.new(name="UVMap")
    for face in mesh.polygons:
        axis=max(range(3),key=lambda k:abs(face.normal[k]))
        u,v=[k for k in range(3) if k!=axis]
        for loop in face.loop_indices:
            pos=mesh.vertices[mesh.loops[loop].vertex_index].co
            uv.data[loop].uv=(pos[u]+.5,pos[v]+.5)
    return mesh

# Shared mesh/material combinations keep the download small; Three.js instances them.
geometries={}
anchors={"carrier":[0,0,0],"probe":[2.25,0,5.5],"optics":[-5.8,0,3.2],"servers":[7.6,0,0],
         "tracking":[-7.2,0,-.5],"forge":[6,0,-5.3],"memory":[5.8,0,3.2]}
manifest = {"schemaVersion":1,"units":"metres","coordinates":"right-handed Y up","assets":{}}
unity_header="%YAML 1.1\n%TAG !u! tag:unity3d.com,2011:\n"
def guid(path):
    return hashlib.md5(("RVD/CoreWorld/"+path).encode()).hexdigest()
def write_new(path, data):
    if not path.exists():
        path.write_text(data, encoding="utf-8")
def meta(path,importer):
    relative=path.relative_to(unity).as_posix()
    write_new(Path(str(path)+".meta"),f"fileFormatVersion: 2\nguid: {guid(relative)}\n{importer}:\n  externalObjects: {{}}\n  userData: \n  assetBundleName: \n  assetBundleVariant: \n")

def prefab_instance(ident, parent, source, position, name, root_id=100000):
    x,y,z=position
    entries=[(root_id,"m_Name",name)]
    entries.extend((400000,prop,str(value)) for prop,value in [("m_LocalPosition.x",x),("m_LocalPosition.y",y),("m_LocalPosition.z",-z)])
    fields="".join(f"    - target: {{fileID: {target}, guid: {source}, type: 3}}\n      propertyPath: {prop}\n      value: {value}\n      objectReference: {{fileID: 0}}\n" for target,prop,value in entries)
    return f"--- !u!1001 &{ident}\nPrefabInstance:\n  m_ObjectHideFlags: 0\n  serializedVersion: 2\n  m_Modification:\n    serializedVersion: 3\n    m_TransformParent: {{fileID: {parent}}}\n    m_Modifications:\n{fields}    m_RemovedComponents: []\n    m_RemovedGameObjects: []\n    m_AddedGameObjects: []\n    m_AddedComponents: []\n  m_SourcePrefab: {{fileID: 100100000, guid: {source}, type: 3}}\n"

scene_yaml = unity_header
for number,(asset,parts) in enumerate(layout.items()):
    bpy.ops.object.select_all(action="DESELECT")
    container=bpy.data.objects.new(asset,None)
    bpy.context.collection.objects.link(container)
    container.select_set(True)
    for spec in parts:
        key=(spec["Shape"],spec["Surface"])
        if key not in geometries:
            geometry=manufacture(key[0])
            geometry.name=spec["Shape"]+"_"+spec["Surface"]
            geometry.materials.append(materials[key[1]])
            geometries[key]=geometry
        obj=bpy.data.objects.new(spec["Name"],geometries[key])
        bpy.context.collection.objects.link(obj)
        obj.parent=container
        x,y,z=spec["Position"]; w,h,d=spec["Size"]
        obj.location=(x,-z,y); obj.scale=(w,d,h)
        obj.rotation_euler=(math.radians(spec["Pitch"]),0,math.radians(spec["Yaw"]))
        obj.select_set(True)
    if asset=="probe":
        for frame,height in [(1,0),(25,.043),(49,0)]:
            container.location.z=height
            container.keyframe_insert(data_path="location",frame=frame)
        container.animation_data.action.name="Probe suspension"
        bpy.context.scene.frame_set(1)
    out=public/(asset+".glb")
    bpy.ops.export_scene.gltf(filepath=str(out),use_selection=True,export_format="GLB",
                              export_yup=True,export_animations=asset=="probe",export_extras=False)
    fbx=unity/"Imports"/(asset+".fbx")
    bpy.ops.export_scene.fbx(filepath=str(fbx),use_selection=True,add_leaf_bones=False,
                             apply_unit_scale=True,bake_anim=asset=="probe",axis_forward="-Z",axis_up="Y")
    # A native prefab variant of the imported model keeps the individual editable mesh objects.
    # Override root placement on the native wrapper in the scene, not on an inferred FBX node ID.
    meta(fbx,"ModelImporter")
    prefab=unity/"Prefabs"/(asset+".prefab")
    imported=guid("Imports/"+fbx.name)
    wrapper=f"""--- !u!1 &100000
GameObject:
  m_ObjectHideFlags: 0
  m_CorrespondingSourceObject: {{fileID: 0}}
  m_PrefabInstance: {{fileID: 0}}
  m_PrefabAsset: {{fileID: 0}}
  serializedVersion: 6
  m_Component:
  - component: {{fileID: 400000}}
  m_Layer: 0
  m_Name: {asset}
  m_TagString: Untagged
  m_IsActive: 1
--- !u!4 &400000
Transform:
  m_ObjectHideFlags: 0
  m_CorrespondingSourceObject: {{fileID: 0}}
  m_PrefabInstance: {{fileID: 0}}
  m_PrefabAsset: {{fileID: 0}}
  m_GameObject: {{fileID: 100000}}
  serializedVersion: 2
  m_LocalRotation: {{x: 0, y: 0, z: 0, w: 1}}
  m_LocalPosition: {{x: 0, y: 0, z: 0}}
  m_LocalScale: {{x: 1, y: 1, z: 1}}
  m_Children:
  - {{fileID: 400001}}
  m_Father: {{fileID: 0}}
"""
    # Unity's imported model root transform uses its conventional hashed file ID.
    wrapper+=f"""--- !u!1001 &1001001
PrefabInstance:
  m_ObjectHideFlags: 0
  serializedVersion: 2
  m_Modification:
    serializedVersion: 3
    m_TransformParent: {{fileID: 400000}}
    m_Modifications: []
    m_RemovedComponents: []
    m_RemovedGameObjects: []
    m_AddedGameObjects: []
    m_AddedComponents: []
  m_SourcePrefab: {{fileID: 100100000, guid: {imported}, type: 3}}
--- !u!4 &400001 stripped
Transform:
  m_CorrespondingSourceObject: {{fileID: -8679921383154817045, guid: {imported}, type: 3}}
  m_PrefabInstance: {{fileID: 1001001}}
  m_PrefabAsset: {{fileID: 0}}
"""
    write_new(prefab,unity_header+wrapper);meta(prefab,"PrefabImporter")
    a=anchors[asset]
    source=guid("Prefabs/"+prefab.name)
    scene_yaml+=prefab_instance(number+1000,0,source,a,asset)
    container.location=(a[0],-a[2],a[1])
    manifest["assets"][asset]={"file":out.name,"previewAnchor":a,"parts":len(parts),"bytes":out.stat().st_size,
                               "animation":"Probe suspension" if asset=="probe" else None}
scene=unity/"Scenes/CoreWorld.unity"
write_new(scene,scene_yaml);meta(scene,"DefaultImporter")
(public/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf-8")
