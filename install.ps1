# Installs the CloudCLI mobile kit for the current Windows user:
#   - copies the helper + scripts to ~/.cloudcli
#   - registers a "CloudCLI" scheduled task that starts the server hidden at logon (auto-restarts on crash)
#   - patches CloudCLI's frontend with the mobile terminal toolbar and (re)starts the server
# Re-run after editing anything in src/ or scripts/.
#
# Options:
#   -NoTask       copy files and patch only; don't register/start the scheduled task
#   -NoSleepOnAC  also stop the laptop from sleeping/hibernating while plugged in
param([switch]$NoTask, [switch]$NoSleepOnAC)
$ErrorActionPreference = 'Stop'

$here   = Split-Path -Parent $MyInvocation.MyCommand.Path
$target = Join-Path $env:USERPROFILE '.cloudcli'
New-Item -ItemType Directory -Force $target | Out-Null

if (-not (Test-Path "$(npm root -g)\@cloudcli-ai\cloudcli")) {
    Write-Warning "CloudCLI isn't installed. Install it first:"
    Write-Host  "  npm install -g --allow-scripts=@cloudcli-ai/cloudcli,bcrypt,better-sqlite3,node-pty @cloudcli-ai/cloudcli"
    exit 1
}

Copy-Item "$here\src\mobile-terminal-helper.js" $target -Force
Copy-Item "$here\scripts\*" $target -Force
Write-Host "Copied files to $target"

& "$target\patch-cloudcli.ps1"

if ($NoSleepOnAC) {
    powercfg /change standby-timeout-ac 0
    powercfg /change hibernate-timeout-ac 0
    Write-Host "Disabled sleep/hibernate on AC power"
}

if ($NoTask) { return }

$action  = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument "`"$target\start-hidden.vbs`""
$trigger = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
$set     = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName 'CloudCLI' -Action $action -Trigger $trigger -Settings $set `
    -Description 'Start CloudCLI server (phone access to Claude Code) at logon' -Force | Out-Null
Write-Host "Registered scheduled task 'CloudCLI'"

# Restart: stop the old restart loop and server, then start fresh via the task.
Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" |
    Where-Object { $_.CommandLine -match 'run-cloudcli' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -Confirm:$false }
Get-NetTCPConnection -LocalPort 3001 -State Listen -ErrorAction SilentlyContinue |
    ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -Confirm:$false }
Start-Sleep -Seconds 2
Start-ScheduledTask -TaskName 'CloudCLI'
Write-Host "Started CloudCLI - open http://localhost:3001"
