targetScope = 'resourceGroup'

param environmentName string = 'production'
param location string = resourceGroup().location

var suffix = uniqueString(subscription().id, resourceGroup().id, environmentName)

resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' existing = {
  name: 'st${suffix}'
}

resource queueService 'Microsoft.Storage/storageAccounts/queueServices@2023-05-01' = {
  parent: storage
  name: 'default'
}

resource imageEventsQueue 'Microsoft.Storage/storageAccounts/queueServices/queues@2023-05-01' = {
  parent: queueService
  name: 'image-events'
  properties: {}
}

resource topic 'Microsoft.EventGrid/systemTopics@2023-12-15-preview' = {
  name: 'images-${suffix}'
  location: location
  properties: {
    source: storage.id
    topicType: 'Microsoft.Storage.StorageAccounts'
  }
}

resource eventSubscription 'Microsoft.EventGrid/systemTopics/eventSubscriptions@2023-12-15-preview' = {
  parent: topic
  name: 'product-originals'
  properties: {
    destination: {
      endpointType: 'StorageQueue'
      properties: {
        resourceId: storage.id
        queueName: imageEventsQueue.name
      }
    }
    filter: {
      includedEventTypes: ['Microsoft.Storage.BlobCreated']
      subjectBeginsWith: '/blobServices/default/containers/private/blobs/image-originals/productos/'
      isSubjectCaseSensitive: true
    }
    retryPolicy: { maxDeliveryAttempts: 3, eventTimeToLiveInMinutes: 60 }
  }
}

output EVENT_SUBSCRIPTION_ID string = eventSubscription.id
