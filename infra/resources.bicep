targetScope = 'resourceGroup'

@minLength(3)
param environmentName string
param location string = resourceGroup().location
param mysqlLocation string = location
@secure()
param appKey string
@secure()
param databasePassword string
@secure()
param databaseAppPassword string
@allowed(['true', 'false'])
param createDatabase string = 'true'
@allowed(['kimora_app'])
param databaseAppUsername string
@allowed(['true', 'false'])
param databaseAppUserActive string
@allowed(['true', 'false'])
param webIngressExternal string
@minLength(1)
param schedulerCronExpression string
@minLength(1)
param containerImage string
param databaseAdmin string = 'kimoraadmin'
param databaseName string = 'ecommerce'
param minWebReplicas int = 0
param maxWebReplicas int = 3

var suffix = uniqueString(subscription().id, resourceGroup().id, environmentName)
var storageName = 'st${suffix}'
var registryName = 'cr${suffix}'
var vaultName = 'kv-${suffix}'
var mysqlName = 'mysql-${suffix}-${take(uniqueString(mysqlLocation), 5)}'
var mysqlNetworkName = 'vnet-db-${take(uniqueString(mysqlLocation), 5)}-${suffix}'
var appToMysqlPeeringName = 'peer-db-${take(uniqueString(mysqlLocation), 5)}-${suffix}'
var mysqlToAppPeeringName = 'peer-app-${take(uniqueString(mysqlLocation), 5)}-${suffix}'
var mysqlDnsLinkName = 'link-db-${take(uniqueString(mysqlLocation), 5)}-${suffix}'
var mysqlNetworkAddressPrefix = mysqlLocation == 'centralus'
  ? '10.44.0'
  : (mysqlLocation == 'westus2'
    ? '10.45.0'
    : (mysqlLocation == 'mexicocentral' ? '10.46.0' : (mysqlLocation == 'brazilsouth' ? '10.47.0' : '10.43.0')))
var appName = 'web-${suffix}'
var jobName = 'scheduler-${suffix}'
var migrateName = 'migrate-${suffix}'

resource network 'Microsoft.Network/virtualNetworks@2024-05-01' = {
  name: 'vnet-${suffix}'
  location: location
  properties: {
    addressSpace: { addressPrefixes: ['10.42.0.0/23'] }
    subnets: [
      {
        name: 'container-apps'
        properties: {
          addressPrefix: '10.42.0.0/27'
          delegations: [{ name: 'aca', properties: { serviceName: 'Microsoft.App/environments' } }]
        }
      }
      {
        name: 'mysql'
        properties: {
          addressPrefix: '10.42.0.32/27'
          delegations: [{ name: 'mysql', properties: { serviceName: 'Microsoft.DBforMySQL/flexibleServers' } }]
        }
      }
    ]
  }
}

resource mysqlDns 'Microsoft.Network/privateDnsZones@2024-06-01' = {
  name: 'private.mysql.database.azure.com'
  location: 'global'
}
resource mysqlDnsLink 'Microsoft.Network/privateDnsZones/virtualNetworkLinks@2024-06-01' = {
  parent: mysqlDns
  name: 'link-${suffix}'
  location: 'global'
  properties: {
    registrationEnabled: false
    virtualNetwork: { id: network.id }
  }
}

