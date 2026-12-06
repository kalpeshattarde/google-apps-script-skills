# AKcelerateHQ Password Locker
# test_rpc_contracts.ps1 - Verifies every client RPC action in src/*.html has a server handler in src/Code.gs

$srcDir = Join-Path $PSScriptRoot '..\src'
$codeContent = Get-Content -Raw -Path (Join-Path $srcDir 'Code.gs')
$htmlFiles = Get-ChildItem -Path $srcDir -Filter *.html

# Client calls look like: api('vault.list', { ... })
$regex = '\bapi\(\s*[''"]([a-zA-Z0-9_\.]+)[''"]'

$clientActions = @()
foreach ($file in $htmlFiles) {
    $content = Get-Content -Raw -Path $file.FullName
    foreach ($found in [regex]::Matches($content, $regex)) {
        $action = $found.Groups[1].Value
        if ($clientActions -notcontains $action) {
            $clientActions += $action
        }
    }
}

if ($clientActions.Count -eq 0) {
    Write-Host "No client RPC calls found in src/*.html - the api() call pattern may have changed." -ForegroundColor Red
    exit 1
}

Write-Host "Found $($clientActions.Count) unique client RPC actions in src/*.html:" -ForegroundColor Cyan

$missing = @()
foreach ($act in ($clientActions | Sort-Object)) {
    $escapedAct = [regex]::Escape($act)
    $pattern = "(case\s+['""]" + $escapedAct + "['""]|action\s*===\s*['""]" + $escapedAct + "['""])"
    if ($codeContent -match $pattern) {
        Write-Host "  [OK] Found: $act" -ForegroundColor Green
    } else {
        Write-Host "  [MISSING] $act" -ForegroundColor Red
        $missing += $act
    }
}

if ($missing.Count -eq 0) {
    Write-Host "`nAll $($clientActions.Count) client actions correspond to server handlers!" -ForegroundColor Green
    exit 0
} else {
    Write-Host "`n$($missing.Count) actions lack server handlers!" -ForegroundColor Red
    exit 1
}
