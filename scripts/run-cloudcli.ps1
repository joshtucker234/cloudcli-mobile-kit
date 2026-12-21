# Keeps the CloudCLI server running; restarts it if it exits. Started at logon by the "CloudCLI" scheduled task.
$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) { $node = "C:\Program Files\nodejs\node.exe" }
$cli  = "$(npm root -g)\@cloudcli-ai\cloudcli\dist-server\server\modules\cli\cli.js"
$log  = "$env:USERPROFILE\.cloudcli\server.log"

while ($true) {
    # Roll the log when it gets large
    if ((Test-Path $log) -and (Get-Item $log).Length -gt 10MB) { Move-Item $log "$log.old" -Force }
    Add-Content $log "`n=== $(Get-Date -Format s) starting CloudCLI ==="
    try { & "$env:USERPROFILE\.cloudcli\patch-cloudcli.ps1" *>&1 | ForEach-Object { Add-Content $log "$_" } } catch { Add-Content $log "patch failed: $_" }
    cmd /c "`"$node`" `"$cli`" start >> `"$log`" 2>&1"
    Add-Content $log "=== $(Get-Date -Format s) CloudCLI exited (code $LASTEXITCODE); restarting in 10s ==="
    Start-Sleep -Seconds 10
}
