param(
    [ValidateSet('web', 'scheduler', 'migrate')]
    [Parameter(Mandatory = $true)] [string]$Kind,
    [ValidateSet('Validate', 'Deploy')] [string]$Action = 'Validate',
    [ValidateSet('validation', 'mexico', 'recovery')] [string]$Target = 'validation',
    [string]$PublicUrl = '',
    [string]$SnapshotPath = ''
)

# Read-only ARM validation against the existing environment. Secrets and the
# access token stay in memory; never emit ARM's raw response or request body.
$ErrorActionPreference = 'Stop'
if (-not $SnapshotPath) { $SnapshotPath = Join-Path $PSScriptRoot 'configuracion-aca-precorte.dpapi' }
$az = 'C:\Program Files\Microsoft SDKs\Azure\CLI2\wbin\az.cmd'
$subscription = '01186051-6113-46f7-abc5-71a3d1acb52d'
$group = 'rg-production'
$environmentName = if ($Target -eq 'mexico') { 'cae-kimora-mexico' } else { 'cae-f2x63scvgkwrq' }
$location = if ($Target -eq 'mexico') { 'mexicocentral' } else { 'eastus2' }
$environment = "/subscriptions/$subscription/resourceGroups/$group/providers/Microsoft.App/managedEnvironments/$environmentName"
$identity = "/subscriptions/$subscription/resourceGroups/$group/providers/Microsoft.ManagedIdentity/userAssignedIdentities/id-f2x63scvgkwrq"
$registry = 'crf2x63scvgkwrq.azurecr.io'
$image = "$registry/ecommerce-serverless/web-candidate@sha256:4587419c76e325a6de82d83cb7d9b30f0416310217dbca0eb90efb621a8b226e"
if ($Action -eq 'Deploy' -and $Target -eq 'validation') { throw 'El destino de validación no admite despliegues.' }
if ($PublicUrl -and $PublicUrl -notmatch '^https://[a-z0-9.-]+$') { throw 'URL pública no válida.' }

