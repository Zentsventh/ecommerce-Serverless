targetScope = 'resourceGroup'

param location string = 'mexicocentral'
param environmentName string = 'cae-kimora-mexico'
param identityName string = 'id-f2x63scvgkwrq'
param registryName string = 'crf2x63scvgkwrq'
param keyVaultName string = 'kv-f2x63scvgkwrq'
param containerImage string
param appUrl string = 'https://ferreteriakimora.me'
param dbHost string
param dbDatabase string = 'ecommerce'
param dbUsername string = 'kimora_app'
param storageName string
param storageContainer string = 'media'
param storagePrivateContainer string = 'private'
param whatsappApiVersion string = 'v27.0'
param allowedOrigins string = 'ferreteriakimora.me'

@secure()
param geminiApiKey string
@secure()
param geminiApiKeySecondary string
@secure()
param groqApiKey string
@secure()
param groqApiKeySecondary string
@secure()
param whatsappToken string
@secure()
param whatsappPhoneNumberId string
@secure()
param whatsappBusinessAccountId string
@secure()
param whatsappVerifyToken string
@secure()
param whatsappAppSecret string
@secure()
param reverbAppId string
@secure()
param reverbAppKey string
@secure()
param reverbAppSecret string

var workerName = 'worker-kimora-mexico'
var reverbName = 'reverb-kimora-mexico'

resource environment 'Microsoft.App/managedEnvironments@2024-03-01' existing = {
  name: environmentName
}

resource identity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' existing = {
  name: identityName
}

resource registry 'Microsoft.ContainerRegistry/registries@2023-07-01' existing = {
  name: registryName
}

resource vault 'Microsoft.KeyVault/vaults@2023-07-01' existing = {
  name: keyVaultName
}

var sharedSecrets = [
  { name: 'app-key', keyVaultUrl: '${vault.properties.vaultUri}secrets/app-key', identity: identity.id }
  { name: 'db-app-password', keyVaultUrl: '${vault.properties.vaultUri}secrets/db-app-password', identity: identity.id }
  { name: 'storage-key', keyVaultUrl: '${vault.properties.vaultUri}secrets/storage-key', identity: identity.id }
]

var integrationSecrets = [
  { name: 'gemini-api-key', value: geminiApiKey }
  { name: 'gemini-api-key-alt', value: geminiApiKeySecondary }
  { name: 'groq-api-key', value: groqApiKey }
  { name: 'groq-api-key-alt', value: groqApiKeySecondary }
  { name: 'whatsapp-token', value: whatsappToken }
  { name: 'whatsapp-phone-id', value: whatsappPhoneNumberId }
  { name: 'whatsapp-waba-id', value: whatsappBusinessAccountId }
  { name: 'whatsapp-verify', value: whatsappVerifyToken }
  { name: 'whatsapp-app-secret', value: whatsappAppSecret }
]

var realtimeSecrets = [
  { name: 'reverb-app-id', value: reverbAppId }
  { name: 'reverb-app-key', value: reverbAppKey }
  { name: 'reverb-app-secret', value: reverbAppSecret }
]

var reverbHost = '${reverbName}.${environment.properties.defaultDomain}'

var commonEnv = [
  { name: 'APP_ENV', value: 'production' }
  { name: 'APP_DEBUG', value: 'false' }
  { name: 'APP_KEY', secretRef: 'app-key' }
  { name: 'APP_NAME', value: 'KIMORA' }
  { name: 'APP_URL', value: appUrl }
  { name: 'APP_LOCALE', value: 'es' }
  { name: 'APP_TIMEZONE', value: 'America/Lima' }
  { name: 'ASSET_URL', value: appUrl }
  { name: 'LOG_CHANNEL', value: 'stderr' }
  { name: 'DB_CONNECTION', value: 'mysql' }
  { name: 'DB_HOST', value: dbHost }
  { name: 'DB_PORT', value: '3306' }
  { name: 'DB_DATABASE', value: dbDatabase }
  { name: 'DB_USERNAME', value: dbUsername }
  { name: 'DB_PASSWORD', secretRef: 'db-app-password' }
  { name: 'MYSQL_ATTR_SSL_CA', value: '/etc/ssl/certs/ca-certificates.crt' }
  { name: 'MYSQL_ATTR_SSL_VERIFY_SERVER_CERT', value: 'true' }
  { name: 'SESSION_DRIVER', value: 'database' }
  { name: 'SESSION_SECURE_COOKIE', value: 'true' }
  { name: 'SESSION_SAME_SITE', value: 'lax' }
  { name: 'CACHE_STORE', value: 'database' }
  { name: 'QUEUE_CONNECTION', value: 'database' }
  { name: 'MAIL_MAILER', value: 'log' }
  { name: 'AZURE_FILESYSTEM_ENABLED', value: 'true' }
  { name: 'AZURE_STORAGE_NAME', value: storageName }
  { name: 'AZURE_STORAGE_KEY', secretRef: 'storage-key' }
  { name: 'AZURE_STORAGE_CONTAINER', value: storageContainer }
  { name: 'AZURE_STORAGE_PRIVATE_CONTAINER', value: storagePrivateContainer }
  { name: 'WHATSAPP_MEDIA_DISK', value: 'local' }
]

