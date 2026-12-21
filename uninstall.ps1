# Removes the scheduled task and the frontend patch. Leaves CloudCLI itself and its data (~/.cloudcli/*.db) alone.
$target = Join-Path $env:USERPROFILE '.cloudcli'

Unregister-ScheduledTask -TaskName 'CloudCLI' -Confirm:$false -ErrorAction SilentlyContinue
Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" |
    Where-Object { $_.CommandLine -match 'run-cloudcli' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -Confirm:$false }

$dist  = "$(npm root -g)\@cloudcli-ai\cloudcli\dist"
$index = Join-Path $dist 'index.html'
if (Test-Path $index) {
    $html = [IO.File]::ReadAllText($index)
    $html = [regex]::Replace($html, '\s*<script src="/mobile-terminal-helper\.js[^"]*"( defer)?></script>', '')
    [IO.File]::WriteAllText($index, $html, (New-Object Text.UTF8Encoding $false))
    Remove-Item (Join-Path $dist 'mobile-terminal-helper.js') -ErrorAction SilentlyContinue
}
'mobile-terminal-helper.js', 'patch-cloudcli.ps1', 'run-cloudcli.ps1', 'start-hidden.vbs' |
    ForEach-Object { Remove-Item (Join-Path $target $_) -ErrorAction SilentlyContinue }
Write-Host "Uninstalled. The CloudCLI server is still running if it was started elsewhere; stop it with Ctrl+C or Task Manager."
