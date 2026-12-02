param([string]$UnityData = 'C:/Program Files/Unity/Hub/Editor/6000.3.23f1/Editor/Data')
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$references = @(
    Get-ChildItem -LiteralPath (Join-Path $UnityData 'UnityReferenceAssemblies/unity-4.8-api') -Filter '*.dll'
    Get-ChildItem -LiteralPath (Join-Path $UnityData 'UnityReferenceAssemblies/unity-4.8-api/Facades') -Filter '*.dll'
    Get-ChildItem -LiteralPath (Join-Path $UnityData 'Managed/UnityEngine') -Filter '*.dll'
    Get-Item -LiteralPath (Join-Path $UnityData 'Managed/UnityEditor.dll'), (Join-Path $UnityData 'Managed/Newtonsoft.Json.dll')
)
$arguments = @('-nologo','-target:library','-langversion:latest','-nostdlib','-out:"' + (Join-Path $repo 'tmp/CoreWorld.Authoring.dll') + '"')
$arguments += $references | ForEach-Object { '-r:"' + $_.FullName + '"' }
$arguments += Get-ChildItem -LiteralPath (Join-Path $repo 'UnityProject/Assets/Editor') -Filter '*.cs' | ForEach-Object { '"' + $_.FullName + '"' }
$response = Join-Path $repo 'tmp/unity-compile.rsp'
[IO.File]::WriteAllLines($response, $arguments)
& (Join-Path $UnityData 'NetCoreRuntime/dotnet.exe') (Join-Path $UnityData 'DotNetSdkRoslyn/csc.dll') ('@' + $response)
if ($LASTEXITCODE -ne 0) { throw 'Unity authoring source compilation failed.' }
Write-Output 'Unity authoring C# source compiled against the installed Editor API.'
