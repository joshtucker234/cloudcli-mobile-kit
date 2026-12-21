# Injects mobile-terminal-helper.js into CloudCLI's frontend. Idempotent; run before each server start
# (run-cloudcli.ps1 does this) so the patch survives `cloudcli update`.
$dist   = "$(npm root -g)\@cloudcli-ai\cloudcli\dist"
$helper = "$env:USERPROFILE\.cloudcli\mobile-terminal-helper.js"
$index  = Join-Path $dist 'index.html'
if (-not (Test-Path $index)) { Write-Output "CloudCLI dist not found; skipping patch"; return }

Copy-Item $helper (Join-Path $dist 'mobile-terminal-helper.js') -Force

# Cache-bust with the helper's timestamp so phones pick up edits.
$ver  = (Get-Item $helper).LastWriteTimeUtc.Ticks
# Load in <head> without defer so it runs before CloudCLI's module script (needed for the sort default).
$tag  = "<script src=`"/mobile-terminal-helper.js?v=$ver`"></script>"
$html = [IO.File]::ReadAllText($index)
$html = [regex]::Replace($html, '\s*<script src="/mobile-terminal-helper\.js[^"]*"( defer)?></script>', '')
$html = $html.Replace('</head>', "  $tag`n  </head>")
[IO.File]::WriteAllText($index, $html, (New-Object Text.UTF8Encoding $false))
Write-Output "Patched CloudCLI with mobile terminal helper (v=$ver)"
