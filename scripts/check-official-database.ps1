[CmdletBinding(DefaultParameterSetName = 'All')]
param(
    [Parameter(ParameterSetName = 'Staged')][switch]$StagedOnly,
    [Parameter(ParameterSetName = 'Push')][switch]$OutgoingFromHook
)

$ErrorActionPreference = 'Stop'
$sqlPath = 'database/northstar_complete_setup.sql'
$mainRef = 'refs/remotes/origin/main'
$failures = [Collections.Generic.List[string]]::new()

function Invoke-Git {
    param([string[]]$Arguments)
    $result = & git @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "git $($Arguments -join ' ') failed with exit code $LASTEXITCODE."
    }
    return $result
}

function Compare-SqlBlob {
    param([string]$ObjectName, [string]$Label)
    $actual = & git rev-parse --verify --quiet $ObjectName
    if ($LASTEXITCODE -ne 0 -or $actual -ne $officialBlob) {
        $failures.Add("$Label does not contain the exact origin/main blob for $sqlPath.")
    }
}

function Check-SqlPaths {
    param([string[]]$Paths, [string]$Label)
    foreach ($path in ($Paths | Sort-Object -Unique)) {
        if ($path -match '\.sql(?:\.gz|\.bak)?$' -and $path -cne $sqlPath) {
            $failures.Add("$Label contains another SQL file: $path")
        }
    }
}

Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    $outgoing = @()
    if ($OutgoingFromHook) {
        if (!$env:NORTHSTAR_PRE_PUSH_RECORDS) { throw 'Git pre-push records were not received.' }
        foreach ($line in ($env:NORTHSTAR_PRE_PUSH_RECORDS -split "\r?\n")) {
            if (-not $line.Trim()) { continue }
            $parts = $line.Trim() -split '\s+'
            if ($parts.Count -ne 4 -or $parts[1] -notmatch '^(?:[0-9a-f]{40}|[0-9a-f]{64})$' -or
                $parts[2] -notlike 'refs/*' -or $parts[3] -notmatch '^(?:[0-9a-f]{40}|[0-9a-f]{64})$') {
                throw 'Invalid input from Git pre-push.'
            }
            if ($parts[2] -like 'refs/heads/*' -and $parts[1] -notmatch '^0+$') {
                $outgoing += [pscustomobject]@{ Object = $parts[1]; Branch = $parts[2] }
            }
        }
        if (-not $outgoing.Count) { exit 0 }
    }

    Invoke-Git -Arguments @('fetch', '--no-tags', 'origin', 'main') | Out-Null
    $fetched = Invoke-Git -Arguments @('rev-parse', '--verify', 'FETCH_HEAD')
    $main = Invoke-Git -Arguments @('rev-parse', '--verify', $mainRef)
    if ($fetched -ne $main) { throw 'The fetched main commit does not match origin/main. Check the origin fetch refspec.' }
    $officialBlob = Invoke-Git -Arguments @('rev-parse', '--verify', "$mainRef`:$sqlPath")

    if ($OutgoingFromHook) {
        foreach ($item in $outgoing) {
            $commit = Invoke-Git -Arguments @('rev-parse', '--verify', "$($item.Object)^{commit}")
            $label = "Outgoing $($item.Branch) at $commit"
            Compare-SqlBlob -ObjectName "${commit}:$sqlPath" -Label $label
            Check-SqlPaths -Paths (Invoke-Git -Arguments @('ls-tree', '-r', '--name-only', $commit)) -Label $label
        }
    } else {
        if (!(Test-Path -LiteralPath $sqlPath -PathType Leaf) -or
            (Invoke-Git -Arguments @('hash-object', '--no-filters', '--', $sqlPath)) -ne $officialBlob) {
            $failures.Add("Working-tree file $sqlPath differs from origin/main or is missing.")
        }
        Compare-SqlBlob -ObjectName ":$sqlPath" -Label 'Index'
        Check-SqlPaths -Paths (Invoke-Git -Arguments @('ls-files', '--cached')) -Label 'Index'
        # Ignored private backups stay outside the working-tree check. A force-added backup is caught in the index.
        Check-SqlPaths -Paths (Invoke-Git -Arguments @('ls-files', '--others', '--exclude-standard')) -Label 'Working tree'
        if (!$StagedOnly) {
            Compare-SqlBlob -ObjectName "HEAD:$sqlPath" -Label 'Current commit'
            Check-SqlPaths -Paths (Invoke-Git -Arguments @('ls-tree', '-r', '--name-only', 'HEAD')) -Label 'Current commit'
        }
    }

    if ($failures.Count) { throw ($failures -join [Environment]::NewLine) }
    Write-Host "Verified $sqlPath against origin/main ($officialBlob)."
    exit 0
} catch {
    [Console]::Error.WriteLine($_.Exception.Message)
    exit 1
} finally {
    Pop-Location
}
