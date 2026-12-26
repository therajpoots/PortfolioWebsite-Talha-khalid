# Reads the Google Scholar profile from this PC and publishes the numbers for the site.
# Google answers a home connection, but usually turns away the servers of GitHub.
#
#   powershell -File tools\scholar-from-this-pc.ps1            reads and publishes once
#   powershell -File tools\scholar-from-this-pc.ps1 -Install   does so every day, when the PC is on
#   powershell -File tools\scholar-from-this-pc.ps1 -Remove    ends that
#
# It only ever writes one small file, scholar.json, on the branch "data" of the repository.
# How the last run went stands in tools\scholar-last-run.txt, which stays on this PC.

param([switch]$Install, [switch]$Remove)

$ErrorActionPreference = 'Stop'
$task = 'Portfolio - Google Scholar'
$root = Split-Path -Parent $PSScriptRoot

if ($Remove) {
  Unregister-ScheduledTask -TaskName $task -Confirm:$false
  "Removed the task '$task'."
  return
}

if ($Install) {
  $shell = (Get-Command powershell.exe).Source
  $action = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument "--headless `"$shell`" -NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""
  $trigger = New-ScheduledTaskTrigger -Daily -At '13:20'
  $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 10)
  Register-ScheduledTask -TaskName $task -Action $action -Trigger $trigger -Settings $settings -Force `
    -Description 'Publishes citations and h-index for talha-biomedical.netlify.app. Remove with tools\scholar-from-this-pc.ps1 -Remove' | Out-Null
  "Installed the task '$task', every day at 13:20 or as soon as the PC is on."
  return
}

# Nobody is there to answer a login window.
$env:GCM_INTERACTIVE = 'never'
$env:GIT_TERMINAL_PROMPT = '0'
$env:Path = "$env:ProgramFiles\nodejs;$env:ProgramFiles\Git\cmd;$env:Path"

$report = Join-Path $PSScriptRoot 'scholar-last-run.txt'
$folder = Join-Path ([IO.Path]::GetTempPath()) ('scholar-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory $folder | Out-Null
try {
  $numbers = node (Join-Path $root 'tools\update-papers.mjs') $folder --numbers-only
  if ($LASTEXITCODE) { throw "The numbers could not be read. $numbers" }
  $address = git -C $root remote get-url origin
  git -C $folder init -q -b data
  git -C $folder config user.name (git -C $root config user.name)
  git -C $folder config user.email (git -C $root config user.email)
  git -C $folder add scholar.json
  git -C $folder commit -qm "Numbers of $(Get-Date -Format 'yyyy-MM-dd')"
  # As a task there is no window, and then the helper that knows the password only starts when git
  # gets a plain input and output.
  $answer = cmd /c "git -C `"$folder`" push -qf $address data < nul 2>&1"
  if ($LASTEXITCODE) { throw "The numbers could not be published. $answer" }
  "$(Get-Date -Format 'yyyy-MM-dd HH:mm')  $numbers" | Tee-Object $report
} catch {
  "$(Get-Date -Format 'yyyy-MM-dd HH:mm')  $_" | Set-Content $report
  throw
} finally {
  Remove-Item -Recurse -Force $folder -ErrorAction SilentlyContinue
}
