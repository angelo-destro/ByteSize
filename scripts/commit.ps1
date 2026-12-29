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

# 2. Stage everything (graph outputs included; caches/build artifacts are gitignored).
git add -A
if (Test-Path ".githooks\pre-commit") { git update-index --chmod=+x .githooks/pre-commit }
# Pushes use the `gh` login (run `gh auth setup-git` once per machine).

$staged = git diff --cached --name-only
if (-not $staged) {
  Write-Host "Nothing to commit after graph update."
  exit 0
}

# 3. Commit (the pre-commit hook refreshes + stages the graph again) and push.
git commit -m $Message
if ($LASTEXITCODE -ne 0) { throw "git commit failed (exit $LASTEXITCODE)." }

git push
if ($LASTEXITCODE -ne 0) { throw "git push failed (exit $LASTEXITCODE)." }

Write-Host "Committed and pushed: $Message"
