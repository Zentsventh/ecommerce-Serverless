targetScope = 'resourceGroup'

param location string
param suffix string
param storageName string
param storageId string
param webUri string
param logWorkspaceId string
param publisherEmail string
param allowedOrigin string

resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' existing = {
  name: storageName
}

resource functionIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-func-${suffix}'
  location: location
}

resource deploymentContainer 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  name: '${storageName}/default/function-deployments'
  properties: { publicAccess: 'None' }
}

resource functionPlan 'Microsoft.Web/serverfarms@2024-04-01' = {
  name: 'plan-func-${suffix}'
  location: location
  kind: 'functionapp'
  sku: { name: 'FC1', tier: 'FlexConsumption' }
  properties: { reserved: true }
}

resource insights 'Microsoft.Insights/components@2020-02-02' = {
  name: 'appi-func-${suffix}'
  location: location
  kind: 'web'
  properties: {
    Application_Type: 'web'
    WorkspaceResourceId: logWorkspaceId
  }
}

resource functionApp 'Microsoft.Web/sites@2024-04-01' = {
  name: 'func-kimora-${suffix}'
  location: location
  kind: 'functionapp,linux'
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${functionIdentity.id}': {} } }
  properties: {
    serverFarmId: functionPlan.id
    httpsOnly: true
    siteConfig: {
      minTlsVersion: '1.2'
      appSettings: [
        { name: 'FUNCTIONS_WORKER_RUNTIME', value: 'python' }
        { name: 'FUNCTIONS_EXTENSION_VERSION', value: '~4' }
        { name: 'AzureWebJobsStorage__accountName', value: storageName }
        { name: 'AzureWebJobsStorage__credential', value: 'managedidentity' }
        { name: 'AzureWebJobsStorage__clientId', value: functionIdentity.properties.clientId }
        { name: 'KimoraStorage__blobServiceUri', value: 'https://${storageName}.blob.${environment().suffixes.storage}' }
        { name: 'KimoraStorage__queueServiceUri', value: 'https://${storageName}.queue.${environment().suffixes.storage}' }
        { name: 'KimoraStorage__credential', value: 'managedidentity' }
        { name: 'KimoraStorage__clientId', value: functionIdentity.properties.clientId }
        { name: 'AZURE_CLIENT_ID', value: functionIdentity.properties.clientId }
        { name: 'KIMORA_STORAGE_NAME', value: storageName }
        { name: 'APPLICATIONINSIGHTS_CONNECTION_STRING', value: insights.properties.ConnectionString }
      ]
    }
    functionAppConfig: {
      deployment: {
        storage: {
          type: 'blobContainer'
          value: 'https://${storageName}.blob.${environment().suffixes.storage}/function-deployments'
          authentication: { type: 'UserAssignedIdentity', userAssignedIdentityResourceId: functionIdentity.id }
        }
      }
      scaleAndConcurrency: { maximumInstanceCount: 3, instanceMemoryMB: 2048 }
      runtime: { name: 'python', version: '3.11' }
    }
  }
  dependsOn: [deploymentContainer, blobOwner, queueContributor, tableContributor]
}

resource blobOwner 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(storageId, functionIdentity.id, 'Storage Blob Data Owner')
  scope: storage
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', 'b7e6dc6d-f1e8-4753-8033-0f276bb0955b')
    principalId: functionIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}
resource queueContributor 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(storageId, functionIdentity.id, 'Storage Queue Data Contributor')
  scope: storage
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '974c5e8b-45b9-4653-ba55-5f855dd0fb88')
    principalId: functionIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}
resource tableContributor 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(storageId, functionIdentity.id, 'Storage Table Data Contributor')
  scope: storage
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '0a9a7e1f-b9d0-4cc4-a60d-0319b160aaa3')
    principalId: functionIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

resource apim 'Microsoft.ApiManagement/service@2024-05-01' = {
  name: 'apim-kimora-${suffix}'
  location: location
  sku: { name: 'Consumption', capacity: 0 }
  properties: {
    publisherEmail: publisherEmail
    publisherName: 'KIMORA'
    virtualNetworkType: 'None'
    publicNetworkAccess: 'Enabled'
  }
}

resource versionSet 'Microsoft.ApiManagement/service/apiVersionSets@2024-05-01' = {
  parent: apim
  name: 'catalog'
  properties: { displayName: 'KIMORA Catalog', versioningScheme: 'Segment' }
}

resource catalogApi 'Microsoft.ApiManagement/service/apis@2024-05-01' = {
  parent: apim
  name: 'catalog-v1'
  properties: {
    displayName: 'KIMORA Catalog API'
    path: 'api'
    protocols: ['https']
    serviceUrl: '${webUri}/api/v1'
    subscriptionRequired: true
    apiVersion: 'v1'
    apiVersionSetId: versionSet.id
    format: 'openapi'
    value: loadTextContent('../openapi/kimora-v1.yaml')
  }
}

resource product 'Microsoft.ApiManagement/service/products@2024-05-01' = {
  parent: apim
  name: 'kimora-api'
  properties: {
    displayName: 'KIMORA API'
    description: 'Read-only academic catalog API'
    state: 'published'
    subscriptionRequired: true
  }
}

resource productApi 'Microsoft.ApiManagement/service/products/apis@2024-05-01' = {
  parent: product
  name: catalogApi.name
}

resource demoSubscription 'Microsoft.ApiManagement/service/subscriptions@2024-05-01' = {
  parent: apim
  name: 'academic-demo'
  properties: {
    displayName: 'Academic demonstration'
    scope: '/products/${product.name}'
    state: 'active'
  }
}

resource apiPolicy 'Microsoft.ApiManagement/service/apis/policies@2024-05-01' = {
  parent: catalogApi
  name: 'policy'
  properties: {
    format: 'rawxml'
    value: '<policies><inbound><base /><rate-limit calls="30" renewal-period="60" remaining-calls-header-name="X-APIM-RateLimit-Remaining" /><cors allow-credentials="false"><allowed-origins><origin>${allowedOrigin}</origin></allowed-origins><allowed-methods><method>GET</method></allowed-methods><allowed-headers><header>Accept</header><header>Ocp-Apim-Subscription-Key</header></allowed-headers></cors><set-header name="X-Content-Type-Options" exists-action="override"><value>nosniff</value></set-header><set-header name="X-Frame-Options" exists-action="override"><value>DENY</value></set-header></inbound><backend><base /></backend><outbound><base /></outbound><on-error><base /></on-error></policies>'
  }
}

output FUNCTION_APP_NAME string = functionApp.name
output APIM_NAME string = apim.name
output APIM_URL string = 'https://${apim.name}.azure-api.net/api/v1'
