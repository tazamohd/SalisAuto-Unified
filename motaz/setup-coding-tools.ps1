$ErrorActionPreference = 'Stop'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
function Update-Config([string]$Path, [hashtable]$Changes) {
    $cfg = @{}
    if (Test-Path -LiteralPath $Path) {
        $cfg = Get-Content -LiteralPath $Path -Raw | ConvertFrom-Json -AsHashtable
        Copy-Item -LiteralPath $Path -Destination "$Path.before-cost-routing-$stamp"
    }
    foreach ($key in $Changes.Keys) { $cfg[$key] = $Changes[$key] }
    [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($Path)) | Out-Null
    [IO.File]::WriteAllText($Path, ($cfg | ConvertTo-Json -Depth 100), [Text.UTF8Encoding]::new($false))
    Write-Output "Updated $Path; prior configuration preserved if present."
}
Update-Config "$env:USERPROFILE\.config\opencode\opencode.jsonc" @{
    model = 'zai-coding-plan/glm-5.3'
    small_model = 'zai-coding-plan/glm-5.3-flash'
    share = 'disabled'
}
Update-Config "$env:USERPROFILE\.copilot\config.json" @{
    model = 'auto'
    autoTier = 'efficiency'
    contextTier = 'default'
}
Update-Config "$env:APPDATA\Code\User\settings.json" @{
    'chat.disableAIFeatures' = $false
    'git.enableSmartCommit' = $false
    'git.confirmSync' = $true
}
Update-Config "$env:APPDATA\Antigravity\User\settings.json" @{
    'antigravity.persistentLanguageServer' = $false
    'git.enableSmartCommit' = $false
    'git.confirmSync' = $true
}