resource mysqlNetwork 'Microsoft.Network/virtualNetworks@2024-05-01' = {
  name: mysqlNetworkName
  location: mysqlLocation
  properties: {
    addressSpace: { addressPrefixes: ['${mysqlNetworkAddressPrefix}.0/24'] }
    subnets: [
      {
        name: 'mysql'
        properties: {
          addressPrefix: '${mysqlNetworkAddressPrefix}.0/27'
          delegations: [{ name: 'mysql', properties: { serviceName: 'Microsoft.DBforMySQL/flexibleServers' } }]
        }
      }
    ]
  }
}
resource mysqlNetworkDnsLink 'Microsoft.Network/privateDnsZones/virtualNetworkLinks@2024-06-01' = {
  parent: mysqlDns
  name: mysqlDnsLinkName
  location: 'global'
  properties: {
    registrationEnabled: false
    virtualNetwork: { id: mysqlNetwork.id }
  }
}
resource appToMysqlPeering 'Microsoft.Network/virtualNetworks/virtualNetworkPeerings@2024-05-01' = {
  parent: network
  name: appToMysqlPeeringName
  properties: {
    remoteVirtualNetwork: { id: mysqlNetwork.id }
    allowVirtualNetworkAccess: true
    allowForwardedTraffic: false
    allowGatewayTransit: false
    useRemoteGateways: false
  }
}
resource mysqlToAppPeering 'Microsoft.Network/virtualNetworks/virtualNetworkPeerings@2024-05-01' = {
  parent: mysqlNetwork
  name: mysqlToAppPeeringName
  properties: {
    remoteVirtualNetwork: { id: network.id }
    allowVirtualNetworkAccess: true
    allowForwardedTraffic: false
    allowGatewayTransit: false
    useRemoteGateways: false
  }
}

resource mysql 'Microsoft.DBforMySQL/flexibleServers@2023-12-30' = {
  name: mysqlName
  location: mysqlLocation
  sku: { name: 'Standard_B1ms', tier: 'Burstable' }
  properties: {
    version: '8.0.21'
    administratorLogin: databaseAdmin
    administratorLoginPassword: databasePassword
    storage: { storageSizeGB: 20, autoGrow: 'Disabled' }
    backup: { backupRetentionDays: 7, geoRedundantBackup: 'Disabled' }
    network: {
      delegatedSubnetResourceId: mysqlNetwork.properties.subnets[0].id
      privateDnsZoneResourceId: mysqlDns.id
      publicNetworkAccess: 'Disabled'
    }
    highAvailability: { mode: 'Disabled' }
  }
  dependsOn: [mysqlDnsLink, mysqlNetworkDnsLink, appToMysqlPeering, mysqlToAppPeering]
}
resource db 'Microsoft.DBforMySQL/flexibleServers/databases@2023-12-30' = if (createDatabase == 'true') {
  parent: mysql
  name: databaseName
  properties: { charset: 'utf8mb4', collation: 'utf8mb4_unicode_ci' }
}

resource registry 'Microsoft.ContainerRegistry/registries@2023-07-01' = {
  name: registryName
  location: location
  sku: { name: 'Basic' }
  properties: { adminUserEnabled: false, publicNetworkAccess: 'Enabled' }
}
resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: storageName
  location: location
  sku: { name: 'Standard_LRS' }
  kind: 'StorageV2'
  properties: {
    accessTier: 'Hot'
    supportsHttpsTrafficOnly: true
    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: true
    allowSharedKeyAccess: true
    publicNetworkAccess: 'Enabled'
  }
}
resource blobService 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = {
  parent: storage
  name: 'default'
  properties: { deleteRetentionPolicy: { enabled: true, days: 7 } }
}
resource publicMedia 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blobService
  name: 'media'
  properties: { publicAccess: 'Blob' }
}
resource privateMedia 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blobService
  name: 'private'
  properties: { publicAccess: 'None' }
}

resource identity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-${suffix}'
  location: location
}
resource acrPull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(registry.id, identity.id, 'AcrPull')
  scope: registry
  properties: {
    principalId: identity.properties.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '7f951dda-4ed3-4680-a7ca-43fe172d538d')
  }
}
resource vault 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: vaultName
  location: location
  properties: {
    tenantId: subscription().tenantId
    sku: { family: 'A', name: 'standard' }
    enableRbacAuthorization: false
    enableSoftDelete: true
    softDeleteRetentionInDays: 7
    accessPolicies: [{ tenantId: subscription().tenantId, objectId: identity.properties.principalId, permissions: { secrets: ['get'] } }]
  }
}
resource appKeySecret 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: vault
  name: 'app-key'
  properties: { value: appKey }
}
resource dbPasswordSecret 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: vault
  name: 'db-password'
  properties: { value: databasePassword }
}
resource dbAppPasswordSecret 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: vault
  name: 'db-app-password'
  properties: { value: databaseAppPassword }
}
resource storageKeySecret 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: vault
  name: 'storage-key'
  properties: { value: storage.listKeys().keys[0].value }
}

