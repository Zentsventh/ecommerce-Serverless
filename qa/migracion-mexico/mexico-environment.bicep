targetScope = 'resourceGroup'

// This template manages only the ACA environment. The dedicated subnet must
// already exist and be delegated to Microsoft.App/environments.
// The VNet, MySQL server, DNS zone, workspace and every other shared resource
// must already exist. Never deploy in Complete mode.
@description('Existing VNet in Mexico Central that already hosts MySQL.')
param existingVnetName string
@description('Existing dedicated ACA subnet in the VNet.')
param subnetName string
@description('New or replacement managed environment name.')
param environmentName string
@description('Existing Log Analytics workspace in the same resource group.')
param workspaceName string

resource vnet 'Microsoft.Network/virtualNetworks@2024-05-01' existing = {
  name: existingVnetName
}
resource workspace 'Microsoft.OperationalInsights/workspaces@2023-09-01' existing = {
  name: workspaceName
}
resource subnet 'Microsoft.Network/virtualNetworks/subnets@2024-05-01' existing = {
  parent: vnet
  name: subnetName
}
resource environment 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: environmentName
  location: 'mexicocentral'
  properties: {
    workloadProfiles: [{ name: 'Consumption', workloadProfileType: 'Consumption' }]
    vnetConfiguration: { infrastructureSubnetId: subnet.id, internal: false }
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
output subnetId string = subnet.id
