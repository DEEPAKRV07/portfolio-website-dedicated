"""Produce the supplied CoreWorld layout as an editable Blender scene and Unity imports."""
import bpy
import hashlib
import json
import math
from pathlib import Path
import sys

repo = Path(sys.argv[sys.argv.index('--') + 1])
folder = repo / 'UnityProject/Assets/CoreWorld'
design = json.loads((folder / 'Design/coreworld-reference.json').read_text())
modules = {m['id']: m for m in design['modules']}
for name in ['Imports', 'Prefabs', 'Scenes']:
    (folder / name).mkdir(exist_ok=True)

def guid(path):
    return hashlib.md5(('RVD/CoreWorld/' + path).encode()).hexdigest()

def meta(path, kind):
    key = guid(path.relative_to(folder).as_posix())
    Path(str(path)+'.meta').write_text(f'fileFormatVersion: 2\nguid: {key}\n{kind}:\n  externalObjects: {{}}\n', encoding='utf8')
    return key

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
header = '%YAML 1.1\n%TAG !u! tag:unity3d.com,2011:\n'
scene = header
roots = []
template = (folder / 'Prefabs/probe.prefab').read_text()
probe_guid = guid('Imports/probe.fbx')
for number, asset in enumerate(['board', *modules]):
    name = 'layout-' + asset
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.import_scene.gltf(filepath=str(repo / 'public/coreworld' / (name + '.glb')))
    imported_objects = list(bpy.context.selected_objects)
    fbx = folder / 'Imports' / (name + '.fbx')
    bpy.ops.export_scene.fbx(filepath=str(fbx), use_selection=True, add_leaf_bones=False,
                            bake_anim=False, axis_forward='-Z', axis_up='Y')
    imported_guid = meta(fbx, 'ModelImporter')
    prefab = folder / 'Prefabs' / (name + '.prefab')
    prefab.write_text(template.replace(probe_guid, imported_guid).replace('m_Name: probe', 'm_Name: '+name), encoding='utf8')
    prefab_guid = meta(prefab, 'PrefabImporter')
    module = modules.get(asset)
    x, z = (module['x'] * .2, module['z'] * .2) if module else (0, 0)
    for obj in imported_objects:
        if obj.parent is None:
            obj.location.x += x
            obj.location.y -= z
    instance = 1000 + number
    transform = 2000 + number
    roots.append(transform)
    scene += f'''--- !u!1001 &{instance}
PrefabInstance:
  m_ObjectHideFlags: 0
  serializedVersion: 2
  m_Modification:
    serializedVersion: 3
    m_TransformParent: {{fileID: 0}}
    m_Modifications:
    - target: {{fileID: 400000, guid: {prefab_guid}, type: 3}}
      propertyPath: m_LocalPosition.x
      value: {x}
      objectReference: {{fileID: 0}}
    - target: {{fileID: 400000, guid: {prefab_guid}, type: 3}}
      propertyPath: m_LocalPosition.z
      value: {-z}
      objectReference: {{fileID: 0}}
    m_RemovedComponents: []
    m_RemovedGameObjects: []
    m_AddedGameObjects: []
    m_AddedComponents: []
  m_SourcePrefab: {{fileID: 100100000, guid: {prefab_guid}, type: 3}}
--- !u!4 &{transform} stripped
Transform:
  m_CorrespondingSourceObject: {{fileID: 400000, guid: {prefab_guid}, type: 3}}
  m_PrefabInstance: {{fileID: {instance}}}
  m_PrefabAsset: {{fileID: 0}}
'''
scene += '--- !u!1660057539 &9223372036854775807\nSceneRoots:\n  m_ObjectHideFlags: 0\n  m_Roots:\n'
scene += ''.join(f'  - {{fileID: {root}}}\n' for root in roots)
scene_path = folder / 'Scenes/CoreWorld.unity'
scene_path.write_text(scene, encoding='utf8')
meta(scene_path, 'DefaultImporter')
# The .blend preserves all generated vertex attributes and geometry immediately.
bpy.ops.wm.save_as_mainfile(filepath=str(repo / 'tmp/CoreWorld-reference.blend'))
print('RVD_REFERENCE_SCENE_EXPORTED')
