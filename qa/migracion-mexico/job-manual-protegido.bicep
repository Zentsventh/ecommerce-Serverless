targetScope = 'resourceGroup'

// Recreates one Job as Manual. Creation does not start it.
param location string
param jobName string
param containerName string
param environmentId string
param identityId string
param registryServer string
param imageByDigest string
param containerCommand array
param containerArgs array = []
@secure()
param runtimeConfig object
@minValue(1)
param replicaTimeoutSeconds int
@minValue(0)
param replicaRetryLimit int

resource job 'Microsoft.App/jobs@2024-03-01' = {
  name: jobName
  location: location
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${identityId}': {} } }
  properties: {
    environmentId: environmentId
    workloadProfileName: 'Consumption'
    configuration: {
      triggerType: 'Manual'
      replicaTimeout: replicaTimeoutSeconds
      replicaRetryLimit: replicaRetryLimit
      manualTriggerConfig: { parallelism: 1, replicaCompletionCount: 1 }
      registries: [{ server: registryServer, identity: identityId }]
      secrets: runtimeConfig.secrets
    }
    template: {
      containers: [{
        name: containerName
        image: imageByDigest
        command: containerCommand
        args: containerArgs
        env: runtimeConfig.env
        resources: { cpu: json('0.5'), memory: '1Gi' }
      }]
    }
  }
}
output jobId string = job.id