resource logs 'Microsoft.OperationalInsights/workspaces@2022-10-01' = {
  name: 'log-${suffix}'
  location: location
  properties: { sku: { name: 'PerGB2018' }, retentionInDays: 30 }
}
resource environment 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: 'cae-${suffix}'
  location: location
  properties: {
    workloadProfiles: [{ name: 'Consumption', workloadProfileType: 'Consumption' }]
    vnetConfiguration: { infrastructureSubnetId: network.properties.subnets[0].id, internal: false }
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: { customerId: logs.properties.customerId, sharedKey: logs.listKeys().primarySharedKey }
    }
  }
}

var runtimeSecrets = [
  { name: 'app-key', keyVaultUrl: appKeySecret.properties.secretUri, identity: identity.id }
  { name: 'db-app-password', keyVaultUrl: dbAppPasswordSecret.properties.secretUri, identity: identity.id }
  { name: 'storage-key', keyVaultUrl: storageKeySecret.properties.secretUri, identity: identity.id }
]
var webSecrets = databaseAppUserActive == 'true'
  ? runtimeSecrets
  : concat(runtimeSecrets, [{ name: 'db-password', keyVaultUrl: dbPasswordSecret.properties.secretUri, identity: identity.id }])
var jobSecrets = concat(runtimeSecrets, [{ name: 'db-password', keyVaultUrl: dbPasswordSecret.properties.secretUri, identity: identity.id }])
var commonEnv = [
  { name: 'APP_ENV', value: 'production' }
  { name: 'APP_DEBUG', value: 'false' }
  { name: 'APP_KEY', secretRef: 'app-key' }
  { name: 'APP_URL', value: 'https://${appName}.${environment.properties.defaultDomain}' }
  { name: 'LOG_CHANNEL', value: 'stderr' }
  { name: 'DB_CONNECTION', value: 'mysql' }
  { name: 'DB_HOST', value: mysql.properties.fullyQualifiedDomainName }
  { name: 'DB_PORT', value: '3306' }
  { name: 'DB_DATABASE', value: databaseName }
  { name: 'MYSQL_ATTR_SSL_CA', value: '/etc/ssl/certs/ca-certificates.crt' }
  { name: 'MYSQL_ATTR_SSL_VERIFY_SERVER_CERT', value: 'true' }
  { name: 'SESSION_DRIVER', value: 'database' }
  { name: 'SESSION_SECURE_COOKIE', value: 'true' }
  { name: 'CACHE_STORE', value: 'database' }
  { name: 'QUEUE_CONNECTION', value: 'database' }
  { name: 'MAIL_MAILER', value: 'log' }
  { name: 'BROADCAST_CONNECTION', value: 'log' }
  { name: 'AZURE_FILESYSTEM_ENABLED', value: 'true' }
  { name: 'AZURE_STORAGE_NAME', value: storage.name }
  { name: 'AZURE_STORAGE_KEY', secretRef: 'storage-key' }
  { name: 'AZURE_STORAGE_CONTAINER', value: publicMedia.name }
  { name: 'AZURE_STORAGE_PRIVATE_CONTAINER', value: privateMedia.name }
  { name: 'WHATSAPP_MEDIA_DISK', value: 'local' }
]
var runtimeDatabaseEnv = databaseAppUserActive == 'true'
  ? [
      { name: 'DB_USERNAME', value: databaseAppUsername }
      { name: 'DB_PASSWORD', secretRef: 'db-app-password' }
    ]
  : [
      { name: 'DB_USERNAME', value: databaseAdmin }
      { name: 'DB_PASSWORD', secretRef: 'db-password' }
    ]
var migrationDatabaseEnv = [
  { name: 'DB_USERNAME', value: databaseAdmin }
  { name: 'DB_PASSWORD', secretRef: 'db-password' }
  { name: 'DB_APP_USERNAME', value: databaseAppUsername }
  { name: 'DB_APP_PASSWORD', secretRef: 'db-app-password' }
]
var backupEnv = [
  { name: 'DB_BACKUP_CONNECTION', value: 'mysql_backup' }
  { name: 'DB_BACKUP_USERNAME', value: databaseAdmin }
  { name: 'DB_BACKUP_PASSWORD', secretRef: 'db-password' }
  { name: 'DB_BACKUP_OFFSITE_DISK', value: 'local' }
  { name: 'DB_BACKUP_RETENTION_DAYS', value: '30' }
]

