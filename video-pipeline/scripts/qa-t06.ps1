# One-command silhouette QA for the T06 driver shot.
#   powershell -ExecutionPolicy Bypass -File scripts/qa-t06.ps1 -Prev v15 -Next v16
# Renders the two T06 frames + the non-T06 control frame, then runs the four pixel gates.
param(
    [Parameter(Mandatory = $true)][string]$Prev,
    [Parameter(Mandatory = $true)][string]$Next,
    [string]$Slug = 'chuyen-xe'
)

$ErrorActionPreference = 'Stop'
$qaDir = Join-Path $Slug 'qa'
$qa = Join-Path 'out' $qaDir
$target = Join-Path $qa "T06-$Next.png"
$targetA = Join-Path $qa "T06-$Next-a.png"
$other = Join-Path $qa "other-$Next-check.png"
$targetPrev = Join-Path $qa "T06-$Prev.png"
$otherPrev = Join-Path $qa "other-$Prev-check.png"

npm run typecheck
if ($LASTEXITCODE -ne 0) { throw 'typecheck failed — fix that before rendering.' }

node scripts/frame.mjs $Slug 1900 --out=$target
node scripts/frame.mjs $Slug 1780 --out=$targetA
node scripts/frame.mjs $Slug 1500 --out=$other
if ($LASTEXITCODE -ne 0) { throw 'frame render failed.' }

python scripts/qa-pixels.py gate $targetPrev $target --other $otherPrev $other
if ($LASTEXITCODE -ne 0) { throw 'GATE FAIL — see reference/character-anatomy.md §8.' }
