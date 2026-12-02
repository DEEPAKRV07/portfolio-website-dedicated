using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;
using Object = UnityEngine.Object;

namespace Rvd.Authoring
{
    // Positions are specified in exported world metres. Unity looks down +Z, glTF down -Z.
    internal static class CoreWorldAssets
    {
        static readonly Dictionary<string, Material> surfaces = new();
        static readonly Dictionary<string, GameObject> prefabs = new();
        static Transform parent;
        static Mesh block, drum;
        internal const string Root = "Assets/CoreWorld";
        internal static string Output => Path.GetFullPath(Path.Combine(Application.dataPath, "../../public/coreworld"));
        internal static Vector3 Position(float x, float y, float z) => new(x, y, -z);

        static T Save<T>(T value, string path) where T : Object
        {
            var existing = AssetDatabase.LoadAssetAtPath<T>(path);
            if (existing == null) { AssetDatabase.CreateAsset(value, path); return value; }
            EditorUtility.CopySerialized(value, existing);
            Object.DestroyImmediate(value);
            EditorUtility.SetDirty(existing);
            return existing;
        }
        static void Surface(string name, string hex, float metal, float gloss)
        {
            var material = new Material(Shader.Find("Standard")) { name = name };
            ColorUtility.TryParseHtmlString("#" + hex, out var color);
            material.color = color;
            material.SetFloat("_Metallic", metal);
            material.SetFloat("_Glossiness", gloss);
            if (name == "Signal") {
                material.EnableKeyword("_EMISSION");
                material.SetColor("_EmissionColor", color * .65f);
            }
            surfaces[name] = Save(material, $"{Root}/Materials/{name}.mat");
        }

