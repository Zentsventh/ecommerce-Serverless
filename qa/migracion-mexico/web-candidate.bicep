targetScope = 'resourceGroup'

// Candidate for the web container only. The caller must reconcile the
// complete environment and secret references with a sanitized live inventory.
// It deliberately does not create scheduled or migration jobs.
param location string
param webName string
param environmentId string
param identityId string
param registryServer string
@description('Immutable ACR image reference using @sha256:..., never a mutable tag.')
param imageByDigest string
@description('Application variables, with secretRef entries for confidential values.')
param environmentVariables array
@description('ACA secret objects containing only keyVaultUrl and identity references, never values.')
param keyVaultSecrets array
@description('Public ingress must be deliberately enabled only after security review.')
param ingressExternal bool = false
@description('Minimum replicas; set 0 to match the captured East US 2 application.')
@minValue(0)
param minimumReplicas int = 1
@minValue(1)
param maximumReplicas int = 3
@minValue(1)
param pollingInterval int = 30
@minValue(1)
param cooldownPeriod int = 300

resource web 'Microsoft.App/containerApps@2024-03-01' = {
  name: webName
  location: location
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${identityId}': {} } }
  properties: {
    managedEnvironmentId: environmentId
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: { external: ingressExternal, targetPort: 8080, transport: 'http', allowInsecure: false }
      registries: [{ server: registryServer, identity: identityId }]
      secrets: keyVaultSecrets
    }
    template: {
      containers: [{
        name: 'web'
        image: imageByDigest
        env: environmentVariables
        resources: { cpu: json('0.5'), memory: '1Gi' }
        probes: [
          { type: 'Liveness', httpGet: { path: '/up', port: 8080 }, periodSeconds: 30, failureThreshold: 3 }
          { type: 'Readiness', httpGet: { path: '/up', port: 8080 }, periodSeconds: 10, failureThreshold: 3 }
          { type: 'Startup', httpGet: { path: '/up', port: 8080 }, periodSeconds: 5, failureThreshold: 30 }
        ]
      }]
      scale: {
        minReplicas: minimumReplicas
        maxReplicas: maximumReplicas
        pollingInterval: pollingInterval
        cooldownPeriod: cooldownPeriod
        rules: [{ name: 'http', http: { metadata: { concurrentRequests: '10' } } }]
      }
    }
  }
}
output webId string = web.id
