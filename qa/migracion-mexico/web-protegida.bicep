targetScope = 'resourceGroup'

// Only non-secret literals and Key Vault secret references are permitted in
// runtimeConfig. The secure object keeps deployment parameters out of ARM
// deployment history; ACA still stores its actual configuration on the app.
param location string
param webName string
param environmentId string
param identityId string
param registryServer string
param imageByDigest string
@secure()
param runtimeConfig object
param ingressExternal bool = false
@minValue(0)
param minimumReplicas int = 1
@minValue(1)
param maximumReplicas int = 3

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
      secrets: runtimeConfig.secrets
    }
    template: {
      containers: [{
        name: 'web'
        image: imageByDigest
        env: runtimeConfig.env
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
        rules: [{ name: 'http', http: { metadata: { concurrentRequests: '10' } } }]
      }
    }
  }
}
output webId string = web.id
