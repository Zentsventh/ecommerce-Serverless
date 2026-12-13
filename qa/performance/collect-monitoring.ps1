$ErrorActionPreference = 'Stop'
$az = 'C:\Program Files\Microsoft SDKs\Azure\CLI2\wbin\az.cmd'
$base = Split-Path -Parent $MyInvocation.MyCommand.Path
$mysql = '/subscriptions/01186051-6113-46f7-abc5-71a3d1acb52d/resourceGroups/rg-production/providers/Microsoft.DBforMySQL/flexibleServers/mysql-f2x63scvgkwrq-gz6te'
$web = '/subscriptions/01186051-6113-46f7-abc5-71a3d1acb52d/resourceGroups/rg-production/providers/Microsoft.App/containerApps/web-f2x63scvgkwrq'
$mysqlData = & $az monitor metrics list --resource $mysql --metric cpu_percent,cpu_credits_remaining,memory_percent,active_connections,io_consumption_percent --interval PT15M --offset 2h --aggregation Average --query 'value[].{name:name.value,unit:unit,data:timeseries[].data[]}' -o json --only-show-errors
if ($LASTEXITCODE -ne 0) { throw 'No se pudieron consultar las métricas MySQL.' }
$mysqlData | Set-Content -Encoding utf8 (Join-Path $base 'monitoring/mysql-metrics.json')
$webData = & $az monitor metrics list --resource $web --metric UsageNanoCores,WorkingSetBytes,Replicas,Requests,ResponseTime --interval PT5M --offset 1h --aggregation Average --query 'value[].{name:name.value,unit:unit,data:timeseries[].data[]}' -o json --only-show-errors
if ($LASTEXITCODE -ne 0) { throw 'No se pudieron consultar las métricas web.' }
$webData | Set-Content -Encoding utf8 (Join-Path $base 'monitoring/containerapp-metrics.json')
Write-Output 'Métricas agregadas guardadas en qa/performance/monitoring.'
