param(
    [Parameter(Mandatory)][ValidateSet('Copilot','GLM','Codex','VSCode','Antigravity','SandboxCopilot','SandboxGLM')][string]$Tool,
    [Parameter(Mandatory)][string]$Worktree,
    [switch]$CheckOnly
)
$ErrorActionPreference = 'Stop'
$resolved = (Resolve-Path -LiteralPath $Worktree).Path
$repoRoot = 'C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified'
$top = & git -C $resolved rev-parse --show-toplevel 2>$null
if ($LASTEXITCODE -ne 0) { throw 'The supplied path is not a Git checkout.' }
$top = [IO.Path]::GetFullPath($top)
if ($top.TrimEnd('\') -ieq $repoRoot.TrimEnd('\')) { throw 'Use an isolated worktree, not the shared checkout.' }
$gitDir = & git -C $top rev-parse --absolute-git-dir
$commonDir = & git -C $top rev-parse --path-format=absolute --git-common-dir
if ($LASTEXITCODE -ne 0 -or $gitDir -eq $commonDir) { throw 'Expected a linked Git worktree.' }
$base = & git -C $top rev-parse HEAD
Write-Output "Tool=$Tool Worktree=$top HEAD=$base"
if ($CheckOnly) { return }
Push-Location -LiteralPath $top
try {
    switch ($Tool) {
        'Copilot' { & copilot --model auto --auto-tier efficiency --context default --max-ai-credits 30 --deny-tool 'shell(git push)' --deny-tool 'shell(git commit)' }
        'GLM' { & opencode --model zai-coding-plan/glm-5.3 }
        'Codex' { & codex }
        'VSCode' { & code --new-window $top }
        'Antigravity' { & "$env:LOCALAPPDATA\Programs\Antigravity IDE\bin\antigravity-ide.cmd" --new-window $top }
        'SandboxCopilot' { & "$env:LOCALAPPDATA\DockerSandboxes\bin\sbx.exe" run copilot $top -- --model auto --auto-tier efficiency --max-ai-credits 30 }
        'SandboxGLM' { & "$env:LOCALAPPDATA\DockerSandboxes\bin\sbx.exe" run opencode $top -- --model zai-coding-plan/glm-5.3 }
    }
} finally { Pop-Location }
