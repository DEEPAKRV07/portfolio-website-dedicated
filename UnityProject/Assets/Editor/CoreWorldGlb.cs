using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using UnityEditor;
using UnityEngine;

namespace Rvd.Authoring
{
    // The collection uses untextured metallic/roughness materials and rigid transforms.
    // Unsupported edits fail explicitly. Shared source meshes retain one set of accessors.
    internal sealed class CoreWorldGlb
    {
        readonly MemoryStream binary=new();
        readonly JArray views=new(), accessors=new(), nodes=new(), meshes=new(), materials=new(), animations=new();
        readonly Dictionary<Mesh,JObject> attributes=new();
        readonly Dictionary<(Mesh,Material),int> meshIds=new();
        readonly Dictionary<Material,int> matIds=new();
        static JArray Vec(Vector3 p) => new(p.x,p.y,-p.z);
        static JArray ColorArray(Color c) => new(c.r,c.g,c.b,c.a);
        int Access(byte[] bytes,int componentType,int count,string type,float[] min=null,float[] max=null){
            while(binary.Position%4!=0)binary.WriteByte(0);
            views.Add(new JObject{["buffer"]=0,["byteOffset"]=binary.Position,["byteLength"]=bytes.Length});
            binary.Write(bytes,0,bytes.Length);
            var a=new JObject{["bufferView"]=views.Count-1,["componentType"]=componentType,["count"]=count,["type"]=type};
            if(min!=null){a["min"]=new JArray(min);a["max"]=new JArray(max);}
            accessors.Add(a);return accessors.Count-1;
        }
        int Floats(float[] data,int size,string type,float[] min=null,float[] max=null){
            byte[] bytes=new byte[data.Length*4];Buffer.BlockCopy(data,0,bytes,0,bytes.Length);
            return Access(bytes,5126,data.Length/size,type,min,max);
        }
        int MaterialId(Material m){
            if(matIds.TryGetValue(m,out int found))return found;
            if((m.shader.name!="Standard" && m.shader.name!="RVD/Vertex Metal") || (m.HasProperty("_MainTex") && m.mainTexture!=null))
                throw new InvalidDataException("Use an untextured Standard or RVD vertex material: "+m.name);
            var color=m.color.linear;
            var value=new JObject{["name"]=m.name,["pbrMetallicRoughness"]=new JObject{
                ["baseColorFactor"]=ColorArray(color),["metallicFactor"]=m.GetFloat("_Metallic"),
                ["roughnessFactor"]=Mathf.Max(.08f,1-m.GetFloat("_Glossiness"))}};
            if(m.IsKeywordEnabled("_EMISSION")){var e=m.GetColor("_EmissionColor").linear;value["emissiveFactor"]=new JArray(e.r,e.g,e.b);}
            materials.Add(value);return matIds[m]=materials.Count-1;
        }
        int MeshId(Mesh mesh,Material material){
            var key=(mesh,material);
            if(meshIds.TryGetValue(key,out int found))return found;
            if(mesh.subMeshCount!=1)throw new InvalidDataException("Use one material per editable mesh object: "+mesh.name);
            if(!attributes.TryGetValue(mesh,out var primitive)){
                var p=mesh.vertices;var n=mesh.normals;var uv=mesh.uv;
                if(n.Length!=p.Length||uv.Length!=p.Length)throw new InvalidDataException("Missing normals or UVs on "+mesh.name);
                var bound=mesh.bounds;
                int pos=Floats(p.SelectMany(v=>new[]{v.x,v.y,-v.z}).ToArray(),3,"VEC3",
                    new[]{bound.min.x,bound.min.y,-bound.max.z},new[]{bound.max.x,bound.max.y,-bound.min.z});
                int norm=Floats(n.SelectMany(v=>new[]{v.x,v.y,-v.z}).ToArray(),3,"VEC3");
                int tex=Floats(uv.SelectMany(v=>new[]{v.x,1-v.y}).ToArray(),2,"VEC2");
                int[] indices=mesh.triangles;
                for(int i=0;i<indices.Length;i+=3)(indices[i+1],indices[i+2])=(indices[i+2],indices[i+1]);
                var wide=indices.Select(i=>checked((uint)i)).ToArray();
                byte[] bytes=new byte[wide.Length*4];Buffer.BlockCopy(wide,0,bytes,0,bytes.Length);
                int ix=Access(bytes,5125,wide.Length,"SCALAR");
                primitive=new JObject{["attributes"]=new JObject{["POSITION"]=pos,["NORMAL"]=norm,["TEXCOORD_0"]=tex},["indices"]=ix};
                if(mesh.colors.Length == mesh.vertexCount)
                    primitive["attributes"]["COLOR_0"] = Floats(mesh.colors.SelectMany(c=>new[]{c.r,c.g,c.b,c.a}).ToArray(),4,"VEC4");
                attributes.Add(mesh,primitive);
            }
            var prim=(JObject)primitive.DeepClone();prim["material"]=MaterialId(material);
            meshes.Add(new JObject{["name"]=mesh.name+" / "+material.name,["primitives"]=new JArray(prim)});
            return meshIds[key]=meshes.Count-1;
        }
        int Node(Transform t){
            var r=t.localRotation;var s=t.localScale;
            var n=new JObject{["name"]=t.name,["translation"]=Vec(t.localPosition),["rotation"]=new JArray(-r.x,-r.y,r.z,r.w),["scale"]=new JArray(s.x,s.y,s.z)};
            int index=nodes.Count; nodes.Add(n);
            var filter=t.GetComponent<MeshFilter>();
            if(filter!=null)n["mesh"]=MeshId(filter.sharedMesh,t.GetComponent<MeshRenderer>().sharedMaterial);
            var kids=new JArray();foreach(Transform child in t)kids.Add(Node(child));
            if(kids.Count>0)n["children"]=kids;
            return index;
        }
        void Suspension(){
            var clip=AssetDatabase.LoadAssetAtPath<AnimationClip>(CoreWorldAssets.Root+"/Animations/Probe suspension.anim");
            var curve=AnimationUtility.GetEditorCurve(clip,EditorCurveBinding.FloatCurve("",typeof(Transform),"localPosition.y"));
            var times=Enumerable.Range(0,49).Select(i=>i*clip.length/48).ToArray();
            int input=Floats(times,1,"SCALAR",new[]{0f},new[]{clip.length});
            int output=Floats(times.SelectMany(t=>new[]{0f,curve.Evaluate(t),0f}).ToArray(),3,"VEC3");
            animations.Add(new JObject{["name"]=clip.name,["samplers"]=new JArray(new JObject{["input"]=input,["output"]=output,["interpolation"]="LINEAR"}),
                ["channels"]=new JArray(new JObject{["sampler"]=0,["target"]=new JObject{["node"]=0,["path"]="translation"}})});
        }
        void Save(GameObject prefab,string directory){
            Node(prefab.transform);
            if(prefab.name=="probe")Suspension();
            var json=new JObject{["asset"]=new JObject{["version"]="2.0",["generator"]="RVD Unity asset pipeline"},["scene"]=0,
                ["scenes"]=new JArray(new JObject{["nodes"]=new JArray(0)}),["nodes"]=nodes,["meshes"]=meshes,["materials"]=materials,
                ["accessors"]=accessors,["bufferViews"]=views,["buffers"]=new JArray(new JObject{["byteLength"]=binary.Length})};
            if(animations.Count>0)json["animations"]=animations;
            byte[] header=Encoding.UTF8.GetBytes(json.ToString(Formatting.None));
            int j=(header.Length+3)&~3, b=((int)binary.Length+3)&~3;
            using var w=new BinaryWriter(File.Create(Path.Combine(directory,prefab.name+".glb")));
            w.Write(0x46546C67);w.Write(2);w.Write(28+j+b);w.Write(j);w.Write(0x4E4F534A);w.Write(header);
            for(int i=header.Length;i<j;i++)w.Write((byte)32);
            w.Write(b);w.Write(0x004E4942);w.Write(binary.ToArray());for(long i=binary.Length;i<b;i++)w.Write((byte)0);
        }
        internal static void Write(GameObject prefab,string directory){new CoreWorldGlb().Save(prefab,directory);}
    }
}
