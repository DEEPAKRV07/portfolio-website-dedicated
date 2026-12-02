Shader "RVD/Vertex Metal" {
    Properties {
        _Color ("Tint", Color) = (1,1,1,1)
        _Metallic ("Metallic", Range(0,1)) = 0.34
        _Glossiness ("Smoothness", Range(0,1)) = 0.57
    }
    SubShader {
        Tags { "RenderType"="Opaque" }
        LOD 200
        CGPROGRAM
        #pragma surface surf Standard fullforwardshadows
        #pragma target 3.0
        struct Input { float4 color : COLOR; };
        fixed4 _Color;
        half _Metallic;
        half _Glossiness;
        void surf(Input input, inout SurfaceOutputStandard output) {
            output.Albedo = input.color.rgb * _Color.rgb;
            output.Metallic = _Metallic;
            output.Smoothness = _Glossiness;
            output.Alpha = 1;
        }
        ENDCG
    }
    FallBack "Diffuse"
}
