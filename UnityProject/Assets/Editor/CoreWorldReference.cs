using System.IO;
using System.Linq;
using Newtonsoft.Json.Linq;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;

namespace Rvd.Authoring
{
    // The mesh table is compiled from the owner's CoreWorld v3 primitives. Each
    // saved mesh, material and prefab can subsequently be edited independently.
    public static class CoreWorldReference
    {
        const string Root = "Assets/CoreWorld";
        static Vector3[] Vectors(JToken source, bool flipZ)
        {
            var values = source.ToObject<float[]>();
            return Enumerable.Range(0, values.Length / 3)
                .Select(i => new Vector3(values[i*3], values[i*3+1], values[i*3+2] * (flipZ ? -1 : 1))).ToArray();
        }
        static T Save<T>(T value, string path) where T : Object
        {
            var existing = AssetDatabase.LoadAssetAtPath<T>(path);
            if (existing == null) { AssetDatabase.CreateAsset(value, path); return value; }
            EditorUtility.CopySerialized(value, existing);
            Object.DestroyImmediate(value);
            EditorUtility.SetDirty(existing);
            return existing;
        }
        [MenuItem("RVD/Build supplied CoreWorld v3")]
        public static void Build()
        {
            Directory.CreateDirectory(CoreWorldAssets.Output);
            foreach (var folder in new[]{"Scenes", "Prefabs", "Meshes", "Materials"})
                Directory.CreateDirectory($"{Root}/{folder}");
            AssetDatabase.Refresh();
            var shader = Shader.Find("RVD/Vertex Metal");
            if (shader == null) throw new System.Exception("The CoreWorld material shader has not compiled.");
            var surface = new Material(shader) { name = "CoreWorld machined surface" };
            surface.SetFloat("_Metallic", .34f);
            surface.SetFloat("_Glossiness", .57f);
            surface = Save(surface, $"{Root}/Materials/CoreWorld reference.mat");
            var design = JObject.Parse(File.ReadAllText($"{Root}/Design/coreworld-reference.json"));
            var entries = JArray.Parse(File.ReadAllText($"{Root}/Design/coreworld-meshes.json"));
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            foreach (var entry in entries)
            {
                var id = entry["id"].Value<string>();
                var mesh = new Mesh { name = "layout-" + id, indexFormat = IndexFormat.UInt32 };
                mesh.vertices = Vectors(entry["positions"], true);
                mesh.normals = Vectors(entry["normals"], true);
                mesh.colors = Vectors(entry["colors"], false).Select(v => new Color(v.x,v.y,v.z,1)).ToArray();
                var uv = entry["uv"].ToObject<float[]>();
                mesh.uv = Enumerable.Range(0,uv.Length/2).Select(i=>new Vector2(uv[i*2],uv[i*2+1])).ToArray();
                var indices = entry["indices"].ToObject<int[]>();
                for (int i=0;i<indices.Length;i+=3) (indices[i+1],indices[i+2])=(indices[i+2],indices[i+1]);
                mesh.triangles = indices;
                mesh.RecalculateBounds();
                mesh = Save(mesh, $"{Root}/Meshes/layout-{id}.asset");
                var source = new GameObject("layout-" + id);
                var assembly = new GameObject("Machined assembly", typeof(MeshFilter), typeof(MeshRenderer));
                assembly.transform.SetParent(source.transform, false);
                assembly.GetComponent<MeshFilter>().sharedMesh = mesh;
                assembly.GetComponent<MeshRenderer>().sharedMaterial = surface;
                var prefab = PrefabUtility.SaveAsPrefabAsset(source, $"{Root}/Prefabs/layout-{id}.prefab");
                Object.DestroyImmediate(source);
                var placed = (GameObject)PrefabUtility.InstantiatePrefab(prefab);
                var module = design["modules"].FirstOrDefault(m => m["id"].Value<string>() == id);
                if (module != null)
                    placed.transform.position = new Vector3(module["x"].Value<float>() * .2f, 0, -module["z"].Value<float>() * .2f);
                CoreWorldGlb.Write(prefab, CoreWorldAssets.Output);
            }
            PlayerSettings.colorSpace = ColorSpace.Linear;
            var camera = new GameObject("Overview", typeof(Camera));
            camera.transform.position = new Vector3(20,24,-32);
            camera.transform.LookAt(new Vector3(0,0,-1));
            camera.GetComponent<Camera>().fieldOfView = 38;
            camera.GetComponent<Camera>().backgroundColor = new Color(.1f,.18f,.23f);
            var sun = new GameObject("Key light", typeof(Light));
            sun.transform.rotation = Quaternion.Euler(42,-30,0);
            var light = sun.GetComponent<Light>();
            light.type = LightType.Directional;
            light.intensity = 2.3f;
            light.shadows = LightShadows.Soft;
            RenderSettings.ambientLight = new Color(.42f,.5f,.58f);
            EditorSceneManager.SaveScene(scene, $"{Root}/Scenes/CoreWorld.unity");
            AssetDatabase.SaveAssets();
            Debug.Log("RVD_COREWORLD_REFERENCE_EXPORTED");
        }
    }
}
