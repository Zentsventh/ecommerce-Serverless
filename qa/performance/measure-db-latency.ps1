$ErrorActionPreference = 'Stop'
$python = 'C:\Program Files\Microsoft SDKs\Azure\CLI2\python.exe'
$source = @'
require'/var/www/html/vendor/autoload.php';$a=require'/var/www/html/bootstrap/app.php';$a->make('Illuminate\Contracts\Console\Kernel')->bootstrap();$t=microtime(1);$p=DB::connection()->getPdo();echo round((microtime(1)-$t)*1000,2);for($i=0;$i<5;$i++){$t=microtime(1);$p->query('SELECT 1');echo','.round((microtime(1)-$t)*1000,2);}
'@
$memory = New-Object System.IO.MemoryStream
$deflater = New-Object System.IO.Compression.DeflateStream($memory, [System.IO.Compression.CompressionMode]::Compress, $true)
$bytes = [Text.Encoding]::UTF8.GetBytes($source)
$deflater.Write($bytes, 0, $bytes.Length)
$deflater.Dispose()
$compressed = ($memory.ToArray() | ForEach-Object { [string]$_ }) -join ','
$memory.Dispose()
# Container Apps splits --command on spaces; PHP code must be one token.
$remote = "php -r eval(gzinflate(pack(chr(67).chr(42),$compressed)));"
& $python -IBm azure.cli containerapp exec -g rg-production -n web-f2x63scvgkwrq --command $remote --only-show-errors
exit $LASTEXITCODE
