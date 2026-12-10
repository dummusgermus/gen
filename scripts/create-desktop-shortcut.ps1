$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$batPath = Join-Path $projectRoot 'Stammbaum.bat'
$iconPath = Join-Path $projectRoot 'public\genealogy_logo.ico'
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcutPath = Join-Path $desktop 'Stammbaum.lnk'

if (-not (Test-Path $batPath)) {
    throw "Stammbaum.bat not found at $batPath"
}
if (-not (Test-Path $iconPath)) {
    throw "Icon not found at $iconPath"
}

$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = $batPath
$shortcut.WorkingDirectory = $projectRoot
$shortcut.IconLocation = "$iconPath,0"
$shortcut.WindowStyle = 1
$shortcut.Description = 'Stammbaum lokal starten'
$shortcut.Save()

Write-Host "Desktop shortcut created: $shortcutPath"
