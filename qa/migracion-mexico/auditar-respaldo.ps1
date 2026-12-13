param([string]$InputPath = (Join-Path $PSScriptRoot 'configuracion-aca.dpapi'))

# Lectura local: emite únicamente metadatos y conteos; nunca valores de variables.
# No constituye una restauración ni verifica el acceso a los secretos de Key Vault.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$bytes = [System.Security.Cryptography.ProtectedData]::Unprotect(
    [System.IO.File]::ReadAllBytes($InputPath), $null,
    [System.Security.Cryptography.DataProtectionScope]::CurrentUser)
try {
    $snapshot = [Text.Encoding]::UTF8.GetString($bytes) | ConvertFrom-Json
    if ($snapshot.schemaVersion -ne 1 -or !$snapshot.environment -or !$snapshot.app -or @($snapshot.jobs).Count -ne 2) {
        throw 'La estructura del respaldo no contiene los recursos esperados.'
    }
    $resources = @($snapshot.app) + @($snapshot.jobs)
    $findings = @()
    foreach ($resource in $resources) {
        $secrets = @($resource.properties.configuration.secrets)
        $secretNames = @($secrets | ForEach-Object { $_.name })
        $containers = @($resource.properties.template.containers)
        $unresolved = @()
        $literalCount = 0
        $referenceCount = 0
        foreach ($container in $containers) {
            foreach ($variable in @($container.env)) {
                if ($variable.secretRef) {
                    $referenceCount++
                    if ($variable.secretRef -notin $secretNames) { $unresolved += $variable.name }
                } elseif ($variable.PSObject.Properties.Name -contains 'value') { $literalCount++ }
            }
        }
        $noVault = @($secrets | Where-Object { -not $_.keyVaultUrl } | ForEach-Object { $_.name })
        $findings += [ordered]@{
            resource = $resource.name
            containers = $containers.Count
            variablesLiteralCount = $literalCount
            secretReferencesCount = $referenceCount
            unresolvedSecretReferenceVariables = $unresolved
            secretsWithoutKeyVaultReference = $noVault
            identityType = $resource.identity.type
        }
    }
    [ordered]@{
        capturedUtc = $snapshot.capturedUtc
        environmentName = $snapshot.environment.name
        appMinimumReplicas = $snapshot.app.properties.template.scale.minReplicas
        appMaximumReplicas = $snapshot.app.properties.template.scale.maxReplicas
        appIngressExternal = $snapshot.app.properties.configuration.ingress.external
        appTargetPort = $snapshot.app.properties.configuration.ingress.targetPort
        jobs = @($snapshot.jobs | ForEach-Object { [ordered]@{ name = $_.name; trigger = $_.properties.configuration.triggerType } })
        resources = $findings
        limitations = 'Solo estructura del respaldo: no verifica valores correctos, permisos, referencias alcanzables ni restauración.'
    } | ConvertTo-Json -Depth 10
} finally {
    [Array]::Clear($bytes, 0, $bytes.Length)
    $snapshot = $null
}
