$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$localConfigPath = Join-Path (Get-Location) 'server/data/local-ai.json'
$localConfig = if (Test-Path -LiteralPath $localConfigPath) { Get-Content -LiteralPath $localConfigPath -Raw | ConvertFrom-Json } else { $null }
function Find-CompatibleNode($candidates) {
    foreach ($candidate in ($candidates | Where-Object { $_ } | Select-Object -Unique)) {
        try {
            if (!(Test-Path -LiteralPath $candidate -PathType Leaf)) { continue }
            $major = & $candidate -p "process.versions.node.split('.')[0]" 2>$null
            if ($LASTEXITCODE -eq 0 -and $major -match '^\d+$' -and [int]$major -ge 24) { return $candidate }
        } catch {
            # A package can disappear while Windows updates it. Try the next candidate.
        }
    }
}

$candidates = @($localConfig.nodeExecutable) + @(Get-Command node.exe -All -CommandType Application -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source)
foreach ($installRoot in @($env:ProgramFiles, $env:ProgramW6432, (Join-Path $env:LOCALAPPDATA 'Programs'))) {
    if ($installRoot) { $candidates += Join-Path $installRoot 'nodejs\node.exe' }
}
$compatibleNode = Find-CompatibleNode $candidates
if (!$compatibleNode -and (Get-Command Get-AppxPackage -ErrorAction SilentlyContinue)) {
    $bundledNodes = Get-AppxPackage -Name 'OpenAI.CodexPrimaryRuntime*' -ErrorAction SilentlyContinue |
        Sort-Object Version -Descending | ForEach-Object {
            if ($_.InstallLocation) { Join-Path $_.InstallLocation 'dependencies\node\bin\node.exe' }
        }
    $compatibleNode = Find-CompatibleNode $bundledNodes
}
if (!$compatibleNode) {
    [Console]::Error.WriteLine('Node.js 24 or later is required. Install it from nodejs.org, then reopen this launcher.')
    exit 1
}
if (!$env:DEEPSEEK_API_KEY) { $env:DEEPSEEK_API_KEY = [Environment]::GetEnvironmentVariable('DEEPSEEK_API_KEY','User') }
& $compatibleNode 'scripts/start-local-web.mjs' @args
exit $LASTEXITCODE