        // Two chamfer rings and flat face normals keep milled edges readable at phone resolution.
        static Mesh Shell(string name, int sides, bool rectangular)
        {
            var vertices = new List<Vector3>();
            var uv = new List<Vector2>();
            var triangles = new List<int>();
            var corners = new List<Vector2>();
            if (rectangular) corners.AddRange(new[]{new Vector2(-.44f,-.5f),new Vector2(.44f,-.5f),new Vector2(.5f,-.44f),new Vector2(.5f,.44f),new Vector2(.44f,.5f),new Vector2(-.44f,.5f),new Vector2(-.5f,.44f),new Vector2(-.5f,-.44f)});
            else for (int i=0;i<sides;i++) { float a=i*Mathf.PI*2/sides; corners.Add(new Vector2(Mathf.Cos(a), Mathf.Sin(a))*.5f); }
            Vector3 At(int i,float y,float scale) => new(corners[i].x*scale,y,corners[i].y*scale);
            void Face(Vector3 a, Vector3 b, Vector3 c, Vector3? d=null) {
                int i=vertices.Count;
                vertices.AddRange(new[]{a,b,c}); uv.AddRange(new[]{Vector2.zero,Vector2.up,Vector2.one});
                triangles.AddRange(new[]{i,i+1,i+2});
                if(d.HasValue){vertices.Add(d.Value);uv.Add(Vector2.right);triangles.AddRange(new[]{i,i+2,i+3});}
            }
            for(int i=0;i<corners.Count;i++){
                int j=(i+1)%corners.Count;
                Face(At(i,-.5f,.96f),At(i,-.42f,1),At(j,-.42f,1),At(j,-.5f,.96f));
                Face(At(i,-.42f,1),At(i,.42f,1),At(j,.42f,1),At(j,-.42f,1));
                Face(At(i,.42f,1),At(i,.5f,.96f),At(j,.5f,.96f),At(j,.42f,1));
                Face(new Vector3(0,.5f,0),At(j,.5f,.96f),At(i,.5f,.96f));
                Face(new Vector3(0,-.5f,0),At(i,-.5f,.96f),At(j,-.5f,.96f));
            }
            var mesh=new Mesh{name=name};
            mesh.SetVertices(vertices);mesh.SetUVs(0,uv);mesh.SetTriangles(triangles,0);mesh.RecalculateNormals();mesh.RecalculateBounds();
            return Save(mesh,$"{Root}/Meshes/{name}.asset");
        }
        static GameObject Part(string name, string surface, float x,float y,float z,float w,float h,float d, Mesh mesh=null,float yaw=0) {
            var go = new GameObject(name, typeof(MeshFilter),typeof(MeshRenderer));
            go.transform.SetParent(parent,false);go.transform.localPosition=Position(x,y,z);
            go.transform.localRotation=Quaternion.Euler(0,-yaw,0);go.transform.localScale=new Vector3(w,h,d);
            go.GetComponent<MeshFilter>().sharedMesh=mesh ?? block;
            go.GetComponent<MeshRenderer>().sharedMaterial=surfaces[surface];
            return go;
        }
        static void Prefab(string id) {
            var root=new GameObject(id); parent=root.transform;
            foreach(var spec in CoreWorldLayout.Describe(id)){
                var p=spec.Position;var size=spec.Size;
                var part=Part(spec.Name,spec.Surface,p[0],p[1],p[2],size[0],size[1],size[2],spec.Shape=="barrel"?drum:block,spec.Yaw);
                part.transform.localRotation=Quaternion.Euler(spec.Pitch,-spec.Yaw,0);
            }
            prefabs[id]=PrefabUtility.SaveAsPrefabAsset(root,$"{Root}/Prefabs/{id}.prefab");
            Object.DestroyImmediate(root);
        }
        internal static void Produce() {
            foreach(string dir in new[]{"Scenes","Prefabs","Materials","Meshes","Animations"})
                Directory.CreateDirectory($"{Root}/{dir}");
            AssetDatabase.Refresh();
            Surface("Ivory","DAD4BF",.08f,.47f);Surface("Slate","253341",.45f,.62f);Surface("Titanium","91A4AB",.79f,.53f);
            Surface("Petrol","28525A",.28f,.45f);Surface("Copper","BF7951",.71f,.61f);Surface("Gold","DAB67D",.7f,.66f);
            Surface("Signal","71DFC5",.18f,.65f);Surface("Cobalt","345D98",.50f,.71f);
            block=Shell("Milled rectangular shell",8,true);drum=Shell("Turned barrel",24,false);
            foreach(string id in CoreWorldLayout.Ids) Prefab(id);
            var clip=new AnimationClip{name="Probe suspension",wrapMode=WrapMode.Loop};
            AnimationUtility.SetEditorCurve(clip,EditorCurveBinding.FloatCurve("",typeof(Transform),"localPosition.y"),
                AnimationCurve.EaseInOut(0,0,1,.043f));
            var curve=AnimationUtility.GetEditorCurve(clip,EditorCurveBinding.FloatCurve("",typeof(Transform),"localPosition.y"));
            curve.AddKey(2,0);AnimationUtility.SetEditorCurve(clip,EditorCurveBinding.FloatCurve("",typeof(Transform),"localPosition.y"),curve);
            var loop=AnimationUtility.GetAnimationClipSettings(clip);loop.loopTime=true;AnimationUtility.SetAnimationClipSettings(clip,loop);
            Save(clip,$"{Root}/Animations/Probe suspension.anim");
            var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
            void Place(string id,float x,float y,float z){
                var go=(GameObject)PrefabUtility.InstantiatePrefab(prefabs[id]);go.transform.position=Position(x,y,z);
            }
            Place("carrier",0,0,0);Place("probe",2.25f,0,5.5f);Place("optics",-5.8f,0,3.2f);
            Place("servers",7.6f,0,0);Place("tracking",-7.2f,0,-.5f);Place("forge",6,0,-5.3f);Place("memory",5.8f,0,3.2f);
            var camera=new GameObject("Overview",typeof(Camera));camera.transform.position=Position(17,20,32);camera.transform.LookAt(Vector3.zero);
            camera.GetComponent<Camera>().fieldOfView=38;
            var sun=new GameObject("Warm key",typeof(Light));var light=sun.GetComponent<Light>();light.type=LightType.Directional;
            light.intensity=1.75f;light.color=new Color(1,.89f,.75f);light.shadows=LightShadows.Soft;sun.transform.rotation=Quaternion.Euler(48,-32,0);
            RenderSettings.ambientLight=new Color(.55f,.63f,.68f);
            EditorSceneManager.SaveScene(scene,$"{Root}/Scenes/CoreWorld.unity");
            AssetDatabase.SaveAssets();
            Export();
        }
        [MenuItem("RVD/Rebuild default authored collection")]
        public static void Build() { CoreWorldReference.Build(); }
        [MenuItem("RVD/Export saved prefabs to portfolio")]
        public static void Export(){
            Directory.CreateDirectory(Output);
            foreach(string guid in AssetDatabase.FindAssets("t:Prefab",new[]{$"{Root}/Prefabs"})){
                var prefab=AssetDatabase.LoadAssetAtPath<GameObject>(AssetDatabase.GUIDToAssetPath(guid));
                CoreWorldGlb.Write(prefab,Output);
            }
            Debug.Log("RVD_EXPORT_COMPLETE " + Output);
        }
    }
}
