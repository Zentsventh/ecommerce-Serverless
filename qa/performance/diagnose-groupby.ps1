$ErrorActionPreference = 'Stop'
$python = 'C:\Program Files\Microsoft SDKs\Azure\CLI2\python.exe'
$source = @'
require'/var/www/html/vendor/autoload.php';$a=require'/var/www/html/bootstrap/app.php';$a->make('Illuminate\Contracts\Console\Kernel')->bootstrap();try{DB::select('EXPLAIN SELECT marca_id,COUNT(*) FROM producto WHERE activo=1 GROUP BY marca_id');echo'NO_ORDER:OK;';DB::select("EXPLAIN SELECT marca_id,COUNT(*) FROM producto WHERE activo=1 GROUP BY marca_id ORDER BY CASE WHEN producto.nombre='taladro' THEN 1 ELSE 3 END");echo'ORDER:OK';}catch(Throwable $e){echo'ERROR:'.$e->getCode().':'.($e->errorInfo[1]??0);}
'@
$memory = New-Object System.IO.MemoryStream
$deflater = New-Object System.IO.Compression.DeflateStream($memory, [System.IO.Compression.CompressionMode]::Compress, $true)
$bytes = [Text.Encoding]::UTF8.GetBytes($source)
$deflater.Write($bytes, 0, $bytes.Length)
$deflater.Dispose()
$compressed = ($memory.ToArray() | ForEach-Object { [string]$_ }) -join ','
$memory.Dispose()
$remote = "php -r eval(gzinflate(pack(chr(67).chr(42),$compressed)));"
& $python -IBm azure.cli containerapp exec -g rg-production -n web-f2x63scvgkwrq --command $remote --only-show-errors
exit $LASTEXITCODE
