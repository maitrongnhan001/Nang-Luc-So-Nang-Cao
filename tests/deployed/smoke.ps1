param([string]$BaseUrl = 'https://ctk629.maitrongnhan.site')
$ErrorActionPreference = 'Stop'
$cases = @(
    @('/',200), @('/students',200), @('/grades',200), @('/contracts',200), @('/analytics',200), @('/cluster',200),
    @('/api/departments',200), @('/api/students/summary',200), @('/api/students?page=0&size=2',200),
    @('/api/students?q=QA_NO_SUCH_STUDENT_20261122&page=0&size=2',200),
    @('/api/students?page=-1&size=2',200), @('/api/students?page=0&size=0',200),
    @('/api/students?page=abc&size=2',400), @('/api/students/QA_NO_SUCH_STUDENT_20261122',404),
    @('/api/courses',200), @('/api/grades/course/QA_NO_SUCH_COURSE_20261122',404),
    @('/api/grades/QA_NO_SUCH_STUDENT_20261122/transcript',404),
    @('/api/contracts/summary',200), @('/api/contracts?page=0&size=2',200),
    @('/api/contracts?page=-1&size=2',200), @('/api/contracts?page=0&size=0',200),
    @('/api/analytics/stats',200), @('/api/analytics/online',200),
    @('/api/analytics/leaderboard?top=2',200), @('/api/cluster/nodes',200), @('/api/qa-no-such-endpoint',404)
)
$results = foreach ($case in $cases) {
    $path = $case[0]; $expected = $case[1]
    $tempBody = [IO.Path]::GetTempFileName()
    try {
        $metrics = & curl.exe -sS --max-time 15 -o $tempBody -w '%{http_code}|%{content_type}|%{time_total}' ($BaseUrl.TrimEnd('/') + $path)
        $parts = "$metrics".Split('|')
        $status = [int]$parts[0]
        $payload = Get-Content -LiteralPath $tempBody -Raw -Encoding UTF8
        $json = $null
        try { $json = $payload | ConvertFrom-Json } catch {}
        $isApi = $path.StartsWith('/api/')
        $envelope = $null -ne $json -and $null -ne $json.success -and !!$json.traceId -and !!$json.timestamp
        $passed = $status -eq $expected -and (!$isApi -or ($envelope -and $json.success -eq ($expected -lt 400)))
        if ($path -match 'NO_SUCH_STUDENT.*page=') { $passed = $passed -and $json.data.totalItems -eq 0 }
        if ($path -match '^/api/contracts' -and $expected -eq 200) { $passed = $passed -and $null -eq $json.meta }
        $row = [pscustomobject]@{
            path=$path; expected=$expected; status=$status; contentType=$parts[1]; seconds=$parts[2]
            passed=$passed; envelope=$envelope; success=$json.success; errorCode=$json.error.code
            errorMessage=$json.error.message; totalItems=$json.data.totalItems; returnedItems=if ($null -eq $json.data.items) { 0 } else { @($json.data.items).Count }
        }
        $row | ConvertTo-Json -Compress | Write-Host
        $row
    } finally { Remove-Item -LiteralPath $tempBody -ErrorAction SilentlyContinue }
}
$outputPath = Join-Path $PSScriptRoot 'results.json'
$results | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $outputPath -Encoding UTF8
Write-Host "Saved: $outputPath"
if (@($results | Where-Object { !$_.passed }).Count -gt 0) { exit 1 }
