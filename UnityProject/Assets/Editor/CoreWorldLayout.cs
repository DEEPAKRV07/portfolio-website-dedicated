using System;
using System.Collections.Generic;

namespace Rvd.Authoring
{
    // Tool-independent production dimensions in metres (right-handed, Y up).
    public sealed class ModulePart
    {
        public string Name, Surface, Shape;
        public float[] Position, Size;
        public float Yaw, Pitch;
    }
    public sealed class CoreWorldLayout
    {
        readonly List<ModulePart> parts = new List<ModulePart>();
        public static readonly string[] Ids={"carrier","probe","optics","servers","tracking","forge","memory"};
        public static ModulePart[] Describe(string id){
            var design=new CoreWorldLayout();
            switch(id){
                case "carrier":design.Carrier();break;
                case "probe":design.Probe();break;
                case "optics":design.Optics();break;
                case "servers":design.Racks();break;
                case "tracking":design.Arena();break;
                case "forge":design.Forge();break;
                case "memory":design.Memory();break;
                default:throw new ArgumentOutOfRangeException(nameof(id));
            }
            return design.parts.ToArray();
        }
        ModulePart Part(string name,string surface,float x,float y,float z,float w,float h,float d,string shape=null,float yaw=0){
            var part=new ModulePart{Name=name,Surface=surface,Position=new[]{x,y,z},Size=new[]{w,h,d},Shape=shape??"shell",Yaw=yaw};
            parts.Add(part);return part;
        }
        void Rail(float x,float z,float endX,float endZ,float width,string material,float y=.021f) {
            float dx=endX-x,dz=endZ-z;
            Part("Printed trace",material,(x+endX)/2,y,(z+endZ)/2,width,.012f,(float)Math.Sqrt(dx*dx+dz*dz),null,(float)Math.Atan2(dx,dz)*(180f/(float)Math.PI));
        }
        void Carrier() {
            Part("Machined base","Slate",0,-.51f,0,25.8f,.56f,19.4f);
            Part("Interlayer copper","Copper",0,-.247f,0,25.68f,.05f,19.30f);
            Part("Solder mask","Petrol",0,-.11f,0,25.7f,.22f,19.31f);
            for(int k=-11;k<=11;k++) foreach(float z in new[]{-9.55f,9.55f}) Part("Edge contact","Gold",k,.012f,z,.47f,.033f,.52f);
            foreach(float x in new[]{-12.2f,12.2f}) foreach(float z in new[]{-8.9f,8.9f}) {
                Part("Machined ferrule","Titanium",x,.026f,z,.6f,.08f,.6f,"barrel");
                Part("Screw inset","Slate",x,.076f,z,.3f,.03f,.3f,"barrel");
                Part("Driver slot","Petrol",x,.10f,z,.19f,.015f,.036f,null,30);
            }
            for(int i=0;i<7;i++){
                float o=i*.13f;
                Rail(-11.4f,-7.3f+o,6.1f-o,-7.3f+o,.025f,i==3?"Signal":"Copper");
                Rail(6.1f-o,-7.3f+o,9.3f-o,-4.1f+o,.025f,"Copper");
                Rail(9.3f-o,-4.1f+o,9.3f-o,3.6f,.025f,"Copper");
                Rail(-9.6f+o,6.9f,-9.6f+o,1.3f,.025f,"Gold");
                Rail(-9.6f+o,1.3f,-7.5f+o,-.8f,.025f,"Gold");
                Rail(-9.6f+o,6.9f,-8.3f+o,8.2f,.025f,"Gold");
                Rail(-8.3f+o,8.2f,4.1f,8.2f,.025f,"Gold");
            }
            // Service spine with numbered bays, a glazed clerestory and louvred heat exchangers.
            foreach(float x in new[]{-8.0f,0,8.0f}){
                Part("Plinth","Titanium",x,.16f,-8,7.7f,.32f,1.1f);
                Part("Service housing","Ivory",x,.95f,-8,7.5f,1.5f,.8f);
                Part("Recess","Slate",x,1.15f,-7.56f,6.9f,.65f,.08f);
                for(int i=0;i<16;i++)Part("Vent blade","Titanium",x-3.15f+i*.42f,1.15f,-7.46f,.09f,.50f,.17f);
                Part("Service indicator","Signal",x,1.75f,-7.8f,5.5f,.035f,.07f);
            }
            for(int i=0;i<5;i++){
                float x=-11.5f+i*5.75f;
                Part("Ceramic portal","Ivory",x,2.3f,-8.7f,.26f,4.6f,.52f);
                Part("Portal return","Titanium",x,4.54f,-7.15f,.25f,.22f,3.5f);
            }
            Part("Copper soffit","Copper",0,4.52f,-8.68f,23.4f,.19f,.38f);
            // A socketed logic package terminates the central trace field.
            Part("Logic socket","Slate",0,.18f,-1.2f,3.35f,.32f,2.94f);
            Part("Interposer","Gold",0,.375f,-1.2f,3.16f,.09f,2.76f);
            Part("Heat spreader","Titanium",0,.50f,-1.2f,2.85f,.21f,2.46f);
            for(int fin=0;fin<14;fin++)
                Part("Machined cooling fin","Titanium",-1.3f+fin*.20f,.72f,-1.20f,.078f,.32f,2.26f);
            for(int i=0;i<12;i++) foreach(int side in new[]{-1,1}) {
                float lane=(i-5.5f)*.166f;
                Part("Solder pad","Gold",side*1.76f,.073f,-1.20f+lane,.24f,.11f,.072f);
                Rail(side*1.82f,-1.20f+lane,side*(2.35f+i*.085f),-1.20f+lane,.024f,"Copper");
                Rail(side*(2.35f+i*.085f),-1.20f+lane,side*(3.36f+i*.085f),-2.21f+lane,.024f,"Copper");
                Part("Plated via","Gold",side*(3.36f+i*.085f),.033f,-2.21f+lane,.083f,.038f,.083f,"barrel");
            }
            foreach(float x in new[]{-8.9f,-5.9f,5.9f,8.9f}) for(int i=0;i<4;i++){
                float z=-5.6f+i*.24f;
                Part("SMD body","Slate",x,.12f,z,.58f,.21f,.15f);
                foreach(int side in new[]{-1,1}) Part("Tinned terminal","Titanium",x+side*.31f,.11f,z,.075f,.17f,.16f);
            }
        }
        void Socket(float w,float d){
            Part("Insulating shoe","Slate",0,.05f,0,w,.10f,d);
            Part("Machined rim","Titanium",0,.12f,0,w*.98f,.09f,d*.98f);
            Part("Ceramic face","Ivory",0,.18f,0,w*.955f,.06f,d*.95f);
            for(int i=0;i<8;i++) foreach(int side in new[]{-1,1})
                Part("Castellated contact","Gold",-w*.38f+i*w*.108f,.083f,side*d*.5f,.11f,.07f,.21f);
        }
        void Probe(){
            Part("SoC carrier","Slate",0,.26f,0,.77f,.17f,.73f);
            Part("Power bus","Copper",0,.353f,0,.74f,.035f,.69f);
            Part("Ceramic interposer","Ivory",0,.40f,0,.69f,.065f,.64f);
            Part("Die window","Cobalt",0,.46f,0,.34f,.056f,.34f,null,45);
            Part("Core","Signal",0,.496f,0,.18f,.024f,.18f,null,45);
            for(int i=0;i<6;i++)foreach(int side in new[]{-1,1}){
                Part("Cooler lamella","Titanium",side*.27f,.465f,(i-2.5f)*.083f,.11f,.10f,.03f);
                Part("I/O finger","Gold",(i-2.5f)*.106f,.28f,side*.385f,.048f,.06f,.075f);
            }
            Part("Optical interface","Signal",0,.285f,.373f,.32f,.038f,.02f);
        }
        void Optics(){
            Socket(1.65f,1.08f);
            for(int i=0;i<2;i++){
                float x=(i-.5f)*.63f;
                Part("Optical mount","Slate",x,.38f,0,.61f,.41f,.64f);
                var lens=Part("Anodized barrel","Titanium",x,.42f,.30f,.42f,.25f,.42f,"barrel");
                lens.Pitch=-90;
                var glass=Part("Optical coating","Cobalt",x,.42f,.44f,.32f,.036f,.32f,"barrel");
                glass.Pitch=lens.Pitch;
            }
        }
        void Racks(){
            Socket(1.8f,1.05f);
            for(int i=0;i<3;i++){
                float x=(i-1)*.53f, h=.62f+i*.16f;
                Part("Compute blade","Slate",x,.2f+h/2,0,.47f,h,.77f);
                Part("Service lid","Titanium",x,.22f+h,0,.47f,.045f,.76f);
                for(int j=0;j<4;j++) {
                    Part("Removable tray","Petrol",x,.3f+j*.102f,.404f,.39f,.069f,.036f);
                    Part("Link light","Signal",x+.12f,.31f+j*.102f,.427f,.046f,.024f,.012f);
                }
            }
        }
        void Arena(){
            Socket(1.9f,1.26f);
            Part("Turf","Petrol",0,.23f,0,1.72f,.038f,1.08f);
            for(int i=0;i<2;i++) {
                float side=i==0?-1:1;
                Rail(-.79f,side*.46f,.79f,side*.46f,.015f,"Ivory",.255f);
                Rail(side*.79f,-.46f,side*.79f,.46f,.015f,"Ivory",.255f);
                Part("Goal beam","Titanium",side*.78f,.37f,0,.028f,.035f,.37f);
                foreach(float z in new[]{-.17f,.17f})Part("Post","Ivory",side*.78f,.31f,z,.025f,.14f,.025f);
            }
            Rail(0,-.46f,0,.46f,.014f,"Ivory",.255f);
            foreach(float x in new[]{-.48f,-.21f,.21f,.48f})foreach(float z in new[]{-.21f,.15f})Part("Tracked player",x<0?"Copper":"Signal",x,.30f,z,.07f,.10f,.07f,"barrel");
        }
        void Forge(){
            Socket(1.8f,1.15f);
            foreach(float x in new[]{-.63f,.63f}){Part("Test jig","Titanium",x,.59f,0,.14f,.78f,.72f);Part("Test lead","Copper",x,.78f,.36f,.09f,.12f,.04f);}
            Part("Gantry","Slate",0,1.02f,0,1.46f,.15f,.69f);
            Part("Device cradle","Cobalt",0,.34f,0,.69f,.19f,.54f);
            Part("Logic package","Gold",0,.46f,0,.39f,.055f,.32f);
        }
        void Memory(){
            Socket(1.72f,1.06f);
            for(int i=0;i<4;i++){
                float x=(i-1.5f)*.36f;
                Part("DIMM blade","Petrol",x,.57f,0,.07f,.69f,.77f);
                Part("Extractor","Copper",x,.94f,0,.11f,.063f,.82f);
                for(int j=0;j<3;j++)Part("Memory die","Slate",x+.06f,.60f,(j-1)*.23f,.051f,.30f,.16f);
            }
        }
    }
}
