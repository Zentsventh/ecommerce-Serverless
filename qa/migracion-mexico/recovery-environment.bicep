targetScope = 'resourceGroup'

// Recovery of the environment only. It assumes the original subnet and
// workspace still exist; it does not restore applications, jobs or secrets.
@description('Original East US 2 environment name to restore.')
param environmentName string
@description('Existing original East US 2 infrastructure subnet resource ID.')
param infrastructureSubnetId string
@description('Existing Log Analytics workspace in this resource group.')
param workspaceName string

resource workspace 'Microsoft.OperationalInsights/workspaces@2023-09-01' existing = {
  name: workspaceName
}
resource environment 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: environmentName
  location: 'eastus2'
  properties: {
    workloadProfiles: [{ name: 'Consumption', workloadProfileType: 'Consumption' }]
    vnetConfiguration: { infrastructureSubnetId: infrastructureSubnetId, internal: false }
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: workspace.properties.customerId
        sharedKey: workspace.listKeys().primarySharedKey
      }
    }
  }
}
output environmentId string = environment.id
