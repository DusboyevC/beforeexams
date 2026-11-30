# Production deploy of the whole papers folder (with the papers_fn functions) to Cloudflare Pages. Run after
# upload_chunks.ps1, so most files are already on Cloudflare and only the rest is sent. Retries on failure.
$env:CLOUDFLARE_API_TOKEN = [Environment]::GetEnvironmentVariable('CLOUDFLARE_API_TOKEN', 'User')
$env:CLOUDFLARE_ACCOUNT_ID = 'd8240af1d4347dbbd6f505f18d8ad39a'
$wr = Join-Path $env:APPDATA 'npm\wrangler.cmd'
Set-Location 'E:\BeforeExams-project\papers_fn'
for ($try = 1; $try -le 10; $try++) {
  $o = cmd /c "`"$wr`" pages deploy `"E:\BeforeExams`" --project-name beforeexams-papers-03c3c7 --branch main --commit-dirty=true --commit-message `"3.0 papers`"" 2>&1 | ForEach-Object { "$_" }
  $o | Select-Object -Last 6
  if (($o -join ' ') -match 'Deployment complete') { 'PRODUCTION DEPLOY OK'; break }
  "production deploy failed try $try"
  Start-Sleep 20
}
