$ErrorActionPreference = 'Stop'
$python = 'C:\Program Files\Microsoft SDKs\Azure\CLI2\python.exe'
$base = Split-Path -Parent $MyInvocation.MyCommand.Path
$query = @'
ContainerAppConsoleLogs_CL
| where TimeGenerated > ago(2h)
| where ContainerAppName_s == 'web-f2x63scvgkwrq'
| where Log_s contains 'ERROR' or Log_s contains 'Exception'
| project TimeGenerated, ErrorClass=extract('([A-Za-z_]+Exception)', 1, Log_s), SqlState=extract('SQLSTATE.([A-Za-z0-9]+)', 1, Log_s), HasGroupByError=Log_s contains 'only_full_group_by', HasExpressionError=Log_s contains 'is not in GROUP BY'
| order by TimeGenerated desc
| take 40
'@
$query = $query -replace '[\r\n]+', ' '
$results = & $python -IBm azure.cli monitor log-analytics query --workspace '8662cbfb-616e-4085-8b8d-1a1745ee20aa' --analytics-query $query -o json --only-show-errors
if ($LASTEXITCODE -ne 0) { throw 'No se pudieron consultar los logs.' }
$parsed = $results | ConvertFrom-Json
$safe = @($parsed | ForEach-Object {
    if (-not $_.PSObject.Properties['ErrorClass']) { throw 'Proyección inesperada; no se guardan registros.' }
    $_ | Select-Object TimeGenerated, ErrorClass, SqlState, HasGroupByError, HasExpressionError
})
$safe | ConvertTo-Json -Depth 5 | Set-Content -Encoding utf8 (Join-Path $base 'monitoring/exception-classes.json')
$safe | Format-Table -AutoSize
