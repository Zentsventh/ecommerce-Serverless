targetScope = 'resourceGroup'

param environmentName string = 'production'
param location string = resourceGroup().location
@minLength(3)
param publisherEmail string
@minLength(8)
param allowedOrigin string

var suffix = uniqueString(subscription().id, resourceGroup().id, environmentName)

resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' existing = {
  name: 'st${suffix}'
}
resource logs 'Microsoft.OperationalInsights/workspaces@2022-10-01' existing = {
  name: 'log-${suffix}'
}

module services './academic-services.bicep' = {
  name: 'academic-services-${suffix}'
  params: {
    location: location
    suffix: suffix
    storageName: storage.name
    storageId: storage.id
    webUri: allowedOrigin
    logWorkspaceId: logs.id
    publisherEmail: publisherEmail
    allowedOrigin: allowedOrigin
  }
}

output FUNCTION_APP_NAME string = services.outputs.FUNCTION_APP_NAME
output APIM_NAME string = services.outputs.APIM_NAME
output APIM_URL string = services.outputs.APIM_URL
