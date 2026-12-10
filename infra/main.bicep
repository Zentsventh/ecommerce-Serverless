targetScope = 'subscription'

param environmentName string
param location string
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

resource group 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: 'rg-${environmentName}'
  location: location
  tags: { 'azd-env-name': environmentName }
}

module resources './resources.bicep' = {
  name: 'resources-${environmentName}'
  scope: group
  params: {
    environmentName: environmentName
    location: location
    mysqlLocation: mysqlLocation
    appKey: appKey
    databasePassword: databasePassword
    databaseAppPassword: databaseAppPassword
    createDatabase: createDatabase
    databaseAppUsername: databaseAppUsername
    databaseAppUserActive: databaseAppUserActive
    webIngressExternal: webIngressExternal
    schedulerCronExpression: schedulerCronExpression
    containerImage: containerImage
  }
}

output AZURE_RESOURCE_GROUP string = group.name
output WEB_URI string = resources.outputs.WEB_URI
output MYSQL_HOST string = resources.outputs.MYSQL_HOST
output KEYVAULT_NAME string = resources.outputs.KEYVAULT_NAME
output ACR_NAME string = resources.outputs.ACR_NAME
output AZURE_CONTAINER_REGISTRY_NAME string = resources.outputs.ACR_NAME
output AZURE_CONTAINER_REGISTRY_ENDPOINT string = resources.outputs.ACR_ENDPOINT
output AZURE_CONTAINER_REGISTRY_MANAGED_IDENTITY_ID string = resources.outputs.IDENTITY_ID
output STORAGE_NAME string = resources.outputs.STORAGE_NAME
output WEB_NAME string = resources.outputs.WEB_NAME
output SCHEDULER_NAME string = resources.outputs.SCHEDULER_NAME
output MIGRATE_NAME string = resources.outputs.MIGRATE_NAME
