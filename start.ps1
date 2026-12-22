<#
.SYNOPSIS
    Start the OPL API and UI dev servers on Windows (counterpart to start.sh).

.EXAMPLE
    .\start.ps1                  # local API + local SQLite DB (scores auto-confirmed)
    .\start.ps1 -NoAutoConfirm   # local API + local SQLite DB (real submission flow)
    .\start.ps1 -Prod            # local API + prod DB (requires the fly CLI)
    .\start.ps1 -ProdApi         # prod API only, no local API started
#>
[CmdletBinding(DefaultParameterSetName = 'Local')]
param(
    [Parameter(ParameterSetName = 'Local')][switch]$NoAutoConfirm,
    [Parameter(ParameterSetName = 'Prod')][switch]$Prod,
    [Parameter(ParameterSetName = 'ProdApi')][switch]$ProdApi
)

$ErrorActionPreference = 'Stop'

$ApiPort = 8000
$UiPort = 5173   # must be an origin the API allows (CORS_ORIGINS in main.py)
$ProxyPort = 5433
$ProdDbCluster = 'z23750v3jder96d1'   # csopl-db-sjc, from 'fly mpg list'
$ApiDir = Join-Path $PSScriptRoot 'opl-api'
$UiDir = Join-Path $PSScriptRoot 'opl-ui'
$ProdApiUrl = 'https://csopl-api.fly.dev'

function Assert-Command($Name, $Hint) {
    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) { throw "'$Name' was not found. $Hint" }
}

function Get-PortOwner($Port) {
    Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
        Select-Object -First 1 -ExpandProperty OwningProcess
}

function Assert-PortFree($Port) {
    $owner = Get-PortOwner $Port
    if ($owner) { throw "Port $Port is already in use by process $owner. Stop it first." }
}

# --- Checks ---
Assert-Command node 'Install Node.js.'
# Use the path's real casing. From 'D:\projects' when the folder is 'D:\Projects',
# vite-tsconfig-paths fails to resolve '~/' imports.
$UiDir = node -e "process.stdout.write(require('fs').realpathSync.native(process.argv[1]))" $UiDir
if (-not (Test-Path (Join-Path $UiDir 'node_modules'))) { throw "Run 'yarn install' in opl-ui first." }
Assert-PortFree $UiPort
if (-not $ProdApi) {
    Assert-Command uv 'Install it with: winget install astral-sh.uv'
    Assert-PortFree $ApiPort
}
if ($Prod) {
    # The winget package only installs the longer name.
    $fly = Get-Command fly, flyctl -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $fly) { throw "'flyctl' was not found. Install it with: winget install Fly-io.flyctl" }
    Assert-PortFree $ProxyPort
    $envFile = Join-Path $ApiDir '.env'
    if (-not ((Test-Path $envFile) -and (Select-String -Path $envFile -Pattern '^\s*(export\s+)?DATABASE_URL\s*=' -Quiet))) {
        throw '-Prod needs DATABASE_URL set in opl-api/.env.'
    }
}

# Environment changes would otherwise leak into the calling PowerShell session.
$savedEnv = @{}
foreach ($name in 'PYTHONUTF8', 'DATABASE_URL', 'AUTO_CONFIRM_SCORES', 'VITE_API_BASE_URL') {
    $savedEnv[$name] = [Environment]::GetEnvironmentVariable($name)
}

$processes = [ordered]@{}
try {
    # fastapi's banner has emoji, which crash on the legacy Windows code page
    # whenever output is not a real console.
    $env:PYTHONUTF8 = '1'
    $env:AUTO_CONFIRM_SCORES = $null

    if ($Prod) {
        # Let opl-api/.env supply DATABASE_URL.
        $env:DATABASE_URL = $null
        Write-Host 'Starting fly proxy to prod DB...'
        $processes['fly proxy'] = Start-Process $fly.Source -ArgumentList "mpg proxy $ProdDbCluster --local-port $ProxyPort" -NoNewWindow -PassThru
        $deadline = (Get-Date).AddSeconds(20)
        while (-not (Get-PortOwner $ProxyPort)) {
            if ($processes['fly proxy'].HasExited -or (Get-Date) -gt $deadline) { throw 'fly proxy did not start.' }
            Start-Sleep -Milliseconds 500
        }
    } elseif (-not $ProdApi) {
        # Real environment variables beat opl-api/.env, so this keeps local modes
        # off the prod DB even when .env has its DATABASE_URL.
        $env:DATABASE_URL = 'sqlite:///opl_db.db'
        if (-not $NoAutoConfirm) { $env:AUTO_CONFIRM_SCORES = 'true' }
    }

    if ($ProdApi) {
        $env:VITE_API_BASE_URL = $ProdApiUrl
    } else {
        Write-Host 'Starting OPL API server...'
        $processes['API'] = Start-Process uv -ArgumentList "run fastapi dev main.py --port $ApiPort" -WorkingDirectory $ApiDir -NoNewWindow -PassThru
    }

    Write-Host 'Starting OPL UI server...'
    # Run through node, not yarn: yarn is a batch file, and those stop to ask
    # "Terminate batch job (Y/N)?" on Ctrl+C.
    $processes['UI'] = Start-Process node -ArgumentList "node_modules/@react-router/dev/bin.js dev --port $UiPort --strictPort" -WorkingDirectory $UiDir -NoNewWindow -PassThru

    $apiLabel = if ($ProdApi) { "$ProdApiUrl (prod)" } else { "http://localhost:$ApiPort" }
    $dbLabel = if ($ProdApi -or $Prod) { 'PROD' } else { 'local SQLite (opl-api/opl_db.db)' }
    Write-Host ''
    Write-Host "  API: $apiLabel"
    Write-Host "  UI:  http://localhost:$UiPort"
    Write-Host "  DB:  $dbLabel"
    Write-Host ''
    Write-Host 'Press Ctrl+C to stop all servers'

    $exited = $null
    while (-not $exited) {
        Start-Sleep -Milliseconds 500
        $exited = $processes.Keys | Where-Object { $processes[$_].HasExited } | Select-Object -First 1
    }
    Write-Warning "$exited stopped; shutting down the rest."
} finally {
    $ErrorActionPreference = 'Continue'
    foreach ($process in $processes.Values) {
        # /T also stops children, such as the API's auto-reload worker.
        if (-not $process.HasExited) { taskkill.exe /PID $process.Id /T /F 2>&1 | Out-Null }
    }
    foreach ($name in $savedEnv.Keys) { [Environment]::SetEnvironmentVariable($name, $savedEnv[$name]) }
}
