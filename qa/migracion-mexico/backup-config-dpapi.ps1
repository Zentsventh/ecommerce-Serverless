param(
    [ValidateSet('backup', 'verify')]
    [string]$Mode = 'backup',
    [string]$OutputPath = (Join-Path $PSScriptRoot 'configuracion-aca.dpapi')
)

# DPAPI CurrentUser ata el respaldo al perfil de Windows que lo creó.
# Los valores nunca se imprimen. No publicar el archivo ni enviarlo por correo.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$scope = [System.Security.Cryptography.DataProtectionScope]::CurrentUser

if ($Mode -eq 'verify') {
    $protectedBytes = [System.IO.File]::ReadAllBytes($OutputPath)
    $plainBytes = [System.Security.Cryptography.ProtectedData]::Unprotect($protectedBytes, $null, $scope)
    try {
        $data = [System.Text.Encoding]::UTF8.GetString($plainBytes) | ConvertFrom-Json
        if ($null -eq $data.environment -or $null -eq $data.app -or $data.jobs.Count -ne 2) {
            throw 'Faltan recursos esperados en el respaldo cifrado.'
        }
        Write-Output 'DPAPI: descifrado correcto; 1 entorno, 1 app y 2 jobs presentes. Contenido omitido.'
    } finally {
        [Array]::Clear($plainBytes, 0, $plainBytes.Length)
    }
    return
}

$az = 'C:\Program Files\Microsoft SDKs\Azure\CLI2\wbin\az.cmd'
function Read-AzJson([string[]]$Arguments) {
    $result = & $az @Arguments -o json --only-show-errors 2>$null
    if ($LASTEXITCODE -ne 0) { throw 'Falló una consulta Azure; no se creó ni actualizó el respaldo.' }
    return (($result -join "`n") | ConvertFrom-Json)
}

$environment = Read-AzJson -Arguments @('containerapp','env','show','-g','rg-production','-n','cae-f2x63scvgkwrq')
$app = Read-AzJson -Arguments @('containerapp','show','-g','rg-production','-n','web-f2x63scvgkwrq')
$jobA = Read-AzJson -Arguments @('containerapp','job','show','-g','rg-production','-n','migrate-f2x63scvgkwrq')
$jobB = Read-AzJson -Arguments @('containerapp','job','show','-g','rg-production','-n','scheduler-f2x63scvgkwrq')
$snapshot = @{ schemaVersion = 1; capturedUtc = [DateTime]::UtcNow.ToString('o'); environment = $environment; app = $app; jobs = @($jobA, $jobB) }
$json = ConvertTo-Json -InputObject $snapshot -Depth 100 -Compress
$plainBytes = [System.Text.Encoding]::UTF8.GetBytes($json)
try {
    $protectedBytes = [System.Security.Cryptography.ProtectedData]::Protect($plainBytes, $null, $scope)
    [System.IO.File]::WriteAllBytes($OutputPath, $protectedBytes)
} finally {
    [Array]::Clear($plainBytes, 0, $plainBytes.Length)
    $json = $null
    $snapshot = $null
}
Write-Output 'Respaldo cifrado con DPAPI CurrentUser creado. No contiene exportación de valores de secretos de Key Vault.'
