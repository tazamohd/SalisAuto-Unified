param(
    [ValidateSet('Initialize','Monitor','Status','RecordQuota','RecordUsage')][string]$Action = 'Monitor',
    [ValidateSet('Codex','Claude','Copilot','GLM','OpenCodeGo','CommandCode','MiniMax','BytePlus','Kimi')][string]$Provider = 'Codex',
    [ValidateRange(0,100)][double]$UsedPercent = 0,
    [string]$Evidence = '',
    [string]$Module = '',
    [string]$ReceiptPath = ''
)
$ErrorActionPreference = 'Stop'
if($Action -eq 'Monitor' -and $Module){throw 'Use Status for filtered module views; Monitor must retain full coverage.'}
$root = $PSScriptRoot
$stateDir = Join-Path $root 'conductor-state'
[IO.Directory]::CreateDirectory($stateDir) | Out-Null
$statePath = Join-Path $stateDir 'state.json'
$lockPath = Join-Path $stateDir 'coordinator.lock'
$lock = $null
function Save-Json([string]$Path, $Value) {
    $temporary = "$Path.new"
    [IO.File]::WriteAllText($temporary, ($Value | ConvertTo-Json -Depth 40), [Text.UTF8Encoding]::new($false))
    [IO.File]::Move($temporary, $Path, $true)
}
function Canonical-Json($Value) {
    if ($Value -is [System.Collections.IDictionary]) {
        $pairs = @($Value.Keys | Sort-Object | ForEach-Object {
            ($_ | ConvertTo-Json -Compress) + ':' + (Canonical-Json $Value[$_])
        })
        return '{' + ($pairs -join ',') + '}'
    }
    if ($Value -is [System.Collections.IEnumerable] -and $Value -isnot [string]) {
        return '[' + (@($Value | ForEach-Object { Canonical-Json $_ }) -join ',') + ']'
    }
    return ConvertTo-Json -InputObject $Value -Compress -Depth 40
}
function Task-Module([int]$Number) {
    if ($Number -le 8) { return 'devices-and-coordination' }
    if ($Number -le 16) { return 'integration-and-validation' }
    if ($Number -le 24) { return 'platform-and-security' }
    if ($Number -le 32) { return 'customer-and-garage' }
    if ($Number -le 38) { return 'supplier-and-erp' }
    if ($Number -le 46) { return 'providers-and-operations' }
    return 'certification-and-pilot'
}
function Preferred-Provider([string]$Owner) {
    if ($Owner -match '^H/') { return 'Human' }
    if ($Owner -match '^S/') { return 'Claude' }
    if ($Owner -match '^C/') { return 'Codex' }
    if ($Owner -match '^Q/') { return 'GLM' }
    if ($Owner -match '^F/') { return 'Antigravity' }
    return 'Copilot'
}
try {
    $lock = [IO.File]::Open($lockPath, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
    if ($Action -eq 'Initialize') {
        if (Test-Path -LiteralPath $statePath) { throw 'State already exists; initialization refuses to overwrite it.' }
        $tasks = @()
        foreach ($line in Get-Content -LiteralPath (Join-Path $root 'MVP_TWO_DEVICE_EXECUTION_PLAN.md')) {
            if ($line -notmatch '^\| (T\d{2}) \|') { continue }
            $parts = $line.Split('|')
            $id = $parts[1].Trim()
            $dependencyText = $parts[4].Trim()
            $expanded = [regex]::Replace($dependencyText, 'T(\d{2})-T?(\d{2})', {
                param($match)
                (([int]$match.Groups[1].Value)..([int]$match.Groups[2].Value) | ForEach-Object { 'T{0:D2}' -f $_ }) -join ','
            })
            $dependencies = @([regex]::Matches($expanded, 'T\d{2}') | ForEach-Object { $_.Value } | Sort-Object -Unique)
            $owner = $parts[3].Trim()
            $tasks += [ordered]@{
                id=$id; title=$parts[2].Trim(); module=(Task-Module ([int]$id.Substring(1)))
                owner=$owner; preferredProvider=(Preferred-Provider $owner)
                dependencies=$dependencies; acceptance=$parts[5].Trim(); status='pending'
                worktree=$null; baseSha=$null; writableFiles=@(); receipt=$null
            }
        }
        if ($tasks.Count -ne 54) { throw "Expected 54 product tasks, found $($tasks.Count)." }
        $ids = @($tasks | ForEach-Object { $_.id })
        foreach ($task in $tasks) {
            foreach ($dependency in $task.dependencies) {
                if ($dependency -notin $ids -or $dependency -eq $task.id) { throw "Invalid dependency for $($task.id)." }
            }
        }
        $quota = @{}
        foreach ($name in @('Codex','Claude','Copilot','GLM','OpenCodeGo','CommandCode','MiniMax','BytePlus','Kimi')) {
            $quota[$name]=@{usedPercent=$null; observedAt=$null; evidence=$null; source='unknown'}
        }
        $state = [ordered]@{
            version=1; createdAt=[DateTime]::UtcNow.ToString('o'); tasks=$tasks; quotas=$quota
            policy=@{automaticWorkerLaunch=$false; automaticCommit=$false; automaticPush=$false; automaticMerge=$false
                softLimitPercent=70; hardLimitPercent=85; quotaFreshnessHours=6
                claudeRole='specialist-review'; codexRole='single-conductor'; maxHeavyJobsPerDevice=1}
            devices=@{A=@{verified=$false; role='control-and-integration'};B=@{verified=$false;role='independent-qa';ramGBReported=32}}
        }
        Save-Json $statePath $state
        "Initialized 54 tasks. Assigned roles are proposals; no worker launched."
    }
    if (-not (Test-Path -LiteralPath $statePath)) { throw 'Run Initialize first.' }
    $state = Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json -AsHashtable
    $usagePath=Join-Path $stateDir 'usage.json'
    $usage=if(Test-Path -LiteralPath $usagePath){@(Get-Content -LiteralPath $usagePath -Raw|ConvertFrom-Json -AsHashtable)}else{@()}
    if($Action -eq 'RecordUsage') {
        if(-not $ReceiptPath -or [IO.Path]::GetExtension($ReceiptPath) -ne '.json'){throw 'Provide a redacted JSON usage receipt.'}
        $receipt=Get-Content -LiteralPath $ReceiptPath -Raw|ConvertFrom-Json -AsHashtable
        foreach($required in @('provider','module','task','runId','evidence')) {
            if(-not $receipt[$required]){throw "Receipt missing $required."}
        }
        if($receipt.provider -notin $state.quotas.Keys){throw 'Unknown provider.'}
        if($receipt.task -notin @($state.tasks.id)){throw 'Unknown task.'}
        $receiptHash=(Get-FileHash -LiteralPath $ReceiptPath -Algorithm SHA256).Hash
        if(@($usage|Where-Object {$_.runId -eq $receipt.runId}).Count){throw 'Duplicate runId; usage would be double-counted.'}
        foreach($metric in @('totalTokens','aiCredits','costUsd')) {
            if($receipt.ContainsKey($metric) -and $null -ne $receipt[$metric] -and
                ($receipt[$metric] -isnot [ValueType] -or [double]$receipt[$metric] -lt 0)){throw "Invalid $metric."}
        }
        $usage+=@{provider=$receipt.provider;module=$receipt.module;task=$receipt.task;runId=$receipt.runId
            totalTokens=$receipt.totalTokens;aiCredits=$receipt.aiCredits;costUsd=$receipt.costUsd
            evidence=$receipt.evidence;receiptHash=$receiptHash;at=[DateTime]::UtcNow.ToString('o')}
        Save-Json $usagePath @($usage)
    }
    if ($Action -eq 'RecordQuota') {
        if (-not $PSBoundParameters.ContainsKey('UsedPercent') -or [string]::IsNullOrWhiteSpace($Evidence)) {
            throw 'Quota updates require an explicit percentage and evidence reference.'
        }
        $state.quotas[$Provider]=@{usedPercent=$UsedPercent;observedAt=[DateTime]::UtcNow.ToString('o');evidence=$Evidence;source='operator-or-tool-receipt'}
        Save-Json $statePath $state
    }
    $done = @($state.tasks | Where-Object {$_.status -eq 'complete'} | ForEach-Object {$_.id})
    $ready = @($state.tasks | Where-Object {
        $_.status -eq 'pending' -and @($_.dependencies | Where-Object {$_ -notin $done}).Count -eq 0
    })
    $moduleSummary = @($state.tasks | Group-Object module | ForEach-Object {
        @{module=$_.Name;total=$_.Count;complete=@($_.Group|Where-Object {$_.status -eq 'complete'}).Count
            blocked=@($_.Group|Where-Object {$_.status -eq 'blocked'}).Count
            proposedProviders=@($_.Group.preferredProvider|Sort-Object -Unique)}
    })
    $budgetSummary = @($state.quotas.Keys | Sort-Object | ForEach-Object {
        $name=$_; $quota=$state.quotas[$name]; $mode='unknown-no-unattended-dispatch'
        if ($null -ne $quota.usedPercent -and $quota.observedAt) {
            $observed=if($quota.observedAt -is [DateTime]){$quota.observedAt.ToUniversalTime()}else{
                [DateTimeOffset]::Parse($quota.observedAt,[Globalization.CultureInfo]::InvariantCulture).UtcDateTime
            }
            $age=([DateTime]::UtcNow-$observed).TotalHours
            if ($age -ge $state.policy.quotaFreshnessHours) { $mode='stale-refresh-required' }
            elseif ($quota.usedPercent -ge $state.policy.hardLimitPercent) { $mode='stop-new-model-work' }
            elseif ($quota.usedPercent -ge $state.policy.softLimitPercent) { $mode='limited-coordination-or-specialist-review' }
            else { $mode='within-observed-budget' }
        }
        @{provider=$name;usedPercent=$quota.usedPercent;mode=$mode;observedAt=$quota.observedAt}
    })
    $sourceRoot='C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified'
    $head = & git -C $sourceRoot rev-parse HEAD 2>$null
    if ($LASTEXITCODE -ne 0) { $head='UNAVAILABLE' }
    $artifactHashes=@{}
    foreach($relative in @('project-control/RELEASE_GATES.json','project-control/STATUS.json','project-control/GOLDEN_PATHS.json','project-control/DEFECTS.json','project-control/SECRET_ROTATION_LOG.json')) {
        $path=Join-Path $sourceRoot $relative
        $artifactHashes[$relative]=if(Test-Path -LiteralPath $path){(Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash}else{'MISSING'}
    }
    $catalog=@()
    $catalogPath=Join-Path $sourceRoot 'project-control/CAPABILITY_REGISTRY.json'
    if(Test-Path -LiteralPath $catalogPath) {
        $registry=Get-Content -LiteralPath $catalogPath -Raw|ConvertFrom-Json -AsHashtable
        $catalog=@($registry.capabilities|ForEach-Object {
            $cap=$_; $records=@($usage|Where-Object {$_.module -eq $cap.id -or $_.module -in @($cap.modules)})
            @{id=$cap.id;name=$cap.name;modules=@($cap.modules);screenCount=$cap.screenCount;endpointCount=$cap.endpointCount
                usageReceiptCount=$records.Count
                recordedTokens=if(@($records|Where-Object {$null -ne $_.totalTokens}).Count){($records|Measure-Object totalTokens -Sum).Sum}else{$null}
                providerUsage=@($records|Group-Object provider|ForEach-Object {
                    $group=$_.Group
                    @{provider=$_.Name;receipts=$_.Count
                        tokens=if(@($group|Where-Object {$null -ne $_.totalTokens}).Count){($group|Measure-Object totalTokens -Sum).Sum}else{$null}
                        aiCredits=if(@($group|Where-Object {$null -ne $_.aiCredits}).Count){($group|Measure-Object aiCredits -Sum).Sum}else{$null}
                        costUsd=if(@($group|Where-Object {$null -ne $_.costUsd}).Count){($group|Measure-Object costUsd -Sum).Sum}else{$null}}
                })
                coverage='registry-inventory-not-implementation-certification'}
        })
    }
    $gateSummary=$null
    $gatesPath=Join-Path $sourceRoot 'project-control/RELEASE_GATES.json'
    if(Test-Path -LiteralPath $gatesPath) {
        $gates=Get-Content -LiteralPath $gatesPath -Raw|ConvertFrom-Json -AsHashtable
        $gateSummary=@{generatedAt=$gates.generatedAt;summary=$gates.summary;certifiableClaim=$gates.certifiable;verification='checked-in-artifact-only'}
    }
    $snapshot=[ordered]@{
        head=$head; modules=$moduleSummary; capabilityCatalog=$catalog; budgets=$budgetSummary
        usageReceiptCount=$usage.Count;gateArtifact=$gateSummary;artifactHashes=$artifactHashes
        readyAssignments=@($ready|ForEach-Object {@{task=$_.id;owner=$_.owner;provider=$_.preferredProvider;module=$_.module;state='proposed-not-running'}})
        automaticWorkerLaunch=$state.policy.automaticWorkerLaunch
        certification='NOT_CERTIFIABLE_UNTIL_REVIEWED_CANDIDATE_EVIDENCE'
    }
    if($Module){$snapshot.modules=@($moduleSummary|Where-Object {$_.module -eq $Module})}
    if($Action -eq 'Monitor') {
        $reportPath=Join-Path $stateDir 'snapshot.json'
        $old=if(Test-Path -LiteralPath $reportPath){Get-Content -LiteralPath $reportPath -Raw|ConvertFrom-Json -AsHashtable}else{$null}
        $changed=$null -eq $old -or (Canonical-Json $old) -ne (Canonical-Json $snapshot)
        Save-Json $reportPath $snapshot
        if($changed){[IO.File]::AppendAllText((Join-Path $stateDir 'events.jsonl'), (@{at=[DateTime]::UtcNow.ToString('o');kind='snapshot-changed';head=$head}|ConvertTo-Json -Compress)+[Environment]::NewLine)}
        [ordered]@{changed=$changed;head=$head;completed=$done.Count;total=54
            ready=@($ready.id);budgetModes=@($budgetSummary|ForEach-Object {"$($_.provider):$($_.mode)"})
            workerLaunch='disabled-pending-preflight';snapshot=$reportPath}|ConvertTo-Json -Depth 8
    } else { $snapshot|ConvertTo-Json -Depth 20 }
} finally {
    if($null -ne $lock){$lock.Dispose();[IO.File]::Delete($lockPath)}
}
