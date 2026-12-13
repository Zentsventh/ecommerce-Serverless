targetScope = 'resourceGroup'

// Candidate for ONE job. Deliberately Manual, so no schedule is enabled by
// creation. Do not deploy over an existing production Job. Manually starting
// the job can perform writes or run migrations and is NOT authorized by this
// template. No application, environment, identity, RBAC or database is created.
param location string
param jobName string
param containerName string
param environmentId string
param identityId string
param registryServer string
@description('Reviewed ACR image by digest; the format is not enforced by Bicep.')
param imageByDigest string
@description('Explicit container command as captured from the original job.')
param containerCommand array
@description('Explicit container arguments; use [] when the original has none.')
param containerArgs array = []
@description('Job env entries; refer to secrets only through secretRef.')
param environmentVariables array
@description('Only Key Vault secret references: name, keyVaultUrl, identity. Never values.')
param keyVaultSecrets array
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
      secrets: keyVaultSecrets
    }
    template: {
      containers: [{
        name: containerName
        image: imageByDigest
        command: containerCommand
        args: containerArgs
        env: environmentVariables
        resources: { cpu: json('0.5'), memory: '1Gi' }
      }]
    }
  }
}
output jobId string = job.id
