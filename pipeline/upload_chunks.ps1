# Uploads the topical and year PDFs to the papers host in small preview deployments (not production), 200 files at a
# time, so a dropped connection only loses one chunk. Cloudflare keeps every uploaded file, so the production deploy
# afterwards (upload_prod.ps1) has almost nothing left to send. Resume with: upload_chunks.ps1 <files already done>
# The Cloudflare API token is read from the Windows user variable CLOUDFLARE_API_TOKEN (never printed).
$host_dir = 'E:\BeforeExams'
$work = 'E:\be_chunk'
$fn = 'E:\BeforeExams-project\papers_fn'
$env:CLOUDFLARE_API_TOKEN = [Environment]::GetEnvironmentVariable('CLOUDFLARE_API_TOKEN', 'User')
$env:CLOUDFLARE_ACCOUNT_ID = 'd8240af1d4347dbbd6f505f18d8ad39a'
$wr = Join-Path $env:APPDATA 'npm\wrangler.cmd'
$files = Get-ChildItem $host_dir -Recurse -File -Filter *.pdf | Where-Object { $_.FullName -like '*\Topicals\*' } | Sort-Object FullName
"topical files: $($files.Count)"
$size = 200
$first = [int]($args[0])
for ($start = $first; $start -lt $files.Count; $start += $size) {
  $part = $files[$start..([math]::Min($start + $size, $files.Count) - 1)]
  if (Test-Path $work) { Remove-Item -Recurse -Force $work }
  New-Item -ItemType Directory $work | Out-Null
  foreach ($f in $part) {
    $rel = $f.FullName.Substring($host_dir.Length + 1)
    $dst = Join-Path $work $rel
    New-Item -ItemType Directory -Force (Split-Path $dst) | Out-Null
    New-Item -ItemType HardLink -Path $dst -Target $f.FullName | Out-Null
  }
  Set-Location $fn
  $ok = $false
  for ($try = 1; $try -le 15; $try++) {
    $o = cmd /c "`"$wr`" pages deploy `"$work`" --project-name beforeexams-papers-03c3c7 --branch upload-chunks --commit-dirty=true --commit-message `"chunk $start`"" 2>&1 | ForEach-Object { "$_" }
    if (($o -join ' ') -match 'Deployment complete') { "chunk $start of $($files.Count) ok (try $try)"; $ok = $true; break }
    "chunk $start failed try $try : " + (($o | Select-Object -Last 3) -join ' | ')
    Start-Sleep 10
  }
  if (-not $ok) { "chunk $start GAVE UP" }
}
if (Test-Path $work) { Remove-Item -Recurse -Force $work }
'ALL CHUNKS DONE'