resource web 'Microsoft.App/containerApps@2024-03-01' = {
  name: appName
  location: location
  tags: { 'azd-env-name': environmentName, 'azd-service-name': 'web' }
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${identity.id}': {} } }
  properties: {
    environmentId: environment.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: { external: webIngressExternal == 'true', targetPort: 8080, transport: 'http', allowInsecure: false }
      registries: [{ server: registry.properties.loginServer, identity: identity.id }]
      secrets: webSecrets
    }
    template: {
      containers: [{
        name: 'web'
        image: containerImage
        env: concat(commonEnv, runtimeDatabaseEnv)
        resources: { cpu: json('0.5'), memory: '1Gi' }
        probes: [
          { type: 'Startup', httpGet: { path: '/up', port: 8080 }, periodSeconds: 5, failureThreshold: 30 }
          { type: 'Liveness', httpGet: { path: '/up', port: 8080 }, periodSeconds: 30, failureThreshold: 3 }
          { type: 'Readiness', httpGet: { path: '/up', port: 8080 }, periodSeconds: 10, failureThreshold: 3 }
        ]
      }]
      scale: {
        minReplicas: minWebReplicas
        maxReplicas: maxWebReplicas
        rules: [{ name: 'http', http: { metadata: { concurrentRequests: '20' } } }]
      }
    }
  }
  dependsOn: [acrPull]
}

resource scheduler 'Microsoft.App/jobs@2024-03-01' = {
  name: jobName
  location: location
  tags: { 'azd-env-name': environmentName, 'azd-service-name': 'scheduler' }
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${identity.id}': {} } }
  properties: {
    environmentId: environment.id
    workloadProfileName: 'Consumption'
    configuration: {
      triggerType: 'Schedule'
      replicaTimeout: 300
      replicaRetryLimit: 1
      scheduleTriggerConfig: { cronExpression: schedulerCronExpression, parallelism: 1, replicaCompletionCount: 1 }
      registries: [{ server: registry.properties.loginServer, identity: identity.id }]
      secrets: jobSecrets
    }
    template: { containers: [{ name: 'scheduler', image: containerImage, command: ['start-app', 'scheduler'], env: concat(commonEnv, runtimeDatabaseEnv, backupEnv), resources: { cpu: json('0.5'), memory: '1Gi' } }] }
  }
  dependsOn: [acrPull]
}

resource migrate 'Microsoft.App/jobs@2024-03-01' = {
  name: migrateName
  location: location
  tags: { 'azd-env-name': environmentName, 'azd-service-name': 'migrate' }
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${identity.id}': {} } }
  properties: {
    environmentId: environment.id
    workloadProfileName: 'Consumption'
    configuration: {
      triggerType: 'Manual'
      replicaTimeout: 1800
      replicaRetryLimit: 0
      manualTriggerConfig: { parallelism: 1, replicaCompletionCount: 1 }
      registries: [{ server: registry.properties.loginServer, identity: identity.id }]
      secrets: jobSecrets
    }
    template: { containers: [{ name: 'migrate', image: containerImage, command: ['start-app', 'migrate'], env: concat(commonEnv, migrationDatabaseEnv), resources: { cpu: json('0.5'), memory: '1Gi' } }] }
  }
  dependsOn: [acrPull]
}

output WEB_URI string = 'https://${web.properties.configuration.ingress.fqdn}'
output MYSQL_HOST string = mysql.properties.fullyQualifiedDomainName
output KEYVAULT_NAME string = vault.name
output ACR_NAME string = registry.name
output ACR_ENDPOINT string = registry.properties.loginServer
output IDENTITY_ID string = identity.id
output STORAGE_NAME string = storage.name
output WEB_NAME string = web.name
output SCHEDULER_NAME string = scheduler.name
output MIGRATE_NAME string = migrate.name