Add-Type -AssemblyName System.Security
$encrypted = [IO.File]::ReadAllBytes((Resolve-Path -LiteralPath $SnapshotPath))
$clear = [Security.Cryptography.ProtectedData]::Unprotect($encrypted, $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)
try {
    $snapshot = [Text.Encoding]::UTF8.GetString($clear) | ConvertFrom-Json
    if ($Kind -eq 'web') {
        $unit = $snapshot.app
        $templatePath = Join-Path $PSScriptRoot 'web-protegida.bicep'
    } else {
        $originalName = "$Kind-f2x63scvgkwrq"
        $unit = @($snapshot.jobs | Where-Object { $_.name -eq $originalName })[0]
        $templatePath = Join-Path $PSScriptRoot 'job-manual-protegido.bicep'
    }
    if (-not $unit -or @($unit.properties.template.containers).Count -ne 1) { throw 'Configuración inesperada.' }
    $container = $unit.properties.template.containers[0]
    $environmentVariables = @($container.env | ForEach-Object {
        if ($_.secretRef) { @{ name = $_.name; secretRef = $_.secretRef } }
        else {
            if ($_.name -match 'PASSWORD|SECRET|TOKEN|KEY' -and -not [string]::IsNullOrEmpty($_.value)) {
                throw 'La configuración contiene un valor sensible literal; usar una referencia protegida.'
            }
            $value = if ($_.name -eq 'APP_URL' -and $PublicUrl) { $PublicUrl } else { [string]$_.value }
            @{ name = $_.name; value = $value }
        }
    })
    $secrets = @($unit.properties.configuration.secrets | ForEach-Object {
        if (-not $_.name -or -not $_.keyVaultUrl -or -not $_.identity -or -not [string]::IsNullOrEmpty($_.value)) {
            throw 'Referencia de secreto incompleta o literal no permitido.'
        }
        @{ name = $_.name; keyVaultUrl = $_.keyVaultUrl; identity = $_.identity }
    })
    $runtime = @{ env = $environmentVariables; secrets = $secrets }

    $templateJson = & $az bicep build --file $templatePath --stdout 2>$null
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo compilar la plantilla.' }
    $template = ($templateJson -join "`n") | ConvertFrom-Json
    if ($template.parameters.runtimeConfig.type -ne 'secureObject') { throw 'El parámetro de configuración no es seguro.' }

    $parameters = @{
        location = @{ value = $location }
        environmentId = @{ value = $environment }
        identityId = @{ value = $identity }
        registryServer = @{ value = $registry }
        imageByDigest = @{ value = $image }
        runtimeConfig = @{ value = $runtime }
    }
    $suffix = switch ($Target) { 'mexico' { 'mexico' } 'recovery' { 'recovery' } default { 'validate-only' } }
    $resourceName = "$Kind-kimora-$suffix"
    if ($Kind -eq 'web') {
        $parameters.webName = @{ value = $resourceName }
        $parameters.ingressExternal = @{ value = $false }
        $parameters.minimumReplicas = @{ value = 1 }
    } else {
        $parameters.jobName = @{ value = $resourceName }
        $parameters.containerName = @{ value = $container.name }
        $parameters.containerCommand = @{ value = @($container.command) }
        $parameters.containerArgs = @{ value = @() }
        $parameters.replicaTimeoutSeconds = @{ value = [int]$unit.properties.configuration.replicaTimeout }
        $parameters.replicaRetryLimit = @{ value = [int]$unit.properties.configuration.replicaRetryLimit }
    }
    $body = @{ properties = @{ mode = 'Incremental'; template = $template; parameters = $parameters } } | ConvertTo-Json -Depth 100 -Compress
    $token = & $az account get-access-token --resource 'https://management.azure.com/' --query accessToken -o tsv --only-show-errors
    if ($LASTEXITCODE -ne 0 -or -not $token) { throw 'No se obtuvo autorización ARM.' }
    $environmentUrl = "https://management.azure.com${environment}?api-version=2024-03-01"
    $stage = 'comprobar entorno'
    try {
        $headers = @{ Authorization = "Bearer $token" }
        $environmentResource = Invoke-RestMethod -Uri $environmentUrl -Headers $headers -Method Get
        $normalizedLocation = ([string]$environmentResource.location).Replace(' ', '').ToLowerInvariant()
        if ($normalizedLocation -ne $location -or $environmentResource.properties.provisioningState -ne 'Succeeded') {
            throw 'El entorno no está listo o no corresponde a la región esperada.'
        }
        $type = if ($Kind -eq 'web') { 'containerApps' } else { 'jobs' }
        $stage = 'comprobar nombre disponible'
        $resourceUrl = "https://management.azure.com/subscriptions/$subscription/resourceGroups/$group/providers/Microsoft.App/$type/${resourceName}?api-version=2024-03-01"
        $exists = $false
        try { $null = Invoke-RestMethod -Uri $resourceUrl -Headers $headers -Method Get; $exists = $true }
        catch {
            if (-not $_.Exception.Response -or [int]$_.Exception.Response.StatusCode -ne 404) { throw 'No se pudo comprobar si el recurso existe.' }
        }
        if ($exists) { throw 'El nombre de destino ya existe; se evita modificarlo.' }
        $deploymentName = "kimora-$Kind-$suffix-$(Get-Date -Format yyyyMMddHHmmss)"
        $base = "https://management.azure.com/subscriptions/$subscription/resourcegroups/$group/providers/Microsoft.Resources/deployments/$deploymentName"
        if ($Action -eq 'Validate') {
            $stage = 'validar plantilla'
            $url = "${base}/validate?api-version=2022-09-01"
            $response = Invoke-RestMethod -Uri $url -Method Post -Headers $headers -ContentType 'application/json' -Body ([Text.Encoding]::UTF8.GetBytes($body))
            if ($response.error -or $response.properties.provisioningState -ne 'Succeeded') { throw 'Azure no confirmó la validación.' }
            Write-Output "Validación ARM de $Kind completada; no se creó ni modificó ningún recurso."
        } else {
            $stage = 'desplegar plantilla'
            $url = "${base}?api-version=2022-09-01"
            $response = Invoke-RestMethod -Uri $url -Method Put -Headers $headers -ContentType 'application/json' -Body ([Text.Encoding]::UTF8.GetBytes($body))
            for ($attempt = 0; $attempt -lt 90; $attempt++) {
                $response = Invoke-RestMethod -Uri $url -Headers $headers -Method Get
                $state = $response.properties.provisioningState
                if ($state -eq 'Succeeded') { Write-Output "Despliegue de $Kind completado: $resourceName"; return }
                if ($state -in @('Failed', 'Canceled')) { throw "Despliegue no completado: $state" }
                Start-Sleep -Seconds 10
            }
            throw 'Tiempo de espera agotado; comprobar el estado antes de reintentar.'
        }
    } catch {
        $httpStatus = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { 0 }
        Write-Output "La operación ARM de $Kind falló al $stage (HTTP $httpStatus); respuesta omitida para proteger configuración. Verificar estado en Azure antes de reintentar."
        exit 1
    } finally { $token = $null; $body = $null; $response = $null }
} finally {
    [Array]::Clear($clear, 0, $clear.Length)
    $snapshot = $null; $runtime = $null
}
