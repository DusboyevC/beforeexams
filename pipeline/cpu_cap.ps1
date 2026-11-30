# Keeps the WHOLE system's CPU between -Low and -Cap (default 75-85%, Task Manager's measure) while BeforeExams
# pipeline jobs run: use the machine, don't overuse it. Every 2 s it reads total load, averages it over the last few
# readings, and moves the pipeline's Python processes (and their workers) one core at a time: fewer cores above the cap,
# one more below the floor. Only one copy runs at a time. Stops by itself 30 s after the last pipeline process ends.
# powershell -NoProfile -ExecutionPolicy Bypass -File cpu_cap.ps1 [-Cap 85] [-Low 75]
param([int]$Cap = 85, [int]$Low = 75)
$me = $PID
$others = Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.ProcessId -ne $me -and $_.CommandLine -match 'cpu_cap\.ps1' }
if ($others) { exit }   # one governor at a time, or they fight each other
$n = [Environment]::ProcessorCount
$k = [Math]::Max(1, $n - 3)
$idle = 0; $avg = -1
# Task Manager's own figure ("% Processor Utility", which counts turbo speed); the plain "% Processor Time" reads much lower
function Get-Load { [Math]::Min(100, [int](Get-CimInstance Win32_PerfFormattedData_Counters_ProcessorInformation -Filter "Name='_Total'").PercentProcessorUtility) }
while ($true) {
    $all = Get-CimInstance Win32_Process -Filter "Name='python.exe'"
    $ids = @{}; $all | Where-Object { $_.CommandLine -match 'BeforeExams-project' -or $_.ExecutablePath -match 'BeforeExams-project' } | ForEach-Object { $ids[$_.ProcessId] = 1 }
    do { $grew = $false; foreach ($x in $all) { if (-not $ids[$x.ProcessId] -and $ids[$x.ParentProcessId]) { $ids[$x.ProcessId] = 1; $grew = $true } } } while ($grew)
    $procs = $all | Where-Object { $ids[$_.ProcessId] }
    if (-not $procs) { $idle += 2; if ($idle -ge 30) { break }; Start-Sleep 2; continue }
    $idle = 0
    $load = Get-Load
    $avg = if ($avg -lt 0) { $load } else { [int](0.6 * $avg + 0.4 * $load) }   # smoothed, so one spike doesn't swing it
    # far over the cap (or a raw reading near 100%): drop several cores at once so a burst of new workers is caught fast
    if ($load -ge 97 -or $avg -gt $Cap + 8) { $k = [Math]::Max(1, $k - [Math]::Max(2, [int](($avg - $Cap) / 5))) }
    elseif ($avg -gt $Cap) { $k = [Math]::Max(1, $k - 1) }
    elseif ($avg -lt $Low) { $k = [Math]::Min($n, $k + 1) }
    $mask = [IntPtr]([Int64][Math]::Pow(2, $k) - 1)
    foreach ($p in $procs) { try { $gp = Get-Process -Id $p.ProcessId -ErrorAction Stop; if ($gp.ProcessorAffinity -ne $mask) { $gp.ProcessorAffinity = $mask }; $gp.PriorityClass = 'BelowNormal' } catch {} }
    try { Add-Content -Path "$PSScriptRoot\cpu_cap.log" -ErrorAction Stop -Value ("{0:HH:mm:ss} load {1,3}%  avg {2,3}%  cores {3}/{4}" -f (Get-Date), $load, $avg, $k, $n) } catch {}
    Start-Sleep 2
}
