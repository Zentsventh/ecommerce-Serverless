param(
    [string]$OutputFile = (Join-Path $PSScriptRoot 'inventario-azure-saneado.json')
)

# Lectura exclusiva. Cada consulta proyecta únicamente campos explícitos;
# no exporta valores de env, secretos, ni configuraciones completas.
$ErrorActionPreference = 'Stop'
$cli = 'C:\Program Files\Microsoft SDKs\Azure\CLI2\wbin\az.cmd'
if (-not (Test-Path -LiteralPath $cli)) { throw 'Azure CLI no está disponible en la ruta esperada.' }
function Read-AzureJson([string[]]$Arguments) {
    $result = & $cli @Arguments --only-show-errors --output json
    if ($LASTEXITCODE -ne 0) { throw 'Falló una consulta de Azure; no se generó un inventario completo.' }
    return ($result | ConvertFrom-Json)
}
$rg = 'rg-production'
$appQuery = "[].{name:name,location:location,environmentId:properties.managedEnvironmentId,state:properties.provisioningState,identityType:identity.type,images:properties.template.containers[].image,environment:properties.template.containers[].env[].{name:name,secretRef:secretRef},containers:properties.template.containers[].{name:name,resources:resources,probes:probes[].{type:type,path:httpGet.path,port:httpGet.port,threshold:failureThreshold,periodSeconds:periodSeconds}},ingress:{external:properties.configuration.ingress.external,targetPort:properties.configuration.ingress.targetPort,transport:properties.configuration.ingress.transport,fqdn:properties.configuration.ingress.fqdn,traffic:properties.configuration.ingress.traffic},minReplicas:properties.template.scale.minReplicas,maxReplicas:properties.template.scale.maxReplicas,polling:properties.template.scale.pollingInterval,cooldown:properties.template.scale.cooldownPeriod,scaleRules:properties.template.scale.rules[].{name:name,httpConcurrency:http.metadata.concurrentRequests},revisionMode:properties.configuration.activeRevisionsMode,secrets:properties.configuration.secrets[].{name:name,keyVaultUrl:keyVaultUrl,identity:identity},registries:properties.configuration.registries[].{server:server,identity:identity}}"
$jobQuery = "[].{name:name,location:location,environmentId:properties.environmentId,identityType:identity.type,images:properties.template.containers[].image,environment:properties.template.containers[].env[].{name:name,secretRef:secretRef},containers:properties.template.containers[].{name:name,resources:resources},triggerType:properties.configuration.triggerType,schedule:properties.configuration.scheduleTriggerConfig,replicaTimeout:properties.configuration.replicaTimeout,replicaRetryLimit:properties.configuration.replicaRetryLimit,secrets:properties.configuration.secrets[].{name:name,keyVaultUrl:keyVaultUrl,identity:identity},registries:properties.configuration.registries[].{server:server,identity:identity}}"
$environmentQuery = '{name:name,location:location,provisioningState:properties.provisioningState,domain:properties.defaultDomain,infrastructureSubnetId:properties.vnetConfiguration.infrastructureSubnetId,internal:properties.vnetConfiguration.internal,profiles:properties.workloadProfiles,logDestination:properties.appLogsConfiguration.destination,logCustomerId:properties.appLogsConfiguration.logAnalyticsConfiguration.customerId,zoneRedundant:properties.zoneRedundant}'
$dbQuery = '{name:name,location:location,version:version,state:state,network:network,backup:backup,storage:storage,sku:sku,highAvailability:highAvailability}'
$networkQuery = '[].{name:name,location:location,addressSpace:addressSpace.addressPrefixes,subnets:subnets[].{name:name,prefix:addressPrefix,delegations:delegations[].serviceName},peerings:virtualNetworkPeerings[].{name:name,state:peeringState,remote:remoteVirtualNetwork.id}}'
$dnsQuery = '[].{name:name,state:virtualNetworkLinkState,registration:registrationEnabled,vnet:virtualNetwork.id}'
$manifestQuery = '{digest:digest,created:createdTime,canDelete:changeableAttributes.deleteEnabled,canWrite:changeableAttributes.writeEnabled}'
$rbacQuery = '[].{role:roleDefinitionName,scope:scope,principalType:principalType}'
$vaultQuery = '{name:name,location:location,rbac:properties.enableRbacAuthorization,publicNetworkAccess:properties.publicNetworkAccess,accessPolicies:properties.accessPolicies[].{objectId:objectId,permissions:permissions}}'
$inventory = [ordered]@{
    generatedUtc = [DateTime]::UtcNow.ToString('o')
    explanation = 'Inventario parcial saneado: no contiene valores de entorno ni credenciales; no basta para restauración completa.'
    applications = @(Read-AzureJson @('containerapp','list','-g',$rg,'--query',$appQuery))
    jobs = @(Read-AzureJson @('containerapp','job','list','-g',$rg,'--query',$jobQuery))
    environment = Read-AzureJson @('containerapp','env','show','-g',$rg,'-n','cae-f2x63scvgkwrq','--query',$environmentQuery)
    mysql = Read-AzureJson @('mysql','flexible-server','show','-g',$rg,'-n','mysql-f2x63scvgkwrq-gz6te','--query',$dbQuery)
    networks = @(Read-AzureJson @('network','vnet','list','-g',$rg,'--query',$networkQuery))
    privateDnsLinks = @(Read-AzureJson @('network','private-dns','link','vnet','list','-g',$rg,'-z','private.mysql.database.azure.com','--query',$dnsQuery))
    deployedImageTagManifest = Read-AzureJson @('acr','repository','show','-n','crf2x63scvgkwrq','--image','ecommerce-serverless/web-production:azd-deploy-1796980248','--query',$manifestQuery)
    identityRoles = @(Read-AzureJson @('role','assignment','list','--assignee-object-id','768db1e5-dbfd-4fca-94a1-4a03bc657bf7','--include-inherited','--all','--query',$rbacQuery))
    keyVault = Read-AzureJson @('keyvault','show','-g',$rg,'-n','kv-f2x63scvgkwrq','--query',$vaultQuery)
}
$json = $inventory | ConvertTo-Json -Depth 40
[System.IO.File]::WriteAllText($OutputFile, $json, [System.Text.UTF8Encoding]::new($false))
Write-Output "Inventario saneado escrito en $OutputFile"