var integrationsEnv = [
  { name: 'GEMINI_API_KEY', secretRef: 'gemini-api-key' }
  { name: 'GEMINI_API_KEY_SECONDARY', secretRef: 'gemini-api-key-alt' }
  { name: 'GROQ_API_KEY', secretRef: 'groq-api-key' }
  { name: 'GROQ_API_KEY_SECONDARY', secretRef: 'groq-api-key-alt' }
  { name: 'WHATSAPP_TOKEN', secretRef: 'whatsapp-token' }
  { name: 'WHATSAPP_PHONE_NUMBER_ID', secretRef: 'whatsapp-phone-id' }
  { name: 'WHATSAPP_BUSINESS_ACCOUNT_ID', secretRef: 'whatsapp-waba-id' }
  { name: 'WHATSAPP_VERIFY_TOKEN', secretRef: 'whatsapp-verify' }
  { name: 'WHATSAPP_APP_SECRET', secretRef: 'whatsapp-app-secret' }
  { name: 'WHATSAPP_API_VERSION', value: whatsappApiVersion }
]

var realtimeEnv = [
  { name: 'BROADCAST_CONNECTION', value: 'reverb' }
  { name: 'REVERB_APP_ID', secretRef: 'reverb-app-id' }
  { name: 'REVERB_APP_KEY', secretRef: 'reverb-app-key' }
  { name: 'REVERB_APP_SECRET', secretRef: 'reverb-app-secret' }
  { name: 'REVERB_HOST', value: reverbHost }
  { name: 'REVERB_PORT', value: '443' }
  { name: 'REVERB_SCHEME', value: 'https' }
  { name: 'REVERB_ALLOWED_ORIGINS', value: allowedOrigins }
]

resource worker 'Microsoft.App/containerApps@2024-03-01' = {
  name: workerName
  location: location
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: { '${identity.id}': {} }
  }
  properties: {
    environmentId: environment.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      registries: [{ server: registry.properties.loginServer, identity: identity.id }]
      secrets: concat(sharedSecrets, integrationSecrets, realtimeSecrets)
    }
    template: {
      containers: [{
        name: 'worker'
        image: containerImage
        command: ['start-app', 'queue']
        env: concat(commonEnv, integrationsEnv, realtimeEnv)
        resources: { cpu: json('0.5'), memory: '1Gi' }
      }]
      scale: { minReplicas: 1, maxReplicas: 1 }
    }
  }
}

resource reverb 'Microsoft.App/containerApps@2024-03-01' = {
  name: reverbName
  location: location
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: { '${identity.id}': {} }
  }
  properties: {
    environmentId: environment.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: { external: true, targetPort: 8080, transport: 'auto', allowInsecure: false }
      registries: [{ server: registry.properties.loginServer, identity: identity.id }]
      secrets: concat(sharedSecrets, realtimeSecrets)
    }
    template: {
      containers: [{
        name: 'reverb'
        image: containerImage
        command: ['start-app', 'reverb']
        env: concat(commonEnv, realtimeEnv, [
          { name: 'REVERB_SERVER_HOST', value: '0.0.0.0' }
          { name: 'REVERB_SERVER_PORT', value: '8080' }
        ])
        resources: { cpu: json('0.25'), memory: '0.5Gi' }
        probes: [
          { type: 'Startup', tcpSocket: { port: 8080 }, periodSeconds: 5, failureThreshold: 30 }
          { type: 'Liveness', tcpSocket: { port: 8080 }, periodSeconds: 30, failureThreshold: 3 }
          { type: 'Readiness', tcpSocket: { port: 8080 }, periodSeconds: 10, failureThreshold: 3 }
        ]
      }]
      scale: { minReplicas: 1, maxReplicas: 1 }
    }
  }
}

output WORKER_NAME string = worker.name
output REVERB_NAME string = reverb.name
output REVERB_HOST string = reverbHost
output REVERB_URI string = 'wss://${reverbHost}'
