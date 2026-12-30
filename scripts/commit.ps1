<#
.SYNOPSIS
  Update the graphify knowledge graph, commit all changes with a descriptive
  message, and push to origin main.
.EXAMPLE
  .\scripts\commit.ps1 -Message "Fix EXIF orientation for portrait photos"
#>
param(
  [Parameter(Mandatory = $true)]
  [string]$Message
)

$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

# Keep the committed pre-commit hook active for this clone.
git config core.hooksPath .githooks

# 1. Refresh the knowledge graph (code-only, no LLM / no API key).
$Graphify = $null
$cmd = Get-Command graphify -ErrorAction SilentlyContinue
if ($cmd) { $Graphify = $cmd.Source }
elseif (Test-Path "$env:USERPROFILE\.local\bin\graphify.exe") { $Graphify = "$env:USERPROFILE\.local\bin\graphify.exe" }

if ($Graphify) {
  Write-Host "Updating graph..."
  & $Graphify update .
  if ($LASTEXITCODE -ne 0) { throw "graphify update failed (exit $LASTEXITCODE). Not committing." }
} else {
  Write-Warning "graphify not found on PATH; committing without a graph refresh."
}

# 2. Stage tracked changes only, and review before committing.
#    Never sweep untracked files in bulk: a stray credential file in the
#    tree would otherwise be committed and pushed unseen.
$branch = git branch --show-current
if ($branch -ne "main") { throw "Refusing to commit: current branch is '$branch', not main." }
$originUrl = git remote get-url origin
if ($originUrl -notmatch 'github\.com[/:]angelo-destro/ByteSize(\.git)?$') {
  throw "Refusing to commit: origin is not the ByteSize repository ($originUrl)."
}

$secretPattern = '(?i)(\.env(\..+)?$|\.pem$|\.p12$|\.pfx$|\.key$|credential|secret|password|token)'
$untracked = @(git ls-files --others --exclude-standard)
$secretLike = @($untracked | Where-Object { $_ -match $secretPattern })
if ($secretLike.Count -gt 0) {
  throw "Refusing to commit: secret-like untracked files present:`n  $($secretLike -join "`n  ")"
}

git add -u
if (Test-Path ".githooks\pre-commit") { git update-index --chmod=+x .githooks/pre-commit }
# Pushes use the `gh` login (run `gh auth setup-git` once per machine).

if ($untracked.Count -gt 0) {
  Write-Host "Untracked files (not staged by default):"
  $untracked | ForEach-Object { Write-Host "  $_" }
  $answer = Read-Host "Stage these new files too? [y/N]"
  if ($answer -match '^(?i)y(es)?$') {
    git add -- $untracked
  }
}

$staged = @(git diff --cached --name-only)
if (-not $staged) {
  Write-Host "Nothing to commit after graph update."
  exit 0
}
$stagedSecrets = @($staged | Where-Object { $_ -match $secretPattern })
if ($stagedSecrets.Count -gt 0) {
  git reset -q
  throw "Refusing to commit: secret-like files staged:`n  $($stagedSecrets -join "`n  ")"
}
Write-Host "Staged files:"
$staged | ForEach-Object { Write-Host "  $_" }
$confirm = Read-Host "Commit and push $($staged.Count) file(s) to origin main? [y/N]"
if ($confirm -notmatch '^(?i)y(es)?$') {
  Write-Host "Aborted before committing (staged changes left in the index)."
  exit 0
}

# 3. Commit (the pre-commit hook refreshes + stages the graph again) and push.
git commit -m $Message
if ($LASTEXITCODE -ne 0) { throw "git commit failed (exit $LASTEXITCODE)." }

git push origin main
if ($LASTEXITCODE -ne 0) { throw "git push failed (exit $LASTEXITCODE)." }

Write-Host "Committed and pushed: $Message"
