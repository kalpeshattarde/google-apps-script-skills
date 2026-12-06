# AKcelerateHQ Password Locker
# test_syntax.ps1 - Automated Syntax, Delimiter & HtmlService Hazard Verifier

$src = Join-Path $PSScriptRoot '..\src'
$gsFiles = Get-ChildItem -Path $src -Filter *.gs
$htmlFiles = Get-ChildItem -Path $src -Filter *.html

$allFiles = @($gsFiles) + @($htmlFiles)
$allPassed = $true

Write-Host "Verifying $($allFiles.Count) files in $src..." -ForegroundColor Cyan

foreach ($file in $allFiles) {
    $content = Get-Content -Raw -Path $file.FullName
    
    # Count braces, brackets, parentheses (High-performance .NET character split)
    $openParen = ($content.Split('(')).Count - 1
    $closeParen = ($content.Split(')')).Count - 1
    $openBrace = ($content.Split('{')).Count - 1
    $closeBrace = ($content.Split('}')).Count - 1
    $openBracket = ($content.Split('[')).Count - 1
    $closeBracket = ($content.Split(']')).Count - 1

    $hasIssue = $false
    if ($openParen -ne $closeParen) {
        Write-Host "  Mismatched () in $($file.Name): $openParen vs $closeParen" -ForegroundColor Red
        $hasIssue = $true
    }
    if ($openBrace -ne $closeBrace) {
        Write-Host "  Mismatched {} in $($file.Name): $openBrace vs $closeBrace" -ForegroundColor Red
        $hasIssue = $true
    }
    if ($openBracket -ne $closeBracket) {
        Write-Host "  Mismatched [] in $($file.Name): $openBracket vs $closeBracket" -ForegroundColor Red
        $hasIssue = $true
    }

    if (-not $hasIssue) {
        Write-Host "  PASS: $($file.Name)" -ForegroundColor Green
    } else {
        $allPassed = $false
    }
}

# HtmlService strips JS comments before serving and can mistake "//" or "/*" inside a string,
# template literal or regex for one, cutting off script execution.
foreach ($file in $htmlFiles) {
    $inScript = $false
    $inBlock = $false
    $lineNo = 0
    foreach ($line in (Get-Content -Path $file.FullName)) {
        $lineNo++
        $t = $line.Trim()
        if ($t -match '^<script\b[^>]*>$') { $inScript = $true; continue }
        if ($t.StartsWith('</script>')) { $inScript = $false; continue }
        if (-not $inScript) { continue }

        if ($inBlock) {
            $bad = $t.Contains('//')
            if ($t.Contains('*/')) { $inBlock = $false }
        } elseif ($t.StartsWith('/*')) {
            $bad = $t.Substring(2).Contains('//')
            if (-not $t.Contains('*/')) { $inBlock = $true }
        } elseif ($t.StartsWith('//')) {
            $bad = $t.Contains('/*')
        } else {
            $bad = $t.Contains('//') -or $t.Contains('/*')
        }

        if ($bad) {
            Write-Host "  HtmlService comment hazard in $($file.Name) line ${lineNo}: $t" -ForegroundColor Red
            $allPassed = $false
        }
    }
}

if ($allPassed) {
    Write-Host "`nAll files passed syntax and delimiter balance checks!" -ForegroundColor Green
    exit 0
} else {
    Write-Host "`nSyntax or delimiter issues detected!" -ForegroundColor Red
    exit 1
}

