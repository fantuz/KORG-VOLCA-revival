# Read-only integrity check for the private archive. No audio or device access.
[CmdletBinding()]
param([string]$Model = 'all')
$ErrorActionPreference = 'Stop'
$catalog = Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $PSScriptRoot 'catalog.json') | ConvertFrom-Json
$models = switch ($Model) {
    'monotribe' { 'monotribe'; 'monotribe-jp' }
    'sample-okgo' { 'sample' }
    'sample2' { 'sample2-win'; 'sample2-mac' }
    default { $Model }
}
$packages = @($catalog.packages | Where-Object { $Model -eq 'all' -or $_.model -in $models })
if ($packages.Count -eq 0) { throw "Unknown model $Model" }
$passed = 0
foreach ($entry in $packages) {
    if ($entry.path -notmatch '^private/[a-z0-9-]+/(current|older)/[a-z0-9_]+\.(zip|dmg)$') {
        throw "Unexpected catalog path"
    }
    $path = Join-Path $PSScriptRoot $entry.path
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
        Write-Warning "Missing $($entry.path)"
    } elseif ((Get-Item -LiteralPath $path).Length -ne $entry.size -or
        (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $entry.sha256) {
        Write-Warning "Mismatch $($entry.path)"
    } else {
        $passed++
        Write-Output "OK  $($entry.path)"
    }
}
Write-Output "$passed/$($packages.Count) archive hashes matched. No hardware was accessed."
if ($passed -ne $packages.Count) { throw 'Stop. Archive is incomplete or has changed.' }
