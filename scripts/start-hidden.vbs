' Launches run-cloudcli.ps1 with no visible window.
CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & CreateObject("WScript.Shell").ExpandEnvironmentStrings("%USERPROFILE%") & "\.cloudcli\run-cloudcli.ps1""", 0, False
