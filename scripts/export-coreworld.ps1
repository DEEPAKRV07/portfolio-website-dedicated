param(
    [string]$Blender = "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe"
)
$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
Push-Location $repo
try {
    Add-Type -Path (Resolve-Path "UnityProject/Assets/Editor/CoreWorldLayout.cs")
    $collection = [ordered]@{}
    foreach ($id in [Rvd.Authoring.CoreWorldLayout]::Ids) {
        $collection[$id] = [Rvd.Authoring.CoreWorldLayout]::Describe($id)
    }
    [IO.Directory]::CreateDirectory((Join-Path $repo "tmp")) | Out-Null
    $design = Join-Path $repo "tmp/coreworld-parts.json"
    [IO.File]::WriteAllText($design, ($collection | ConvertTo-Json -Depth 7))
    & $Blender --background --factory-startup --python-exit-code 1 --python scripts/coreworld_blender.py -- $repo $design
    if ($LASTEXITCODE -ne 0) { throw "Blender export failed with exit code $LASTEXITCODE" }
} finally { Pop-Location }
